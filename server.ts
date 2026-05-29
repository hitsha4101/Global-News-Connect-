import express, { Request, Response } from "express";
import * as path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { Database } from "./server/db.ts";
import { Article, Comment, UserProfile, NewsCategory, AppNotification } from "./src/types.ts";

// Setup Server-side Gemini Client
let ai: GoogleGenAI | null = null;
const API_KEY = process.env.GEMINI_API_KEY;

// Circuit breaker for 429 Quota limits to prevent noisy console stack traces and speed up offline fallback responses
let lastQuotaExceededTime = 0;
const COOLDOWN_MS = 180000; // 3 minutes cooldown before trying Gemini again after a rate limit

if (API_KEY && API_KEY !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    console.log("Gemini API Client successfully initialized on the server.");
  } catch (error) {
    console.error("Failed to initialize server-side Gemini client:", error);
  }
} else {
  console.log("No custom GEMINI_API_KEY detected. Utilizing optimized local database cache for all categories.");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Parse JSON payloads
  app.use(express.json());

  // -------------------------------------------------------------
  // API ENDPOINTS
  // -------------------------------------------------------------

  // 1. Core Platform Health
  app.get("/api/health", (req: Request, res: Response) => {
    res.json({
      status: "authenticated",
      platform: "Global News Connect",
      time: new Date().toISOString(),
      geminiConnected: !!ai
    });
  });

  // 2. Auth Endpoints
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }

      const db = await Database.get();
      const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());

      if (!user) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }

      const userPassword = db.userPasswords[user.id];
      if (userPassword !== password) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }

      res.json({ success: true, user });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Internal Auth Failure" });
    }
  });

  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const { email, username, password, interests } = req.body;
      if (!email || !username || !password) {
        res.status(400).json({ error: "Missing required fields." });
        return;
      }

      const existing = await Database.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: "An account with this email already exists." });
        return;
      }

      const newId = `usr-${Date.now()}`;
      const userProfile: UserProfile = {
        id: newId,
        email: email.toLowerCase(),
        username: username.trim(),
        role: "user",
        interests: interests || [NewsCategory.WORLD],
        notificationsEnabled: true,
        notificationSettings: {
          breaking: true,
          subscribedCategories: interests || [NewsCategory.WORLD],
          frequency: "instant"
        },
        createdAt: new Date().toISOString(),
        savedArticles: []
      };

      const result = await Database.registerUser(userProfile, password);
      res.status(201).json({ success: true, user: result });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Registration failed." });
    }
  });

  app.patch("/api/auth/preferences", async (req: Request, res: Response) => {
    try {
      const { userId, interests, notificationsEnabled, pushBreaking } = req.body;
      if (!userId) {
        res.status(400).json({ error: "Missing User context." });
        return;
      }

      const result = await Database.updatePreferences(userId, interests, notificationsEnabled, pushBreaking);
      if (result) {
        res.json({ success: true, user: result });
      } else {
        res.status(404).json({ error: "User not found." });
      }
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed updating preferences." });
    }
  });

  // 3. Saved Articles (Bookmarks) for Offline caching
  app.post("/api/articles/save", async (req: Request, res: Response) => {
    try {
      const { userId, articleId } = req.body;
      if (!userId || !articleId) {
        res.status(400).json({ error: "Missing required fields." });
        return;
      }

      const result = await Database.updateSavedStatus(userId, articleId, "save");
      if (result) {
        res.json({ success: true, user: result });
      } else {
        res.status(404).json({ error: "User not found." });
      }
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Save article failed." });
    }
  });

  app.post("/api/articles/unsave", async (req: Request, res: Response) => {
    try {
      const { userId, articleId } = req.body;
      if (!userId || !articleId) {
        res.status(400).json({ error: "Missing required fields." });
        return;
      }

      const result = await Database.updateSavedStatus(userId, articleId, "unsave");
      if (result) {
        res.json({ success: true, user: result });
      } else {
        res.status(404).json({ error: "User not found." });
      }
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Unsave article failed." });
    }
  });

  // 3.5. Article Summarization via Gemini
  app.post("/api/articles/summarize", async (req: Request, res: Response) => {
    try {
      const { content } = req.body;
      if (!content) {
        res.status(400).json({ error: "Content is required for summarization." });
        return;
      }

      const wordCount = content.trim().split(/\s+/).length;
      if (wordCount < 500) {
        res.status(400).json({ error: "Content must exceed 500 words for auto-summarization." });
        return;
      }

      const isCooldownActive = (Date.now() - lastQuotaExceededTime) < COOLDOWN_MS;

      if (!ai || isCooldownActive) {
        // Fallback abstractive summary when GEMINI_API_KEY is not configured or on cooldown
        const cooldownNotice = isCooldownActive ? " [COOLDOWN ACTIVE]" : "";
        console.log(`Bypassing Gemini summarizer${cooldownNotice}. Emulating local summary...`);
        const sentences = content.split(/[.!?]+\s+/).filter((s: string) => s.trim().length > 10);
        const topSentences = sentences.slice(0, 3);
        const fallbackSummary = `• [LOCAL AI DIGEST]: ${topSentences[0] || "Core message analyzed."}.\n• ${topSentences[1] || "Supporting evidence examined."}.\n• ${topSentences[2] || "Future development vectors established."}.`;
        res.json({ 
          summary: fallbackSummary, 
          source: "offline-processor",
          quotaExceeded: isCooldownActive
        });
        return;
      }

      const systemPrompt = "You are a senior news analyst and content editor. Analyze the provided article and generate a highly concise, 3-bullet-point summary encapsulating the core insights, critical data, and key takeaway. Format each bullet point on a new line with a leading '•' symbol. Do not include any introductory or concluding conversational prose. Be direct and objective.";
      
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Article text to summarize:\n${content}`,
        config: {
          systemInstruction: systemPrompt,
        }
      });

      const summary = response.text || "Failed to generate summary text.";
      res.json({ summary: summary.trim(), source: "gemini" });
    } catch (e: any) {
      const errStr = String(e?.message || e?.error?.message || e || "");
      const isQuotaError = errStr.includes("429") || errStr.toLowerCase().includes("quota") || errStr.toLowerCase().includes("exhausted");
      
      if (isQuotaError) {
        lastQuotaExceededTime = Date.now();
        console.warn("⚠️ Code 429 / Quota Limit hit during article summarization. Activating temporary circuit breaker...");
      } else {
        console.error("Failed article summarization via Gemini:", errStr);
      }
      
      // Extract robust client fallback summary seamlessly from contents so user experience is smooth and non-blocking
      const content = req.body.content || "";
      const sentences = content.split(/[.!?]+\s+/).filter((s: string) => s.trim().length > 10);
      const topSentences = sentences.slice(0, 3);
      const fallbackSummary = `• [ARCHIVE BRIEFING]: ${topSentences[0] || "Critical facts and message analyzed."}.\n• ${topSentences[1] || "Core developments and supporting evidence examined."}.\n• ${topSentences[2] || "Established future outcomes and baseline parameters formulated."}.`;
      
      res.json({ 
        summary: fallbackSummary, 
        source: "offline-processor", 
        quotaExceeded: true,
        warning: "ai-limit-reached-fallback" 
      });
    }
  });

  // 4. Articles curation (Dynamic Web Search Grounding via Gemini)
  app.get("/api/news", async (req: Request, res: Response) => {
    const category = req.query.category as string;
    const query = req.query.q as string;
    const loadLive = req.query.live === "true";
    const publishedAfter = req.query.publishedAfter as string;

    try {
      console.log(`News Request - Live: ${loadLive}, Category: ${category || 'All'}, Search: ${query || 'None'}, PublishedAfter: ${publishedAfter || 'None'}`);

      // Fetch Cached baseline
      let localArticles = await Database.getArticles();

      const isCooldownActive = (Date.now() - lastQuotaExceededTime) < COOLDOWN_MS;

      // Automatically collect real-time news from reputable global sources using Gemini Search Grounding if configured and not on cooldown.
      // Otherwise list from local database.
      if (!ai || isCooldownActive) {
        if (isCooldownActive) {
          console.log("[Circuit Breaker] News request bypassed Gemini due to active 429 quota cooldown.");
        }
        let filtered = [...localArticles];
        if (category && category !== "All") {
          filtered = filtered.filter(a => a.category.toLowerCase() === category.toLowerCase());
        }
        if (query) {
          const qLower = query.toLowerCase();
          filtered = filtered.filter(a =>
            a.title.toLowerCase().includes(qLower) ||
            a.summary.toLowerCase().includes(qLower) ||
            a.content.toLowerCase().includes(qLower) ||
            a.sourceName.toLowerCase().includes(qLower)
          );
        }
        if (publishedAfter) {
          const filterTime = new Date(publishedAfter).getTime();
          filtered = filtered.filter(a => new Date(a.publishedAt).getTime() >= filterTime);
        }
        res.json({ articles: filtered, isLiveGrounding: false, quotaExceeded: isCooldownActive });
        return;
      }

      // We have Gemini + Live toggle enabled! Lets run deep Search Grounding.
      const lookupTopic = query ? `Target topic: "${query}"` : `Category context: "${category || 'General Global News'}"`;
      const systemPrompt = `You are the core news engine for the GLOBAL NEWS CONNECT world service.
Fetch the 5 most recent, highly reputable, and authentic news stories fitting: '${lookupTopic}'.
You MUST return ONLY a JSON array containing high-fidelity articles matching the TypeScript interface specification.

INTERFACE Article {
  id: string; // generate structured valid hashes prefixed with 'gemini-url-'
  title: string; // real and descriptive journalistic headline
  sourceName: string; // highly reputed source (e.g. BBC News, Reuters, Associated Press, NY Times, Bloomberg, TechCrunch, ESPN)
  sourceUrl: string; // fully valid HTTPS URL
  author: string; // named reporter
  summary: string; // beautiful, eye-catching 2-sentence summary
  content: string; // realistic comprehensive journalistic article body of 3-4 paragraphs
  publishedAt: string; // ISO 8601 Timestamp of actual publication
  category: "World" | "Technology" | "Business" | "Science" | "Health" | "Sports" | "Entertainment";
  imageUrl: string; // select fitting high-resolution Unsplash links, e.g., 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600' or appropriate topic placeholders
  readTime: string; // realistic evaluation like '4 min read'
}

Return strictly formatted JSON only. No markdown annotations or prefixes.`;

      console.log("Querying Gemini 3.5-flash with Search Grounding...");
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Find real-time news about: ${lookupTopic}. Summarize current key articles elegantly.`,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }],
        },
      });

      let responseText = response.text || "[]";
      // Trim markdown blocks if present
      if (responseText.includes("```")) {
        responseText = responseText.replace(/```json/g, "").replace(/```/g, "").trim();
      }

      try {
        const parsedArticles: Article[] = JSON.parse(responseText);
        
        // Cache these live articles in db.json instantly for offline and general access
        if (Array.isArray(parsedArticles) && parsedArticles.length > 0) {
          // Validate and clean categories
          const categoriesList = Object.values(NewsCategory) as string[];
          const cleaned: Article[] = parsedArticles.map(art => {
            let cat = NewsCategory.WORLD;
            if (art.category && categoriesList.includes(art.category)) {
              cat = art.category as NewsCategory;
            } else if (category && categoriesList.includes(category)) {
              cat = category as NewsCategory;
            }
            return {
              ...art,
              category: cat,
              readTime: art.readTime || "4 min read",
              publishedAt: art.publishedAt || new Date().toISOString()
            };
          });

          await Database.addArticles(cleaned);
          let finalArticles = cleaned;
          if (publishedAfter) {
            const filterTime = new Date(publishedAfter).getTime();
            finalArticles = finalArticles.filter(a => new Date(a.publishedAt).getTime() >= filterTime);
          }
          res.json({ articles: finalArticles, isLiveGrounding: true });
        } else {
          throw new Error("Empty array returned from generative model.");
        }
      } catch (jsonErr) {
        console.error("Failed to parse Gemini JSON output. Falling back to local db. text was:", responseText, jsonErr);
        // Fallback filter
        let filtered = [...localArticles];
        if (category && category !== "All") {
          filtered = filtered.filter(a => a.category.toLowerCase() === category.toLowerCase());
        }
        if (query) {
          const qLower = query.toLowerCase();
          filtered = filtered.filter(a =>
            a.title.toLowerCase().includes(qLower) ||
            a.summary.toLowerCase().includes(qLower) ||
            a.content.toLowerCase().includes(qLower) ||
            a.sourceName.toLowerCase().includes(qLower)
          );
        }
        if (publishedAfter) {
          const filterTime = new Date(publishedAfter).getTime();
          filtered = filtered.filter(a => new Date(a.publishedAt).getTime() >= filterTime);
        }
        res.json({ articles: filtered, isLiveGrounding: false, error: "Model returned bad formatting, fell back gracefully." });
      }
    } catch (e: any) {
      const errStr = String(e?.message || e?.error?.message || e || "");
      const isQuotaError = errStr.includes("429") || errStr.toLowerCase().includes("quota") || errStr.toLowerCase().includes("exhausted");
      
      if (isQuotaError) {
        lastQuotaExceededTime = Date.now();
        console.warn("⚠️ Code 429 / Quota Limit hit during news grounding. Activating temporary circuit breaker...");
      } else {
        console.error("Failed core news fetch via Gemini API:", errStr);
      }
      
      const db = await Database.get();
      let filtered = [...db.articles];
      
      if (category && category !== "All") {
        filtered = filtered.filter(a => a.category.toLowerCase() === category.toLowerCase());
      }
      if (query) {
        const qLower = query.toLowerCase();
        filtered = filtered.filter(a =>
          a.title.toLowerCase().includes(qLower) ||
          a.summary.toLowerCase().includes(qLower) ||
          a.content.toLowerCase().includes(qLower) ||
          a.sourceName.toLowerCase().includes(qLower)
        );
      }
      if (publishedAfter) {
        const filterTime = new Date(publishedAfter).getTime();
        filtered = filtered.filter(a => new Date(a.publishedAt).getTime() >= filterTime);
      }
      
      res.json({ 
        articles: filtered, 
        isLiveGrounding: false, 
        quotaExceeded: true,
        error: "Live Grounding limit hit. Displaying localized archive catalog."
      });
    }
  });

  // 5. User Comments
  app.get("/api/comments", async (req: Request, res: Response) => {
    try {
      const articleId = req.query.articleId as string;
      const comments = await Database.getComments(articleId);
      res.json({ comments });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to fetch comments." });
    }
  });

  app.post("/api/comments", async (req: Request, res: Response) => {
    try {
      const { articleId, userId, username, content } = req.body;
      if (!articleId || !userId || !username || !content) {
        res.status(400).json({ error: "Missing comment fields." });
        return;
      }

      const comment: Comment = {
        id: `comm-${Date.now()}`,
        articleId,
        userId,
        username,
        content: content.trim(),
        timestamp: new Date().toISOString()
      };

      const result = await Database.addComment(comment);
      res.status(201).json({ success: true, comment: result });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Comment creation failed." });
    }
  });

  // 6. Push Notification Simulation (Customizable notifications)
  app.get("/api/notifications", async (req: Request, res: Response) => {
    try {
      const alerts = await Database.getNotifications();
      res.json({ notifications: alerts });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed retrieving alerts." });
    }
  });

  app.post("/api/notifications/read", async (req: Request, res: Response) => {
    try {
      const { id } = req.body;
      if (!id) {
        res.status(400).json({ error: "Missing identifier." });
        return;
      }
      await Database.markNotificationRead(id);
      res.json({ success: true });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Read flag update failed." });
    }
  });

  app.post("/api/notifications/clear", async (req: Request, res: Response) => {
    try {
      await Database.clearNotifications();
      res.json({ success: true });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Clear failed." });
    }
  });

  // Simulated Breaking News Broadcaster (User triggering or simulated push feed)
  app.post("/api/notifications/simulate", async (req: Request, res: Response) => {
    try {
      const { title, body, category, articleId } = req.body;
      if (!title || !body) {
        res.status(400).json({ error: "Title and body are required." });
        return;
      }

      const notif: AppNotification = {
        id: `notif-${Date.now()}`,
        title,
        body,
        timestamp: new Date().toISOString(),
        category: category || NewsCategory.WORLD,
        articleId: articleId || undefined,
        isRead: false
      };

      const result = await Database.addNotification(notif);
      res.status(201).json({ success: true, notification: result });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Simulation failed." });
    }
  });

  // 7. Admin Boards (User Moderation, Article Deletion, Comment Block)
  app.get("/api/admin/users", async (req: Request, res: Response) => {
    try {
      const users = await Database.getUsers();
      res.json({ users });
    } catch (e) {
      res.status(500).json({ error: "Admin privilege access error." });
    }
  });

  app.delete("/api/admin/users/:id", async (req: Request, res: Response) => {
    try {
      const userId = req.params.id;
      await Database.deleteUser(userId);
      res.json({ success: true, message: "User deleted successfully." });
    } catch (e) {
      res.status(500).json({ error: "Failed to delete user." });
    }
  });

  app.post("/api/admin/articles/create", async (req: Request, res: Response) => {
    try {
      const { title, sourceName, sourceUrl, author, summary, content, category, imageUrl } = req.body;
      if (!title || !content || !category) {
        res.status(400).json({ error: "Missing key parameters." });
        return;
      }

      const rawArticle: Article = {
        id: `art-moderated-${Date.now()}`,
        title: title.trim(),
        sourceName: sourceName || "Global News Service",
        sourceUrl: sourceUrl || "https://globalnewsconnect.org",
        author: author || "Staff Editor",
        summary: summary || title.trim(),
        content: content.trim(),
        publishedAt: new Date().toISOString(),
        category: category as NewsCategory,
        imageUrl: imageUrl || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600",
        readTime: `${Math.ceil(content.split(/\s+/).length / 200)} min read`
      };

      await Database.addArticles([rawArticle]);
      res.status(201).json({ success: true, article: rawArticle });
    } catch (e) {
      res.status(500).json({ error: "Article creation failed." });
    }
  });

  app.delete("/api/admin/articles/:id", async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      await Database.removeArticle(id);
      res.json({ success: true, message: "Article was moderated and removed." });
    } catch (e) {
      res.status(500).json({ error: "Moderate remove failed." });
    }
  });

  app.post("/api/admin/comments/:id/toggle", async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      await Database.toggleCommentBlock(id);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Toggle block failed." });
    }
  });


  // -------------------------------------------------------------
  // ASSETS & VITE INTEGRATION
  // -------------------------------------------------------------

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite Development Server middleware attached.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static server route loaded.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Global News Connect Server active at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((e) => {
  console.error("Critical server boot fault:", e);
});
