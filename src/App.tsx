import React, { useState, useEffect } from "react";
import { Article, Comment, UserProfile, NewsCategory, AppNotification } from "./types.ts";
import AdminPanel from "./components/AdminPanel.tsx";
import { 
  Newspaper, Search, Bookmark, BookmarkX, Globe, User, Settings, 
  AlertCircle, MessageSquare, Clock, Send, Wifi, WifiOff, LogOut, 
  LogIn, UserPlus, Shield, Bell, Check, Loader, ChevronRight, Menu, X, Radio,
  Smartphone, Download, Share2
} from "lucide-react";

// Helper function to dynamically derive highly relevant contextual tags for an article
const getArticleTags = (article: Article): string[] => {
  const tagsSet = new Set<string>();

  // Use the article's primary category as a baseline tag
  tagsSet.add(article.category);

  // Core mapping of key terms to identify relevant topics
  const topicsMap: { [key: string]: string[] } = {
    quantum: ["Quantum Computing", "Deep Tech"],
    ocean: ["Climate Change", "Marine Biology", "Conservation", "Ocean Policy"],
    treaty: ["Global Accord", "Diplomacy"],
    interests: ["Macroeconomics", "Financial Markets"],
    rates: ["Monetary Policy", "Central Banks"],
    mars: ["Astrobiology", "Space Exploration", "NASA"],
    arthritis: ["Biotech", "Cell Therapy", "Gene Editing", "Lancet"],
    sprint: ["Athletics", "Shattered Records"],
    gold: ["Championships", "Underdog Story"],
    artificial: ["AI Integration", "Machine Learning"],
    intel: ["Semiconductors", "Silicon Chips"],
    energy: ["Clean Power", "Sustainability"],
    health: ["Therapeutics", "Medical Science"],
    tech: ["Tech Design", "Silicon Valleys"],
    virus: ["Pandemic", "Public Health"],
    clinical: ["Clinical Trials", "Medical Research"],
    epidemic: ["Healthcare Infrastructure"],
    vaccines: ["Immunization Science"],
    finance: ["Venture Capital", "Financial Markets"],
    acquisition: ["Mergers & Acquisitions"],
    crypto: ["Web3 Technology", "Blockchain"],
    security: ["Cybersecurity", "National Security"],
    deficit: ["Sovereign Debt", "National Budgets"],
    spacex: ["Rocket Propulsion", "Vanguard Launch"],
    carbon: ["Net Zero Emissions", "Greenhouse Gases"],
    batteries: ["Energy Grid Storage", "Lithium Ion"],
    epidemiology: ["Public Health Systems"],
    genomics: ["DNA Sequencing", "CRISPR Therapeutics"]
  };

  const textToScan = `${article.title} ${article.summary} ${article.content}`.toLowerCase();
  
  // Find matching topics from the predefined map
  Object.entries(topicsMap).forEach(([keyword, tags]) => {
    if (textToScan.includes(keyword)) {
      tags.forEach(t => tagsSet.add(t));
    }
  });

  // Extract proper acronyms as tags if present (e.g. "MIT", "NASA", "ECB", "UN", "USA", "OECD", etc.)
  const acronyms = ["MIT", "NASA", "ECB", "UN", "USA", "OECD", "WHO", "EU", "FDA", "AI", "DNA", "CRISPR", "ARM"];
  acronyms.forEach(acro => {
    const rx = new RegExp(`\\b${acro}\\b`, "g");
    if (rx.test(article.title) || rx.test(article.summary) || rx.test(article.content)) {
      tagsSet.add(acro);
    }
  });

  // Extract capitalized proper nouns inside the article title (skipping the first word)
  const titleWords = article.title.split(/[\s,.:"']+/);
  titleWords.forEach((word, index) => {
    if (word.length > 2 && index > 0 && /^[A-Z][a-z]+$/.test(word)) {
      const stopWords = ["The", "And", "For", "With", "From", "About", "Their", "This", "That", "More", "Only", "Under", "Over", "Into"];
      if (!stopWords.includes(word)) {
        tagsSet.add(word);
      }
    }
  });

  // Fallback if we only have the category, ensuring the view is never empty or repetitive
  const tagsList = Array.from(tagsSet);
  if (tagsList.length === 1) {
    if (article.category === NewsCategory.TECHNOLOGY) tagsList.push("Computing", "Innovation");
    else if (article.category === NewsCategory.WORLD) tagsList.push("Geopolitics", "Updates");
    else if (article.category === NewsCategory.BUSINESS) tagsList.push("Economy", "Global Finance");
    else if (article.category === NewsCategory.SCIENCE) tagsList.push("Research", "Discovery");
    else if (article.category === NewsCategory.HEALTH) tagsList.push("Wellness", "Biology");
    else if (article.category === NewsCategory.SPORTS) tagsList.push("Athletes", "Competitions");
    else tagsList.push("General", "Dispatch");
  }

  // Slice to return up to 4 highly-focused tags
  return tagsList.slice(0, 4);
};

export default function App() {
  // --- CORE APPLICATION STATES ---
  const [summariesCache, setSummariesCache] = useState<Record<string, string>>({});
  const [isSummarizing, setIsSummarizing] = useState<boolean>(false);
  const [summarizeError, setSummarizeError] = useState<string>("");

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem("gnc_current_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // PWA elements state
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isAppInstalled, setIsAppInstalled] = useState<boolean>(() => {
    return window.matchMedia('(display-mode: standalone)').matches || 
           (navigator as any).standalone || 
           localStorage.getItem("gnc_app_installed_status") === "true";
  });
  const [showPwaInstallModal, setShowPwaInstallModal] = useState<boolean>(false);

  const [articles, setArticles] = useState<Article[]>([]);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  
  // Customization & Caching flags
  const [isOffline, setIsOffline] = useState<boolean>(() => {
    return localStorage.getItem("gnc_offline_sim") === "true";
  });
  
  const [activeCategory, setActiveCategory] = useState<NewsCategory | "All" | "For You" | "Saved">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [publishedAfter, setPublishedAfter] = useState<string>(() => {
    return localStorage.getItem("gnc_published_after_filter") || "";
  });
  const [readerFontSize, setReaderFontSize] = useState<"sm" | "base" | "lg" | "xl" | "xxl">(() => {
    return (localStorage.getItem("gnc_reader_font_size") as "sm" | "base" | "lg" | "xl" | "xxl") || "base";
  });
  const [aiGroundingEnabled, setAiGroundingEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLiveGroundingNotice, setIsLiveGroundingNotice] = useState(false);
  const [quotaExceededNotice, setQuotaExceededNotice] = useState(false);
  const [sysTimeStr, setSysTimeStr] = useState("Morning Edition");

  // Interaction Dialogs and Sidebar menus
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const [activeNotificationToast, setActiveNotificationToast] = useState<AppNotification | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  
  // Auth Form State
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authUsername, setAuthUsername] = useState("");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [authError, setAuthError] = useState("");

  // Preference Settings
  const [preferredInterests, setPreferredInterests] = useState<NewsCategory[]>([]);
  const [enableNotificationAlerts, setEnableNotificationAlerts] = useState(true);

  // Admin section toggling
  const [isAdminViewActive, setIsAdminViewActive] = useState(false);
  const [geminiConnected, setGeminiConnected] = useState(true);

  // --- PERSISTENCE SYNCRONIZERS ---
  // Save core user session
  const saveUserSession = (user: UserProfile | null) => {
    setCurrentUser(user);
    if (user) {
      localStorage.setItem("gnc_current_user", JSON.stringify(user));
      setPreferredInterests(user.interests);
      setEnableNotificationAlerts(user.notificationsEnabled);
    } else {
      localStorage.removeItem("gnc_current_user");
      setIsAdminViewActive(false);
    }
  };

  // Auto-summarize long articles (word count > 500) via server-side Gemini Proxy
  useEffect(() => {
    if (!selectedArticle) {
      setSummarizeError("");
      return;
    }

    const content = selectedArticle.content || "";
    const wordCount = content.trim().split(/\s+/).length;

    // Trigger only if content exceeds 500 words
    if (wordCount <= 500) {
      return;
    }

    // Check if we already have it summarized
    if (summariesCache[selectedArticle.id]) {
      setSummarizeError("");
      return;
    }

    const fetchSummary = async () => {
      setIsSummarizing(true);
      setSummarizeError("");
      try {
        const response = await fetch("/api/articles/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content })
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to generate summary");
        }

        const data = await response.json();
        setSummariesCache(prev => ({
          ...prev,
          [selectedArticle.id]: data.summary
        }));
      } catch (err: any) {
        console.error("Auto summarization error:", err);
        setSummarizeError("Failed to auto-generate AI summary.");
      } finally {
        setIsSummarizing(false);
      }
    };

    fetchSummary();
  }, [selectedArticle?.id]);

  // Synchronize System Time
  useEffect(() => {
    const updateTime = () => {
      const gmt = new Date();
      setSysTimeStr(gmt.toLocaleDateString("en-US", {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }));
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Set up PWA listeners for native downloading & installation behavior (just like Google News App)
  useEffect(() => {
    const handleBeforePrompt = (e: any) => {
      e.preventDefault();
      console.log("PWA install prompt deferred");
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      console.log("App was successfully installed!");
      setIsAppInstalled(true);
      localStorage.setItem("gnc_app_installed_status", "true");
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforePrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforePrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleTriggerAppInstall = async () => {
    if (!deferredPrompt) {
      // Prompt hasn't fired yet or already installed, display help modal
      setShowPwaInstallModal(true);
      return;
    }
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`User installation choice outcome: ${outcome}`);
      if (outcome === 'accepted') {
        setIsAppInstalled(true);
        localStorage.setItem("gnc_app_installed_status", "true");
        setDeferredPrompt(null);
      }
    } catch (err) {
      console.error("Installation triggers timed out:", err);
      setShowPwaInstallModal(true);
    }
  };

  // Sync Offline simulation state
  useEffect(() => {
    localStorage.setItem("gnc_offline_sim", isOffline ? "true" : "false");
    triggerRefreshNews();
  }, [isOffline]);

  // Sync publishedAfter selection
  useEffect(() => {
    localStorage.setItem("gnc_published_after_filter", publishedAfter);
  }, [publishedAfter]);

  // Sync readerFontSize selection
  useEffect(() => {
    localStorage.setItem("gnc_reader_font_size", readerFontSize);
  }, [readerFontSize]);

  // Load News Articles (supports both simulation offline caching and high-speed online downloads)
  const fetchNews = async (cat: NewsCategory | "All" | "For You" | "Saved", searchVal: string, liveGrounding = true, publishedAfterFilter = publishedAfter) => {
    setIsLoading(true);
    setIsLiveGroundingNotice(false);
    setQuotaExceededNotice(false);

    // Bypassed if client is currently simulation offline
    if (isOffline) {
      setTimeout(() => {
        try {
          // Read from Local cache
          const cachedJson = localStorage.getItem("gnc_articles_cache");
          let offlineList: Article[] = cachedJson ? JSON.parse(cachedJson) : [];
          
          if (cat && cat !== "All" && cat !== "For You" && cat !== "Saved") {
            offlineList = offlineList.filter(a => a.category === cat);
          } else if (cat === "For You" && currentUser) {
            offlineList = offlineList.filter(a => currentUser.interests.includes(a.category));
          } else if (cat === "Saved" && currentUser) {
            offlineList = offlineList.filter(a => currentUser.savedArticles.includes(a.id));
          }

          if (searchVal) {
            const q = searchVal.toLowerCase();
            offlineList = offlineList.filter(a => 
              a.title.toLowerCase().includes(q) || 
              a.summary.toLowerCase().includes(q) ||
              a.content.toLowerCase().includes(q)
            );
          }

          if (publishedAfterFilter) {
            const filterTime = new Date(publishedAfterFilter).getTime();
            offlineList = offlineList.filter(a => new Date(a.publishedAt).getTime() >= filterTime);
          }

          setArticles(offlineList);
          // Auto-select leading article if possible
          if (offlineList.length > 0) {
            setSelectedArticle(offlineList[0]);
          } else {
            setSelectedArticle(null);
          }
        } catch (err) {
          console.error("Local disk read failure:", err);
        }
        setIsLoading(false);
      }, 400);
      return;
    }

    try {
      const queryParams: Record<string, string> = {
        category: (cat === "All" || cat === "For You" || cat === "Saved") ? "" : cat,
        q: searchVal,
        live: liveGrounding ? "true" : "false"
      };

      if (publishedAfterFilter) {
        queryParams.publishedAfter = publishedAfterFilter;
      }

      let queryUrl = `/api/news?` + new URLSearchParams(queryParams);

      const res = await fetch(queryUrl);
      const data = await res.json();
      
      let fetchedNews: Article[] = data.articles || [];
      
      // Store back in general cache list for future offline recovery
      if (fetchedNews.length > 0) {
        localStorage.setItem("gnc_articles_cache", JSON.stringify(fetchedNews));
      }

      // Filter local list for personalized "For You" tab
      if (cat === "For You" && currentUser) {
        fetchedNews = fetchedNews.filter(a => currentUser.interests.includes(a.category));
      } else if (cat === "Saved" && currentUser) {
        // Filter elements only inside standard books
        const bookmarkedOnDisk = localStorage.getItem("gnc_saved_articles_cache");
        let offlineBooks: Article[] = bookmarkedOnDisk ? JSON.parse(bookmarkedOnDisk) : [];
        // Combine online metadata with locally stored deep books
        fetchedNews = fetchedNews.filter(a => currentUser.savedArticles.includes(a.id));
        if (fetchedNews.length === 0 && offlineBooks.length > 0) {
          fetchedNews = offlineBooks.filter(a => currentUser.savedArticles.includes(a.id));
        }
      }

      // Filter by search keywords in title, summary, or content
      if (searchVal) {
        const q = searchVal.toLowerCase();
        fetchedNews = fetchedNews.filter(a => 
          a.title.toLowerCase().includes(q) || 
          a.summary.toLowerCase().includes(q) ||
          a.content.toLowerCase().includes(q)
        );
      }

      if (publishedAfterFilter) {
        const filterTime = new Date(publishedAfterFilter).getTime();
        fetchedNews = fetchedNews.filter(a => new Date(a.publishedAt).getTime() >= filterTime);
      }
      setArticles(fetchedNews);
      setIsLiveGroundingNotice(!!data.isLiveGrounding);
      setQuotaExceededNotice(!!data.quotaExceeded);
      
      // Select main article
      if (fetchedNews.length > 0) {
        setSelectedArticle(fetchedNews[0]);
      } else {
        setSelectedArticle(null);
      }
    } catch (err) {
      console.warn("Failed standard API fetch. Invoking local cache fallback...", err);
      setQuotaExceededNotice(true);
      // Fallback
      const cachedJson = localStorage.getItem("gnc_articles_cache");
      if (cachedJson) {
        let fallbackList: Article[] = JSON.parse(cachedJson);
        if (cat && cat !== "All" && cat !== "For You" && cat !== "Saved") {
          fallbackList = fallbackList.filter(a => a.category === cat);
        } else if (cat === "For You" && currentUser) {
          fallbackList = fallbackList.filter(a => currentUser.interests.includes(a.category));
        } else if (cat === "Saved" && currentUser) {
          fallbackList = fallbackList.filter(a => currentUser.savedArticles.includes(a.id));
        }
        if (searchVal) {
          const q = searchVal.toLowerCase();
          fallbackList = fallbackList.filter(a => 
            a.title.toLowerCase().includes(q) || 
            a.summary.toLowerCase().includes(q) ||
            a.content.toLowerCase().includes(q)
          );
        }
        if (publishedAfterFilter) {
          const filterTime = new Date(publishedAfterFilter).getTime();
          fallbackList = fallbackList.filter(a => new Date(a.publishedAt).getTime() >= filterTime);
        }
        setArticles(fallbackList);
        if (fallbackList.length > 0) {
          setSelectedArticle(fallbackList[0]);
        } else {
          setSelectedArticle(null);
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const triggerRefreshNews = () => {
    fetchNews(activeCategory, searchQuery, true, publishedAfter);
  };

  // Refetch when active categories filter switches
  useEffect(() => {
    fetchNews(activeCategory, searchQuery, true, publishedAfter);
  }, [activeCategory, currentUser, publishedAfter]);

  // Load alert notifications cross-broadcasting
  const loadNotifications = async () => {
    if (isOffline) {
      try {
        const stored = localStorage.getItem("gnc_notifications_cache");
        if (stored) setNotifications(JSON.parse(stored));
      } catch {}
      return;
    }
    try {
      const res = await fetch("/api/notifications");
      const data = await res.json();
      setNotifications(data.notifications || []);
      localStorage.setItem("gnc_notifications_cache", JSON.stringify(data.notifications || []));

      // Trigger standard system visual check for unread notifications
      const unreads = (data.notifications || []).filter((n: AppNotification) => !n.isRead);
      if (unreads.length > 0 && currentUser?.notificationsEnabled) {
        const primaryAlert = unreads[0];
        // Trigger push alert toast!
        setActiveNotificationToast(primaryAlert);
      }
    } catch (e) {
      console.warn("Failed retrieving alerts", e);
    }
  };

  useEffect(() => {
    loadNotifications();
    const subInterval = setInterval(() => {
      if (!isOffline) {
        loadNotifications();
      }
    }, 15000); // Check for new breaking news simulations every 15s
    return () => clearInterval(subInterval);
  }, [isOffline, currentUser]);

  // Load comments when active article switches
  useEffect(() => {
    if (!selectedArticle) return;
    
    const fetchComments = async () => {
      if (isOffline) {
        // offline local cache simulation
        const stored = localStorage.getItem(`gnc_comments_${selectedArticle.id}`);
        setComments(stored ? JSON.parse(stored) : []);
        return;
      }
      try {
        const res = await fetch(`/api/comments?articleId=${selectedArticle.id}`);
        const data = await res.json();
        setComments(data.comments || []);
      } catch {
        // local dummy
        setComments([]);
      }
    };
    
    fetchComments();
  }, [selectedArticle, isOffline]);

  // --- ACTIONS & MUTATORS ---
  
  // Submit a comment
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedArticle || !commentInput.trim()) return;

    const newCommentContent = commentInput.trim();
    setCommentInput("");

    if (isOffline) {
      // Offline local comments caching simulation
      const localId = `comm-off-${Date.now()}`;
      const offComment: Comment = {
        id: localId,
        articleId: selectedArticle.id,
        userId: currentUser.id,
        username: currentUser.username,
        content: newCommentContent,
        timestamp: new Date().toISOString()
      };
      const updated = [...comments, offComment];
      setComments(updated);
      localStorage.setItem(`gnc_comments_${selectedArticle.id}`, JSON.stringify(updated));
      return;
    }

    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId: selectedArticle.id,
          userId: currentUser.id,
          username: currentUser.username,
          content: newCommentContent
        })
      });

      if (res.ok) {
        const data = await res.json();
        setComments(prev => [...prev, data.comment]);
      }
    } catch (err) {
      console.error("Posting comment failed:", err);
    }
  };

  // Toggle saving article offline
  const handleToggleSaveArticle = async (article: Article) => {
    if (!currentUser) {
      alert("Please register or login to save articles to your personalized offline ledger.");
      return;
    }

    const isSaved = currentUser.savedArticles.includes(article.id);
    const action = isSaved ? "unsave" : "save";

    // Handle local user adjustments immediately
    const updatedArticles = isSaved 
      ? currentUser.savedArticles.filter(id => id !== article.id)
      : [...currentUser.savedArticles, article.id];

    const updatedUser = {
      ...currentUser,
      savedArticles: updatedArticles
    };
    saveUserSession(updatedUser);

    // Save article representation fully in offline key ledger to allow offline reading!
    try {
      const bookmarkedOnDisk = localStorage.getItem("gnc_saved_articles_cache");
      let booksList: Article[] = bookmarkedOnDisk ? JSON.parse(bookmarkedOnDisk) : [];
      if (action === "save") {
        if (!booksList.find(b => b.id === article.id)) {
          booksList.push(article);
        }
      } else {
        booksList = booksList.filter(b => b.id !== article.id);
      }
      localStorage.setItem("gnc_saved_articles_cache", JSON.stringify(booksList));
    } catch (e) {
      console.error(e);
    }

    if (isOffline) return;

    try {
      await fetch(`/api/articles/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          articleId: article.id
        })
      });
    } catch (err) {
      console.warn("Save state sync failure", err);
    }
  };

  // Share article via native share API
  const handleShareArticle = async (article: Article) => {
    const urlToShare = article.sourceUrl || window.location.href;
    const shareData = {
      title: article.title,
      text: article.summary,
      url: urlToShare
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err: any) {
        if (err.name !== "AbortError") {
          console.error("Error sharing article:", err);
        }
      }
    } else {
      try {
        await navigator.clipboard.writeText(urlToShare);
        alert(`Link copied to clipboard!\n\n"${article.title}"\n${urlToShare}`);
      } catch (clipErr) {
        alert(`Article: ${article.title}\nURL: ${urlToShare}`);
      }
    }
  };

  // Download the full article as a formatted plain text file
  const handleDownloadArticle = (article: Article) => {
    try {
      const titleLine = `TITLE: ${article.title}\n`;
      const sourceLine = `SOURCE: ${article.sourceName} (${article.author || "Staff Writer"})\n`;
      const dateLine = `PUBLISHED AT: ${new Date(article.publishedAt).toLocaleString("en-US")}\n`;
      const categoryLine = `CATEGORY: ${article.category}\n`;
      const divider = `========================================\n\n`;
      const summaryLine = `SUMMARY:\n"${article.summary}"\n\n`;
      const contentSection = `CONTENT:\n${article.content}\n\n`;
      const footer = `========================================\nDownloaded from Global News Connect offline engine.`;

      const fileContent = `${titleLine}${sourceLine}${dateLine}${categoryLine}${divider}${summaryLine}${contentSection}${footer}`;
      
      // Derive a safe filename by replacing spaces with underscores and stripping non-safe chars
      const safeTitle = article.title
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_-]/g, "");
      
      const fileName = `${safeTitle || "article"}.txt`;

      const blob = new Blob([fileContent], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error downloading article:", err);
    }
  };

  // Modify categorization interest preferences
  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const updatedUser: UserProfile = {
      ...currentUser,
      interests: preferredInterests,
      notificationsEnabled: enableNotificationAlerts,
      notificationSettings: {
        ...currentUser.notificationSettings,
        subscribedCategories: preferredInterests,
        breaking: enableNotificationAlerts
      }
    };

    saveUserSession(updatedUser);
    setShowPreferencesModal(false);

    if (isOffline) return;

    try {
      await fetch("/api/auth/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          interests: preferredInterests,
          notificationsEnabled: enableNotificationAlerts,
          pushBreaking: enableNotificationAlerts
        })
      });
    } catch (e) {
      console.error("Failed syncing settings:", e);
    }
  };

  const handleInterestToggle = (cat: NewsCategory) => {
    setPreferredInterests(prev => 
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  // Submit Authentication
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    
    if (!authEmail || !authPassword || (isRegisterMode && !authUsername)) {
      setAuthError("Please provide all required credentials.");
      return;
    }

    if (isOffline) {
      // Simulated Auth when offline
      const mockId = isRegisterMode ? `usr-${Date.now()}` : "usr-normal";
      const mockProfile: UserProfile = {
        id: mockId,
        email: authEmail.toLowerCase(),
        username: authUsername || authEmail.split("@")[0],
        role: "user",
        interests: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY],
        notificationsEnabled: true,
        notificationSettings: {
          breaking: true,
          subscribedCategories: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY],
          frequency: "instant"
        },
        createdAt: new Date().toISOString(),
        savedArticles: []
      };
      
      saveUserSession(mockProfile);
      // Reset layout forms
      setAuthEmail("");
      setAuthPassword("");
      setAuthUsername("");
      return;
    }

    try {
      const endpoint = isRegisterMode ? "/api/auth/register" : "/api/auth/login";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: authEmail,
          password: authPassword,
          username: authUsername,
          interests: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY]
        })
      });

      const bodyData = await response.json();
      if (!response.ok) {
        setAuthError(bodyData.error || "Credentials authorization failed.");
        return;
      }

      saveUserSession(bodyData.user);
      setAuthEmail("");
      setAuthPassword("");
      setAuthUsername("");
    } catch (err) {
      setAuthError("Network request dropped. Try a offline showcase or retry.");
    }
  };

  // Immediate prefilled Login helper for comfortable review
  const runQuickLogin = async (email: string, pass: string) => {
    setAuthError("");
    setIsLoading(true);

    if (isOffline) {
      // Simulate instantly
      const mockUser: UserProfile = {
        id: email.includes("admin") ? "usr-admin" : "usr-normal",
        email: email,
        username: email.split("@")[0],
        role: email.includes("admin") ? "admin" : "user",
        interests: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY, NewsCategory.BUSINESS],
        notificationsEnabled: true,
        notificationSettings: {
          breaking: true,
          subscribedCategories: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY],
          frequency: "instant"
        },
        createdAt: new Date().toISOString(),
        savedArticles: ["art-tech-1", "art-world-1"]
      };
      saveUserSession(mockUser);
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: pass })
      });

      const bodyData = await response.json();
      if (!response.ok) {
        setAuthError(bodyData.error || "Login fail");
        setIsLoading(false);
        return;
      }

      saveUserSession(bodyData.user);
    } catch {
      setAuthError("Offline simulator login triggered.");
      // Standard offline mock login block
      runQuickLogin(email, pass);
    } finally {
      setIsLoading(false);
    }
  };

  // --- ADMIN FUNCTIONALITY INTERCHANGES ---
  const handleAdminDeleteUser = async (userId: string) => {
    if (isOffline) {
      alert("Requires Online active database context to execute user deletes.");
      return;
    }
    if (confirm("Permanently deactivate and delete this user?")) {
      try {
        const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
        if (res.ok) {
          alert("Account removed successfully.");
          // Refresh list triggers
          loadNotifications();
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleAdminToggleComment = async (commentId: string) => {
    if (isOffline) {
      setComments(prev => 
        prev.map(c => c.id === commentId ? { ...c, isBlocked: !c.isBlocked } : c)
      );
      return;
    }
    try {
      const res = await fetch(`/api/admin/comments/${commentId}/toggle`, { method: "POST" });
      if (res.ok) {
        // Toggle Locally
        setComments(prev => 
          prev.map(c => c.id === commentId ? { ...c, isBlocked: !c.isBlocked } : c)
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAdminDeleteArticle = async (artId: string) => {
    if (isOffline) {
      setArticles(prev => prev.filter(a => a.id !== artId));
      if (selectedArticle?.id === artId) setSelectedArticle(null);
      return;
    }
    if (confirm("Moderate and remove this news article?")) {
      try {
        const res = await fetch(`/api/admin/articles/${artId}`, { method: "DELETE" });
        if (res.ok) {
          setArticles(prev => prev.filter(a => a.id !== artId));
          if (selectedArticle?.id === artId) setSelectedArticle(null);
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleAdminCreateArticle = async (artMeta: Partial<Article>) => {
    if (isOffline) {
      const customId = `art-off-custom-${Date.now()}`;
      const newArt: Article = {
        id: customId,
        title: artMeta.title || "Custom Broadcast Event",
        sourceName: artMeta.sourceName || "Internal Wire",
        sourceUrl: "https://globalnewsconnect.org",
        author: artMeta.author || "Global News Service",
        summary: artMeta.summary || "",
        content: artMeta.content || "",
        publishedAt: new Date().toISOString(),
        category: (artMeta.category || NewsCategory.WORLD) as NewsCategory,
        imageUrl: artMeta.imageUrl || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600",
        readTime: "3 min read"
      };
      
      const prevCache = localStorage.getItem("gnc_articles_cache");
      const list: Article[] = prevCache ? JSON.parse(prevCache) : [];
      const updated = [newArt, ...list];
      localStorage.setItem("gnc_articles_cache", JSON.stringify(updated));
      setArticles(updated);
      setSelectedArticle(newArt);
      alert("Article posted locally in cache ledger successfully.");
      return;
    }

    try {
      const res = await fetch("/api/admin/articles/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(artMeta)
      });
      if (res.ok) {
        const data = await res.json();
        setArticles(prev => [data.article, ...prev]);
        setSelectedArticle(data.article);
        alert("Published standard live article successfully.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSimulateBroadcast = async (payload: { title: string; body: string; category: NewsCategory }) => {
    if (isOffline) {
      const mockNotif: AppNotification = {
        id: `notif-off-${Date.now()}`,
        title: payload.title,
        body: payload.body,
        category: payload.category,
        timestamp: new Date().toISOString(),
        isRead: false
      };
      const prevList = [...notifications];
      const updated = [mockNotif, ...prevList];
      setNotifications(updated);
      localStorage.setItem("gnc_notifications_cache", JSON.stringify(updated));
      setActiveNotificationToast(mockNotif);
      return;
    }

    try {
      const res = await fetch("/api/notifications/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        setActiveNotificationToast(data.notification);
        setNotifications(prev => [data.notification, ...prev]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const markNotificationRead = async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    if (activeNotificationToast?.id === id) setActiveNotificationToast(null);

    if (isOffline) return;
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141414] font-sans antialiased selection:bg-[#C41E3A]/10 selection:text-[#C41E3A] flex flex-col md:p-6 lg:p-8">
      
      {/* Dynamic Push Notification Banner - Style representing standard Android system banner alerts */}
      {activeNotificationToast && currentUser?.notificationsEnabled && (
        <div className="fixed top-4 left-4 right-4 md:left-auto md:right-6 md:w-96 bg-[#141414] text-white p-4 shadow-2xl border-l-[6px] border-[#C41E3A] z-50 animate-bounce rounded-r-lg">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-2">
              <span className="bg-[#C41E3A] text-white text-[9px] uppercase tracking-widest font-mono font-bold px-1.5 py-0.5 rounded">
                BREAKING NEWS
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Real-time update</span>
            </div>
            <button 
              onClick={() => markNotificationRead(activeNotificationToast.id)}
              className="text-slate-400 hover:text-white transition-all cursor-pointer p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <h4 className="font-semibold text-sm mt-2 text-slate-100 font-editorial-heading">
            {activeNotificationToast.title}
          </h4>
          <p className="text-xs text-slate-300 mt-1 font-sans line-clamp-2">
            {activeNotificationToast.body}
          </p>
          <div className="mt-3 flex gap-2 justify-end">
            <button
              onClick={() => {
                if (activeNotificationToast.articleId) {
                  const art = articles.find(a => a.id === activeNotificationToast.articleId);
                  if (art) setSelectedArticle(art);
                }
                markNotificationRead(activeNotificationToast.id);
              }}
              className="text-xs text-[#FAF9F6] bg-[#C41E3A] hover:bg-[#C41E3A]/90 transition-all font-mono font-semibold py-1 px-3 rounded-md cursor-pointer"
            >
              Read Article
            </button>
            <button
              onClick={() => markNotificationRead(activeNotificationToast.id)}
              className="text-xs text-slate-400 hover:text-white transition-all py-1 font-mono"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Primary Newspaper Viewport Frame */}
      <div className="w-full max-w-7xl mx-auto bg-[#FAF9F6] flex-1 flex flex-col p-4 md:p-8 border border-neutral-300 md:shadow-[0_0_50px_-12px_rgba(0,0,0,0.15)] relative overflow-hidden">
        
        {/* Newspaper Flag / Header */}
        <header className="double-border-bottom pb-5 mb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            
            {/* Left Header info */}
            <div className="hidden md:block">
              <div className="text-[11px] font-mono tracking-widest font-bold text-[#C41E3A] uppercase flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#C41E3A] animate-ping inline-block"></span>
                GNC Dispatch Network
              </div>
              <div className="text-xs text-neutral-500 font-serif italic mt-0.5">
                "Veritas Vos Liberabit"
              </div>
            </div>

            {/* Centered Large Masthead */}
            <div className="text-center md:absolute md:left-1/2 md:-translate-x-1/2 flex flex-col items-center">
              <h1 className="text-4xl md:text-[54px] font-black tracking-tighter leading-none font-editorial-heading uppercase text-neutral-900 cursor-pointer hover:text-[#C41E3A] transition-all"
                  onClick={() => { setActiveCategory("All"); setSearchQuery(""); }}>
                Global News Connect
              </h1>
            </div>

            {/* Right Header Edition index info */}
            <div className="text-right">
              <p className="text-xs font-serif font-bold italic text-neutral-800">
                Published Daily | World Edition
              </p>
              <p className="text-[11px] font-mono text-neutral-500 uppercase mt-0.5">
                {sysTimeStr}
              </p>
            </div>
          </div>

          {/* Core Telemetry and Interactive System Status Bar */}
          <div className="border-t border-[#141414] mt-4 pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className={`px-2.5 py-1 rounded font-mono font-bold text-[10px] tracking-wide flex items-center gap-1.5 border transition-all ${
                isOffline 
                  ? "bg-amber-500/10 text-amber-500 border-amber-500/20" 
                  : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
              }`}
                title="Click simulated network to turn on and demonstrate offline storage access!"
              >
                {isOffline ? (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                    <span>OFFLINE READER CACHE ACTIVE</span>
                  </>
                ) : (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                    <span>SYSTEM ONLINE (GEMINI LIVE CONNECTED)</span>
                  </>
                )}
              </span>

              {/* Offline Toggle Switch button */}
              <button
                onClick={() => setIsOffline(!isOffline)}
                className="text-[11px] hover:text-[#C41E3A] font-mono underline cursor-pointer hover:font-bold transition-all"
              >
                {isOffline ? "→ Go Online Network" : "→ Go Offline Simulation Mode"}
              </button>
            </div>

            {/* Quick Demo Access and Auth Indicators */}
            <div className="flex items-center gap-3 font-mono text-[11px]">
              {currentUser ? (
                <div className="flex items-center gap-2">
                  <span className="text-neutral-500">Reader:</span>
                  <span className="text-neutral-900 font-bold border-b border-dashed border-neutral-900 cursor-pointer"
                        onClick={() => setShowPreferencesModal(true)}>
                    @{currentUser.username} {currentUser.role === 'admin' && '👑'}
                  </span>
                  
                  {currentUser.role === "admin" && (
                    <button
                      onClick={() => setIsAdminViewActive(!isAdminViewActive)}
                      className="ml-2 px-2 py-0.5 bg-[#C41E3A] text-white text-[10px] rounded hover:bg-[#C41E3A]/90 transition-all font-bold cursor-pointer"
                    >
                      {isAdminViewActive ? "🗞️ View Newsroom" : "⚙️ Console Controller"}
                    </button>
                  )}

                  <button
                    onClick={() => saveUserSession(null)}
                    className="text-[#666666] hover:text-[#C41E3A] flex items-center gap-1 ml-2 cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-[#666666]">Showcase Quick Logins:</span>
                  <button
                    onClick={() => runQuickLogin("user@news.com", "demo123")}
                    className="cursor-pointer font-bold px-2 py-0.5 border border-dashed border-neutral-400 hover:border-neutral-900 transition-all text-neutral-800"
                  >
                    User
                  </button>
                  <button
                    onClick={() => runQuickLogin("admin@news.com", "admin123")}
                    className="cursor-pointer font-bold px-2 py-0.5 border border-[#C41E3A] text-[#C41E3A] hover:bg-[#C41E3A] hover:text-[#FAF9F6] transition-all"
                  >
                    Admin
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* PWA Download Banner (Google News style) */}
        <div className="bg-amber-50/70 border border-amber-200 p-3 rounded-lg mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-neutral-800 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#C41E3A]/10 text-[#C41E3A] rounded-full hidden sm:block">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p className="font-serif leading-relaxed text-neutral-800">
                Install the <strong>Global GNC News App Client</strong> directly on your Android / iOS or Desktop.
              </p>
              <p className="text-[11px] text-[#666666] font-mono mt-0.5">
                Support standalone reader grids, persistent alerts, and full simulated offline reading without consuming internet.
              </p>
            </div>
          </div>
          <button
            onClick={handleTriggerAppInstall}
            className="whitespace-nowrap bg-[#C41E3A] hover:bg-neutral-950 text-white font-mono font-bold text-xs px-4 py-2 rounded-md transition-all cursor-pointer flex items-center justify-center gap-1.5 mt-1 md:mt-0 shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>{isAppInstalled ? "INSTALLED ON DEVICE" : "INSTALL NEWS APP"}</span>
          </button>
        </div>

        {/* Dynamic Category Navigation Ribbon */}
        <nav className="border-b border-neutral-300 pb-3 mb-6 flex items-center justify-between gap-4 overflow-x-auto editorial-scroll">
          <div className="flex items-center gap-1">
            {[
              { id: "All", label: "Front Page" },
              { id: "For You", label: "For You 🎯" },
              { id: "Saved", label: "My Library 🗄️" },
              ...Object.values(NewsCategory).map(cat => ({ id: cat, label: cat }))
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === "For You" && !currentUser) {
                    alert("Please log in to build and view your personalized news feed!");
                    return;
                  }
                  if (tab.id === "Saved" && !currentUser) {
                    alert("Sync or register an account to retrieve saved items offline!");
                    return;
                  }
                  setActiveCategory(tab.id as any);
                  setIsAdminViewActive(false);
                }}
                className={`text-xs uppercase font-mono tracking-wider px-3 py-1.5 transition-all outline-none cursor-pointer ${
                  activeCategory === tab.id
                    ? "bg-[#141414] text-white font-bold"
                    : "text-neutral-700 hover:bg-neutral-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Core System search input & Date Picker filter */}
          <div className="flex items-center gap-3 flex-wrap md:flex-nowrap">
            {/* Elegant Vintage styled Date Picker filter */}
            <div className="flex items-center gap-1.5 bg-neutral-100 px-2 py-1 rounded border border-neutral-300 shadow-sm focus-within:border-[#C41E3A] focus-within:bg-[#FAF9F6] transition-all">
              <span className="text-[10px] font-mono font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Since:</span>
              <input
                id="published-after-picker"
                type="date"
                value={publishedAfter}
                onChange={(e) => {
                  const val = e.target.value;
                  setPublishedAfter(val);
                }}
                className="text-[11px] font-mono text-neutral-800 bg-transparent focus:outline-none cursor-pointer"
                title="Filter articles published after this date"
              />
              {publishedAfter && (
                <button
                  onClick={() => {
                    setPublishedAfter("");
                  }}
                  className="text-[10px] text-neutral-400 hover:text-[#C41E3A] px-1 rounded transition-all font-bold cursor-pointer"
                  title="Clear date filter"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 min-w-[200px]">
              <input
                type="text"
                placeholder="Search archives..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && triggerRefreshNews()}
                className="text-xs bg-neutral-100 placeholder-neutral-500 font-sans px-3 py-1.5 rounded border border-neutral-300 focus:outline-none focus:border-[#C41E3A] focus:bg-[#FAF9F6] transition-all flex-1"
              />
              <button
                onClick={triggerRefreshNews}
                className="bg-[#141414] text-white p-2 rounded hover:bg-[#C41E3A] transition-all cursor-pointer"
                title="Filter catalog"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </nav>

        {/* Real-time Automatic Collection Status Banner */}
        {!isOffline && (
          <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-900 shadow-sm animate-fadeIn">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse"></span>
              <span>
                <strong>Automated Live Feed Connected:</strong> Real-time dispatches are dynamically curated and published from trusted global networks (BBC, Reuters, Associated Press, Bloomberg, TechCrunch).
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-mono bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded">
                ⚡ AUTO-CURATING NEWS
              </span>
            </div>
          </div>
        )}

        {/* MAIN PANEL CONTENT GRID */}
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-20 text-center">
            <Loader className="w-10 h-10 text-[#C41E3A] animate-spin mb-4" />
            <p className="font-serif italic text-lg text-neutral-600">Retrieving today's wires & dispatches...</p>
          </div>
        ) : isAdminViewActive && currentUser?.role === "admin" ? (
          
          /* VIEW 1: ADMIN CONTROL BOARD CONTAINER */
          <div className="flex-1 min-h-0">
            <AdminPanel
              users={[]} // Handled modularly via state triggers or internal lookups
              comments={comments} // Feeds active catalog
              articles={articles} // General active list
              notifications={notifications}
              isOffline={isOffline}
              onToggleOffline={() => setIsOffline(!isOffline)}
              onDeleteUser={handleAdminDeleteUser}
              onToggleCommentBlock={handleAdminToggleComment}
              onDeleteArticle={handleAdminDeleteArticle}
              onSimulateNotification={handleSimulateBroadcast}
              onCreateArticle={handleAdminCreateArticle}
              geminiConnected={geminiConnected}
            />
          </div>
        ) : (

          /* VIEW 2: STANDARD NEWSPAPER BOARD GRID */
          <div className="flex-1 main-grid">
            
            {/* COLUMN 1: Detailed News Column / Featured Spot (Left-aligned) */}
            <div className="hero-article flex flex-col min-h-0">
              {selectedArticle ? (
                <div className="flex-1 flex flex-col min-h-0 editorial-scroll overflow-y-auto pr-3 font-sans">
                  
                  {/* Article header metadata */}
                  <div className="flex items-center justify-between gap-3 mb-2 flex-wrap md:flex-nowrap">
                    <span className="hero-label bg-red-100 text-[#C41E3A] text-[10px] uppercase font-bold px-2 py-0.5 rounded font-mono">
                      {selectedArticle.category}
                    </span>

                    <div className="flex items-center gap-3">
                      {/* Font size adjustment control */}
                      <div className="flex items-center gap-1 border border-neutral-300 bg-neutral-100/50 px-1.5 py-0.5 rounded shadow-sm">
                        <span className="text-[9px] font-mono font-bold text-[#666666] uppercase tracking-wider select-none">Size:</span>
                        <div className="flex items-center gap-0.5">
                          {(["sm", "base", "lg", "xl", "xxl"] as const).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setReaderFontSize(sz)}
                              className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded transition-all select-none cursor-pointer ${
                                readerFontSize === sz
                                  ? "bg-[#C41E3A] text-white"
                                  : "text-[#666666] hover:bg-neutral-200"
                              }`}
                              title={`Set text size to ${sz === "base" ? "Normal" : sz.toUpperCase()}`}
                            >
                              {sz === "sm" ? "A-" : sz === "base" ? "A" : sz === "lg" ? "A+" : sz === "xl" ? "A++" : "A+++"}
                            </button>
                          ))}
                        </div>
                      </div>

                      <span className="text-[10px] text-[#666666] font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {selectedArticle.readTime || "4 min read"}
                      </span>
                    </div>
                  </div>

                  <h1 className="hero-title text-[#141414] mb-3 leading-tight select-text font-editorial-heading uppercase">
                    {selectedArticle.title}
                  </h1>

                  <div className="flex justify-between items-center border-y border-neutral-300 py-2 mb-4 text-xs font-mono text-[#666666]">
                    <div>
                      By <span className="font-bold text-[#141414]">{selectedArticle.author || "Staff Writer"}</span> • {selectedArticle.sourceName}
                    </div>
                    <div>
                      {new Date(selectedArticle.publishedAt).toLocaleDateString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </div>
                  </div>

                  {/* Curated Illustrated Image */}
                  <div className="relative w-full h-56 bg-neutral-100 mb-4 overflow-hidden border border-neutral-300 group">
                    <img
                      src={selectedArticle.imageUrl || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800"}
                      alt={selectedArticle.title}
                      className="w-full h-full object-cover transition-all group-hover:scale-105 duration-500"
                    />
                    <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[9px] font-mono px-2 py-0.5 rounded">
                      CREDIT: Unsplash Photo Grid
                    </span>
                  </div>

                  {/* Dynamic Contextual Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-4 items-center">
                    <span className="text-[10px] uppercase font-mono font-bold text-neutral-400 mr-1 select-none">Focus Tags:</span>
                    {getArticleTags(selectedArticle).map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] uppercase font-mono px-2.5 py-0.5 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-600 transition-all font-semibold select-none hover:bg-[#C41E3A]/5 hover:text-[#C41E3A] hover:border-[#C41E3A]/40"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  {/* Gemini AI Auto-Generated Summary Section */}
                  {selectedArticle.content.trim().split(/\s+/).length > 500 && (
                    <div className="my-5 bg-gradient-to-r from-red-50/40 via-neutral-50 to-red-50/20 rounded-lg p-4 border border-red-100 shadow-sm relative overflow-hidden">
                      <div className="absolute top-0 right-0 h-16 w-16 bg-gradient-radial from-[#C41E3A]/5 to-transparent rounded-bl-full pointer-events-none" />
                      
                      <div className="flex items-center gap-2 mb-2">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C41E3A] opacity-75 flex-shrink-0"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#C41E3A] flex-shrink-0"></span>
                        </span>
                        <h4 className="text-[11px] font-mono tracking-wider font-bold text-[#C41E3A] uppercase flex items-center gap-1 leading-none">
                          ✨ Gemini AI Intelligent Digest
                        </h4>
                        <span className="text-[9px] font-mono text-neutral-400 bg-neutral-200/60 px-1.5 py-0.2 rounded font-medium select-none ml-auto">
                          AUTOPILOT SUMMARIZER
                        </span>
                      </div>

                      {isSummarizing ? (
                        <div className="py-2 flex items-center gap-2.5 text-xs text-neutral-500 font-mono">
                          <Loader className="w-3.5 h-3.5 text-[#C41E3A] animate-spin flex-shrink-0" />
                          <span>Gemini is compiling concise multi-paragraph takeaways...</span>
                        </div>
                      ) : summarizeError ? (
                        <div className="py-1 flex items-center justify-between text-xs text-neutral-500 font-mono">
                          <span>{summarizeError}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const content = selectedArticle.content;
                              setIsSummarizing(true);
                              setSummarizeError("");
                              fetch("/api/articles/summarize", {
                                method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ content })
                              })
                              .then(res => res.json())
                              .then(data => {
                                if (data.summary) {
                                  setSummariesCache(prev => ({ ...prev, [selectedArticle.id]: data.summary }));
                                    setSummarizeError("");
                                } else {
                                  throw new Error("No summary returned");
                                }
                              })
                              .catch(() => setSummarizeError("Failed to auto-generate AI summary."))
                              .finally(() => setIsSummarizing(false));
                            }}
                            className="text-[#C41E3A] hover:underline cursor-pointer font-bold uppercase text-[10px] ml-2"
                          >
                            RETRY
                          </button>
                        </div>
                      ) : summariesCache[selectedArticle.id] ? (
                        <div className={`text-neutral-700 font-sans antialiased font-medium select-text ${
                          readerFontSize === "sm" ? "text-[11px] space-y-1 leading-normal" :
                          readerFontSize === "lg" ? "text-sm space-y-2 leading-relaxed" :
                          readerFontSize === "xl" ? "text-base space-y-2.5 leading-relaxed" :
                          readerFontSize === "xxl" ? "text-lg space-y-3 leading-relaxed" :
                          "text-xs space-y-1.5 leading-relaxed"
                        }`}>
                          {summariesCache[selectedArticle.id].split("\n").map((line, lIdx) => {
                            const cleanLine = line.replace(/^[•\s*-]+/, "").trim();
                            if (!cleanLine) return null;
                            return (
                              <div key={lIdx} className="flex gap-2 items-start">
                                <span className="text-[#C41E3A] font-bold select-none mt-0.5">•</span>
                                <p>{cleanLine}</p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="py-1 text-xs text-neutral-400 font-mono">
                          Summary is ready for generation.
                        </div>
                      )}
                    </div>
                  )}

                  <p className={`font-serif italic leading-relaxed text-neutral-800 mb-4 border-l-4 border-[#C41E3A] pl-3.5 bg-neutral-100/50 py-2 ${
                    readerFontSize === "sm" ? "text-sm" :
                    readerFontSize === "lg" ? "text-lg" :
                    readerFontSize === "xl" ? "text-xl" :
                    readerFontSize === "xxl" ? "text-2xl" :
                    "text-base"
                  }`}>
                    "{selectedArticle.summary}"
                  </p>

                  <div className={`text-neutral-800 font-serif flex-1 select-text ${
                    readerFontSize === "sm" ? "text-xs space-y-3 leading-relaxed" :
                    readerFontSize === "lg" ? "text-base space-y-5 leading-relaxed" :
                    readerFontSize === "xl" ? "text-lg space-y-6 leading-relaxed" :
                    readerFontSize === "xxl" ? "text-xl space-y-7 leading-loose" :
                    "text-sm space-y-4 leading-relaxed"
                  }`}>
                    {selectedArticle.content.split("\n\n").map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>

                  {/* Actions / Bookmark controls */}
                  <div className="flex items-center justify-between border-t border-dashed border-neutral-300 pt-4 mt-6">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleSaveArticle(selectedArticle)}
                        className={`text-xs font-mono font-bold flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-all cursor-pointer ${
                          currentUser?.savedArticles.includes(selectedArticle.id)
                            ? "bg-emerald-50 text-emerald-700 border-emerald-250 hover:bg-emerald-100"
                            : "bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-100"
                        }`}
                        title={currentUser?.savedArticles.includes(selectedArticle.id) ? "Offline bookmarked" : "Download offline access"}
                      >
                        {currentUser?.savedArticles.includes(selectedArticle.id) ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-600" />
                            <span>AVAILABLE OFFLINE</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-4 h-4 text-neutral-600" />
                            <span>SAVE FOR OFFLINE</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleShareArticle(selectedArticle)}
                        className="text-xs font-mono font-bold flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100 transition-all cursor-pointer"
                        title="Share this article"
                      >
                        <Share2 className="w-4 h-4 text-neutral-600" />
                        <span>SHARE</span>
                      </button>

                      <button
                        onClick={() => handleDownloadArticle(selectedArticle)}
                        className="text-xs font-mono font-bold flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100 transition-all cursor-pointer"
                        title="Download full article as plain text"
                      >
                        <Download className="w-4 h-4 text-neutral-600" />
                        <span>DOWNLOAD FULL ARTICLE</span>
                      </button>
                    </div>

                    <a
                      href={selectedArticle.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-[#C41E3A] hover:underline flex items-center gap-1"
                    >
                      <span>Read Full Wire</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* READERS CONVERSATION PANEL */}
                  <div className="border-t border-neutral-300 pt-6 mt-6 pb-2">
                    <h3 className="font-editorial-heading font-bold text-lg text-[#141414] mb-3 flex items-center gap-1.5 border-b border-neutral-200 pb-2">
                      <MessageSquare className="w-4 h-4 text-[#C41E3A]" />
                      Global Readers Lounge ({comments.length})
                    </h3>

                    {/* Submit comment */}
                    {currentUser ? (
                      <form onSubmit={handlePostComment} className="mb-4">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Add your public dispatch review..."
                            value={commentInput}
                            onChange={(e) => setCommentInput(e.target.value)}
                            className="bg-neutral-100 placeholder-neutral-500 rounded border border-neutral-300 px-3 py-2 text-xs focus:outline-none focus:border-[#C41E3A] focus:bg-[#FAF9F6] flex-1 font-sans"
                            required
                          />
                          <button
                            type="submit"
                            className="bg-[#141414] hover:bg-[#C41E3A] text-white p-2.5 rounded transition-all cursor-pointer flex items-center gap-1 font-mono text-xs font-bold"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Post</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="bg-[#FAF9F6] rounded border border-neutral-250 p-2.5 pb-3 text-center mb-4">
                        <p className="text-xs text-[#666666] font-serif italic mb-2">
                          Please sign in or use quick-login in the sidebar panel to submit your thoughts to this wire.
                        </p>
                      </div>
                    )}

                    {/* Comments list */}
                    {comments.length === 0 ? (
                      <p className="text-xs text-[#666666] italic font-serif py-4">No citizen reviews recorded on this article yet.</p>
                    ) : (
                      <div className="space-y-3 max-h-52 overflow-y-auto pr-1">
                        {comments.map((comment) => (
                          <div key={comment.id} className="p-2.5 bg-neutral-100/50 rounded border border-neutral-200 text-xs font-sans">
                            <div className="flex justify-between items-center text-[#666666] mb-1">
                              <span className="font-bold text-[#141414]">@{comment.username}</span>
                              <span className="text-[10px] font-mono">
                                {new Date(comment.timestamp).toLocaleTimeString("en-US", {
                                  hour: "2-digit",
                                  minute: "2-digit"
                                })}
                              </span>
                            </div>
                            <p className="text-neutral-800 leading-relaxed font-sans text-xs italic">
                              "{comment.content}"
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 lg:p-12 text-center select-none bg-neutral-50/50">
                  <div className="max-w-md w-full border-4 border-double border-neutral-300 p-6 bg-[#FAF9F6] shadow-sm flex flex-col items-center">
                    {/* Header Banner */}
                    <div className="w-full text-center border-b-2 border-neutral-800 pb-3 mb-4">
                      <p className="text-[10px] font-mono tracking-widest font-black uppercase text-neutral-500 mb-1">
                        † THE CITIZEN LEDGER EDITION †
                      </p>
                      <h2 className="font-editorial-heading font-black text-2xl tracking-tight text-neutral-800 uppercase">
                        GLOBAL NEWS CONNECT
                      </h2>
                      <div className="flex justify-between items-center text-[9px] font-mono text-neutral-500 mt-1 px-1">
                        <span>VOL. XCXI NO. 142</span>
                        <span>EST. 2026</span>
                        <span>GLOBAL WIRE SERVICE</span>
                      </div>
                    </div>

                    {/* Styled Newspaper Placeholder Image */}
                    <div className="relative w-full aspect-video bg-neutral-200 border border-neutral-300 mb-4 overflow-hidden group">
                      <img
                        src="https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80"
                        alt="Vintage Newspaper Press"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover grayscale contrast-125 group-hover:grayscale-0 transition-all duration-700 ease-in-out"
                      />
                      <div className="absolute inset-0 bg-neutral-900/10 pointer-events-none mix-blend-color-burn" />
                      <div className="absolute bottom-2 right-2 bg-black/75 text-white text-[8px] font-mono px-2 py-0.5 rounded uppercase tracking-wider font-semibold">
                        Awaiting Fresh Dispatch
                      </div>
                    </div>

                    {/* Subheading / Captions */}
                    <p className="font-serif italic text-sm text-neutral-700 leading-relaxed mb-4 max-w-sm">
                      "Journalism is printing what someone else does not want printed; everything else is public relations."
                    </p>

                    {/* Visual Divider block mimicking print alignment layout */}
                    <div className="w-full border-t border-dashed border-neutral-300 p-3 bg-neutral-100/50 rounded flex flex-col gap-1 text-left">
                      <div className="flex gap-2 items-center">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C41E3A]" />
                        <span className="text-[10px] font-mono font-bold text-neutral-600 uppercase tracking-wider">
                          Quick Instructions:
                        </span>
                      </div>
                      <p className="text-[11px] font-sans text-neutral-600 leading-normal pl-3">
                        Select a dispatch news article card from the ledger list in the center column to explore the complete high-fidelity journal and real-time community responses.
                      </p>
                    </div>

                    {/* Miniature Index Columns for authentic newspaper touch */}
                    <div className="w-full grid grid-cols-3 gap-2 border-t-2 border-neutral-800 pt-3 mt-4 text-[9px] font-mono text-neutral-500 uppercase tracking-wider font-bold">
                      <div>
                        <span>▲ NYSE Index</span>
                        <span className="block text-emerald-600 font-semibold">+0.42%</span>
                      </div>
                      <div className="border-x border-neutral-300 px-1">
                        <span>● Live Node</span>
                        <span className="block text-[#C41E3A] font-semibold">Ready</span>
                      </div>
                      <div>
                        <span>⚡ Grounding</span>
                        <span className="block text-[#C41E3A] font-semibold">Active</span>
                      </div>
                    </div>

                  </div>
                </div>
              )}
            </div>

            {/* COLUMN 2: Today's Wire Broadcast Feed (Middle scroll) */}
            <div className="wire-section flex flex-col min-h-0 border-r border-neutral-300 pr-5">
              
              <div className="section-header flex items-center justify-between border-b border-[#141414] pb-2 mb-4">
                <span className="font-editorial-heading font-black text-lg tracking-tight uppercase">
                  THE DISPATCH WIRE
                </span>

                <span className="live-indicator bg-[#C41E3A] text-white text-[9px] px-1.5 py-0.5 rounded font-mono font-bold animate-pulse">
                  LIVE CORRIDORS
                </span>
              </div>

              {/* Warnings or AI Notifications */}
              {isLiveGroundingNotice && (
                <div className="bg-indigo-50 text-indigo-950 font-sans p-2 rounded text-[11px] mb-3 border border-indigo-200">
                  ✨ <strong>AI Grounding update</strong> loaded real-time world stories successfully.
                </div>
              )}

              {quotaExceededNotice && (
                <div className="bg-amber-50 text-amber-950 font-sans p-2 rounded text-[11px] mb-3 border border-amber-200">
                  ⚠️ <strong>Gemini Quota Exceeded:</strong> Live grounding service is fully booked. Loaded pre-cached offline dispatches gracefully.
                </div>
              )}

              {/* Articles selector wire list */}
              {articles.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 py-16">
                  <AlertCircle className="w-8 h-8 text-neutral-400 mb-2" />
                  <p className="font-serif italic text-xs text-[#666666]">
                    No corresponding stories found in this section.
                  </p>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto editorial-scroll space-y-3.5 pr-2">
                  {articles.map((art) => (
                    <div
                      key={art.id}
                      onClick={() => setSelectedArticle(art)}
                      className={`p-3 rounded-lg border transition-all cursor-pointer text-left ${
                        selectedArticle?.id === art.id
                          ? "bg-neutral-100 border-[#141414]"
                          : "bg-transparent border-transparent hover:bg-neutral-100/40"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1.5 justify-between">
                        <span className="text-[9px] font-mono uppercase bg-neutral-200 px-1.5 py-0.5 rounded text-neutral-700">
                          {art.category}
                        </span>
                        
                        <span className="text-[10px] text-neutral-550 font-mono">
                          {new Date(art.publishedAt).toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </span>
                      </div>

                      <h3 className="font-semibold text-[13px] leading-snug text-neutral-900 group-hover:text-[#C41E3A] font-sans">
                        {art.title}
                      </h3>

                      <p className="text-[11px] text-[#666666] line-clamp-2 mt-1 italic font-serif leading-normal">
                        {art.summary}
                      </p>

                      <div className="mt-2 text-[10px] font-mono text-[#666666] flex items-center justify-between">
                        <span>📰 {art.sourceName}</span>
                        {currentUser?.savedArticles.includes(art.id) && (
                          <span className="text-emerald-700 font-bold bg-emerald-50 px-1 rounded border border-emerald-100 font-sans text-[9px] tracking-tight">Offline Cached</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* COLUMN 3: Reader's Personalized Station / Android Settings (Right-oriented) */}
            <div className="personal-feed flex flex-col bg-[#F0EFE9]/90 border border-neutral-300 p-4 rounded-xl min-h-0">
              
              <div className="section-header border-b border-[#141414] pb-2 mb-4 flex items-center justify-between">
                <span className="font-editorial-heading font-black text-sm uppercase tracking-wider text-neutral-800">
                  PERSONALIZED CORNER
                </span>
                
                <Settings className="w-4 h-4 text-[#666666]" />
              </div>

              {/* Content Panel depends on current Authentication state */}
              {!currentUser ? (
                
                /* Subpanel A: Welcome and Form login block if not authorized */
                <div className="flex-grow flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="font-editorial-heading font-bold text-base text-neutral-900 mb-1">
                      Join Global Connect
                    </h3>
                    <p className="text-xs text-neutral-600 leading-relaxed font-serif">
                      Sign up with customized news category interests to compile your personalized "For You" journal feed, save articles offline, and join readers' dispatches.
                    </p>
                  </div>

                  {/* Quick Preset Accounts */}
                  <div className="bg-neutral-100 p-2.5 rounded border border-neutral-300 text-xs">
                    <p className="font-mono text-[9px] text-[#666666] uppercase tracking-wider mb-2 font-bold">
                      ⚡ Quick Tap Credentials:
                    </p>
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => runQuickLogin("user@news.com", "demo123")}
                        className="w-full text-left bg-white border border-neutral-300 px-2 py-1 rounded text-[11px] font-sans hover:border-neutral-805 hover:bg-neutral-100 flex justify-between items-center transition-all cursor-pointer"
                      >
                        <span className="font-semibold text-neutral-800">👤 Reader Account</span>
                        <span className="text-[9px] font-mono text-neutral-500">user@news.com</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => runQuickLogin("admin@news.com", "admin123")}
                        className="w-full text-left bg-white border border-[#C41E3A]/40 px-2 py-1 rounded text-[11px] font-sans hover:border-[#C41E3A] hover:bg-red-50/50 flex justify-between items-center transition-all cursor-pointer"
                      >
                        <span className="font-semibold text-[#C41E3A]">👑 Admin Console</span>
                        <span className="text-[9px] font-mono text-[#C41E3A]">admin@news.com</span>
                      </button>
                    </div>
                  </div>

                  {/* Auth Input form */}
                  <form onSubmit={handleAuthSubmit} className="space-y-2 text-xs font-sans">
                    {authError && (
                      <div className="p-2 bg-red-50 border border-red-200 text-[#C41E3A] text-[11px] rounded flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{authError}</span>
                      </div>
                    )}

                    {isRegisterMode && (
                      <div>
                        <label className="block text-[10px] uppercase font-mono text-neutral-500 mb-0.5">Username</label>
                        <input
                          type="text"
                          placeholder="johndoe"
                          value={authUsername}
                          onChange={(e) => setAuthUsername(e.target.value)}
                          className="w-full bg-white border border-neutral-300 px-3 py-1.5 rounded focus:outline-none focus:border-[#C41E3A] focus:bg-white"
                          required
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] uppercase font-mono text-neutral-500 mb-0.5">Email Address</label>
                      <input
                        type="email"
                        placeholder="user@news.com"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        className="w-full bg-white border border-neutral-300 px-3 py-1.5 rounded focus:outline-none focus:border-[#C41E3A] focus:bg-white"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase font-mono text-neutral-500 mb-0.5">Password</label>
                      <input
                        type="password"
                        placeholder="demo123"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        className="w-full bg-white border border-neutral-300 px-3 py-1.5 rounded focus:outline-none focus:border-[#C41E3A] focus:bg-white"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-[#141414] hover:bg-[#C41E3A] text-white py-2 rounded transition-all font-mono font-bold cursor-pointer"
                    >
                      {isRegisterMode ? "Create Free Account" : "Access Credentials Input"}
                    </button>
                  </form>

                  <div className="border-t border-neutral-300 pt-3 flex items-center justify-between text-xs font-mono">
                    <button
                      onClick={() => {
                        setIsRegisterMode(!isRegisterMode);
                        setAuthError("");
                      }}
                      className="text-neutral-700 hover:text-[#C41E3A] underline cursor-pointer"
                    >
                      {isRegisterMode ? "← Back to Login" : "Register fresh Account"}
                    </button>
                  </div>
                </div>

              ) : (

                /* Subpanel B: Active User Interest Profile and customizable alert centers */
                <div className="flex-1 flex flex-col justify-between space-y-4">
                  
                  {/* Subscriber Tag Banner */}
                  <div className="bg-white p-3 rounded-lg border border-neutral-300 flex items-center gap-3">
                    <div className="w-9 h-9 bg-[#141414] rounded-full flex items-center justify-center font-editorial-heading font-black text-white uppercase text-sm border-2 border-white shadow-inner">
                      {currentUser.username.substring(0, 2)}
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-neutral-900 leading-tight">
                        {currentUser.username}
                      </h4>
                      <p className="text-[9px] uppercase font-mono tracking-widest text-[#C41E3A] mt-0.5">
                        {currentUser.role === "admin" ? "System Administrator" : "Active Journal Reader"}
                      </p>
                    </div>
                  </div>

                  {/* Curated Interests categories */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-500">
                        Preferences & Interests
                      </span>
                      <button
                        onClick={() => {
                          setPreferredInterests(currentUser.interests);
                          setEnableNotificationAlerts(currentUser.notificationsEnabled);
                          setShowPreferencesModal(true);
                        }}
                        className="text-[10px] font-mono text-[#C41E3A] hover:underline cursor-pointer"
                      >
                        [Modify Settings]
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {currentUser.interests.length === 0 ? (
                        <p className="text-xs text-[#666666] italic font-serif leading-relaxed">No categories selected. Edit interests to build your personalised feed!</p>
                      ) : (
                        currentUser.interests.map((pref) => (
                          <span key={pref} className="inline-block bg-[#141414] text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase">
                            {pref}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Customizable Alert centers notifications */}
                  <div className="border-t border-neutral-300 pt-3 flex-grow flex flex-col justify-between">
                    <div>
                      <h4 className="font-editorial-heading font-bold text-xs uppercase text-neutral-800 mb-1.5">
                        Alert notifications logs ({notifications.length})
                      </h4>
                      
                      {notifications.length === 0 ? (
                        <p className="text-[10px] text-[#666666] italic font-serif py-4">No recent signals received over the broadcast networks.</p>
                      ) : (
                        <div className="space-y-1.5 max-h-36 overflow-y-auto editorial-scroll pr-1">
                          {notifications.slice(0, 4).map((not) => (
                            <div 
                              key={not.id} 
                              onClick={() => {
                                if (not.articleId) {
                                  const searchArt = articles.find(a => a.id === not.articleId);
                                  if (searchArt) setSelectedArticle(searchArt);
                                }
                                markNotificationRead(not.id);
                              }}
                              className={`p-2 rounded border text-[10px] cursor-pointer transition-all ${
                                not.isRead 
                                  ? "bg-[#FAF9F6]/80 text-[#666666] border-neutral-250" 
                                  : "bg-white text-neutral-900 border-[#C41E3A] font-semibold"
                              }`}
                            >
                              <div className="flex justify-between items-center text-[8px] uppercase font-mono tracking-wider mb-0.5">
                                <span className="text-[#C41E3A]">{not.category} Alert</span>
                                <span>{new Date(not.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                              <p className="truncate font-sans">{not.title}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Simulation Panel to help tester fire notifications */}
                    <div className="bg-[#FAF9F6] border border-neutral-250 p-2.5 rounded mt-3 text-[10px]">
                      <h5 className="font-bold text-neutral-800 flex items-center gap-1">
                        <Radio className="w-3 h-3 text-[#C41E3A]" />
                        Broadcast Simulator Hub
                      </h5>
                      <p className="text-[#666666] leading-relaxed mt-0.5 text-[9px]">
                        Reviewers can immediately simulate custom breaking dispatches from GNC using the <strong>Console Controller</strong> tab in top menu!
                      </p>
                    </div>

                  </div>

                </div>
              )}

            </div>

          </div>
        )}

      </div>

      {/* --- PREFERENCES EDITING MODAL FRAME --- */}
      {showPreferencesModal && currentUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-[#FAF9F6] border-2 border-[#141414] max-w-md w-full p-6 text-left shadow-2xl rounded-xl relative">
            <button
              onClick={() => setShowPreferencesModal(false)}
              className="absolute top-4 right-4 text-neutral-500 hover:text-black transition-all cursor-pointer p-1 rounded-full hover:bg-neutral-200"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-editorial-heading font-black text-xl text-neutral-900 uppercase border-b border-[#141414] pb-2 mb-4">
              Customize Newspaper Prefs
            </h3>

            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div>
                <label className="block text-xs uppercase font-mono tracking-wider text-[#666666] mb-2 font-bold">
                  Identify News Interests (Toggles)
                </label>
                
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(NewsCategory).map((cat) => {
                    const active = preferredInterests.includes(cat);
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => handleInterestToggle(cat)}
                        className={`py-2 px-3 text-xs font-mono font-bold text-left rounded border transition-all cursor-pointer flex items-center justify-between ${
                          active
                            ? "bg-[#141414] text-[#FAF9F6] border-[#141414]"
                            : "bg-[#FAF9F6] text-neutral-700 border-neutral-300 hover:bg-neutral-100"
                        }`}
                      >
                        <span>{cat}</span>
                        {active && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-neutral-500 mt-2 font-serif">
                  Selected categories immediately compile your custom Front-Page feed in the <strong>"For You"</strong> tab.
                </p>
              </div>

              <div className="border-t border-neutral-205 pt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableNotificationAlerts}
                    onChange={(e) => setEnableNotificationAlerts(e.target.checked)}
                    className="rounded border-neutral-300 text-[#C41E3A] focus:ring-[#C41E3A] w-4 h-4 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-neutral-800">
                    Enable Breaking News Push Notifications
                  </span>
                </label>
                <p className="text-[10px] text-neutral-500 mt-1 ml-6 leading-normal font-sans">
                  Whenever an editor publishes breaking alerts, a simulated smartphone drop banner triggers dynamically.
                </p>
              </div>

              <div className="flex gap-2 justify-end pt-4 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowPreferencesModal(false)}
                  className="px-4 py-2 border border-neutral-300 text-neutral-700 rounded text-xs font-mono cursor-pointer hover:bg-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#141414] hover:bg-[#C41E3A] text-white rounded text-xs font-mono font-bold cursor-pointer transition-all"
                >
                  Save Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- PWA MANUAL INSTALLATION TUTORIAL DIALOG --- */}
      {showPwaInstallModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-[#FAF9F6] border-2 border-[#141414] max-w-md w-full p-6 text-left shadow-2xl rounded-xl relative">
            <button
              onClick={() => setShowPwaInstallModal(false)}
              className="absolute top-4 right-4 text-neutral-500 hover:text-black transition-all cursor-pointer p-1 rounded-full hover:bg-neutral-200"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-3 border-b border-[#141414] pb-2">
              <Smartphone className="w-5 h-5 text-[#C41E3A]" />
              <h3 className="font-editorial-heading font-black text-xl text-neutral-900 uppercase">
                Install GNC News App
              </h3>
            </div>

            <p className="font-serif text-sm text-neutral-700 leading-relaxed mb-4">
              Get the premium, lightning-fast <strong>Global News Connect</strong> experience directly on your device home screen, just like Google News.
            </p>

            <div className="space-y-3 text-xs mb-5 font-sans">
              <div className="p-3 bg-neutral-100 rounded border border-neutral-200">
                <p className="font-bold text-[#C41E3A] uppercase font-mono text-[10px] mb-1">
                  🤖 Android (Chrome / Edge)
                </p>
                <p className="text-neutral-700 leading-relaxed">
                  Tap the three dots icon <strong className="font-mono text-xs">⋮</strong> in the top-right toolbar and tap <strong className="bg-[#FAF9F6] px-1 py-0.5 border border-neutral-300 rounded font-bold">Install app</strong> or <strong className="bg-[#FAF9F6] px-1 py-0.5 border border-neutral-300 rounded font-bold">Add to Home screen</strong>.
                </p>
              </div>

              <div className="p-3 bg-neutral-100 rounded border border-neutral-200">
                <p className="font-bold text-[#C41E3A] uppercase font-mono text-[10px] mb-1">
                  🍎 iOS iPhone/iPad (Safari)
                </p>
                <p className="text-neutral-700 leading-relaxed">
                  Tap the <strong className="text-indigo-600">Share</strong> button (square icon with upward arrow) at the browser base, scroll down, and tap <strong className="bg-[#FAF9F6] px-1 py-0.5 border border-neutral-300 rounded font-bold">Add to Home Screen ⊕</strong>.
                </p>
              </div>

              <div className="p-3 bg-neutral-100 rounded border border-neutral-200">
                <p className="font-bold text-[#C41E3A] uppercase font-mono text-[10px] mb-1">
                  💻 Desktop (Chrome & macOS Safari)
                </p>
                <p className="text-neutral-700 leading-relaxed">
                  Click the installation shortcut icon <strong className="bg-[#FAF9F6] px-1 border border-neutral-300 rounded">⊕</strong> in the browser address bar search bar, and select <strong className="font-bold">Install</strong>.
                </p>
              </div>
            </div>

            <div className="bg-emerald-50 border border-emerald-250 p-2.5 rounded text-[11px] text-emerald-800 flex gap-2 mb-5">
              <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong>Offline Sync Ready:</strong> The compiled service worker automatically pre-caches layout modules to work without internet coverage.
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setShowPwaInstallModal(false)}
                className="px-5 py-2 bg-[#141414] hover:bg-[#C41E3A] text-white rounded text-xs font-mono font-bold cursor-pointer transition-all uppercase tracking-wider"
              >
                Got It, Thank You
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Responsive Compact Footer branding */}
      <footer className="w-full max-w-7xl mx-auto border-t border-neutral-300 py-4 mt-6 text-center text-[10px] font-mono uppercase text-[#666666] tracking-widest flex flex-col md:flex-row items-center justify-between gap-2.5">
        <div>
          © 2026 GLOBAL NEWS CONNECT NETWORK. All rights reserved.
        </div>
        <div className="flex gap-4">
          <a href="#" className="hover:text-[#C41E3A]">Terms of Dispatch</a>
          <span>•</span>
          <a href="#" className="hover:text-[#C41E3A]">Privacy Act</a>
          <span>•</span>
          <span className="text-emerald-600 font-bold">Secure Verification Hub</span>
        </div>
      </footer>

    </div>
  );
}
