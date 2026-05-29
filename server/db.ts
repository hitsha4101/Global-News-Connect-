import { promises as fs } from "fs";
import * as path from "path";
import { Article, Comment, UserProfile, NewsCategory, AppNotification } from "../src/types.js";

const DB_PATH = path.join(process.cwd(), "db.json");

export interface DatabaseSchema {
  users: UserProfile[];
  userPasswords: Record<string, string>; // userId -> plaintext/simple password for showcase
  articles: Article[];
  comments: Comment[];
  notifications: AppNotification[];
}

// Highly polished initial articles for robust fallback and offline support
const INITIAL_ARTICLES: Article[] = [
  {
    id: "art-tech-1",
    title: "The Dawn of Quantum Supremacy in Edge Computing Devices",
    sourceName: "Wired News",
    sourceUrl: "https://wired.com",
    author: "Elena Rostova",
    summary: "A breakthrough research team has successfully integrated an ultra-low thermal quantum chip into portable edge nodes, promising infinite speedups for cryptographic tasks outside large datacenters.",
    content: "Quantum computing has long been confined to complex cryo-chambers inside hyperscale datacenters. However, a joint consortium of researchers from MIT and Munich Tech has announced 'EdgeQuantum-V', a 12-qubit computational cell operating at custom-controlled ambient temperature grids.\n\nHistorically, thermal interference would immediately cause qubit decoherence. By implementing a high-pressure sapphire optical lattice, the research group stable-trapped synthetic qubits. In benchmark testing, this edge quantum node processed localized homomorphic encryption algorithms in 1.4 milliseconds — a task requiring over 48 hours on the fastest ARM-based edge chips.\n\nThis marks a profound shift in localized operations. Scaled field test units are already being deployed to select marine research ships to solve deep-sea sonar modeling simulations in real-time.",
    publishedAt: "2026-05-19T14:30:00Z",
    category: NewsCategory.TECHNOLOGY,
    imageUrl: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=800&q=80",
    readTime: "4 min read"
  },
  {
    id: "art-world-1",
    title: "Global Accord on Blue Zone Ocean Protection Reaches Consensus",
    sourceName: "BBC News",
    sourceUrl: "https://bbc.co.uk",
    author: "Marcus Vance",
    summary: "Representatives from 164 countries have formally committed to the Geneva Ocean Treaty, creating the largest contiguous marine sanctuary on the planet with enforced military patrols.",
    content: "After three consecutive weeks of grueling overnight summits in Geneva, the United Nations delegates have finalized the 'Universal Blue Accord'. This landmarks a legally binding protection mandate covering 30% of high seas territorial corridors by the year 2030.\n\nThe centerpiece of this historic treaty is the Atlantic Mid-Ridge Corridor, spanning 4.2 million square kilometers. All forms of extractive industrial fishing, deep-sea mining, and commercial cargo routing are strictly prohibited in this zone. Enforcement will be overseen by a multinational satellite constellation and local joint marine coast guards.\n\nClimate scientists have hailed the treaty as the single most critical intervention to prevent total coral ecosystem collapse and rebuild migratory tuna habitats globally.",
    publishedAt: "2026-05-19T08:15:00Z",
    category: NewsCategory.WORLD,
    imageUrl: "https://images.unsplash.com/photo-1518156677180-95a2893f3e9f?auto=format&fit=crop&w=800&q=80",
    readTime: "5 min read"
  },
  {
    id: "art-business-1",
    title: "Interest Rates Pivot: Central Banks Coordinate Unprecedented Inflation Target Rate Cuts",
    sourceName: "Bloomberg",
    sourceUrl: "https://bloomberg.com",
    author: "Sarah Jenkins",
    summary: "In a surprise coordinated morning drop, the Federal Reserve, ECB, and Bank of Japan lower core lending fees by 50 basis points to support supply-chain investments.",
    content: "Global stock indices spiked sharply on Tuesday morning following a synchronized monetary easing maneuver across continents. Facing clear plateaus in European manufacturing metrics and normalizing energy indexes, central bankers have shifted their focus from capping demand to incentivizing deep tech and grid-level capital infusions.\n\nFed Chairman Jerome Powell confirmed the transition of policies, suggesting that inflation is no longer the principal threat to post-pandemic models. Capital markets responded with enthusiasm, especially in industrial robotics and renewable construction sectors.\n\nSmall-business indexes across the OECD rose by an average of 3.8% in pre-market trading, representing the single highest-velocity recovery week in recent quarters.",
    publishedAt: "2026-05-19T06:00:00Z",
    category: NewsCategory.BUSINESS,
    imageUrl: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=800&q=80",
    readTime: "3 min read"
  },
  {
    id: "art-science-1",
    title: "Mars Rover Transmits Stunning Evidence of Liquid Aquifer Networks",
    sourceName: "Nature",
    sourceUrl: "https://nature.com",
    author: "Dr. Alistair Finch",
    summary: "Deep-radar scanning instruments on the Perseverance II rover have detected complex, pulsing saline corridors 5 meters beneath the Jezero Crater floor.",
    content: "A major update from NASA's Mars Science Mission has shocked astrobiologists. Standard micro-vibrational echo sensors have identified intermittent subsurface water flow patterns along the sedimentary shelf structures.\n\nThe moisture profiles indicate a hyper-saline composition (similar to Calcium Perchlorate brines), which keeps the water in a liquid state despite Mars' below-freezing ambient surface temperatures. Radar returns show high-density thermal variances, indicating these underground aquifers might be heated by leftover micro-volcanic vents.\n\nSpeculation is rising on the possibility of active microbial life. Future cores scheduled for drilling may confirm standard metabolic bio-signatures in the coming weeks.",
    publishedAt: "2026-05-18T21:40:00Z",
    category: NewsCategory.SCIENCE,
    imageUrl: "https://images.unsplash.com/photo-1614728894747-a83421e2b9c9?auto=format&fit=crop&w=800&q=80",
    readTime: "6 min read"
  },
  {
    id: "art-health-1",
    title: "Novel Cellular Reprogramming Therapy Demonstrates Complete Arthritis Reversal",
    sourceName: "Lancet Medical Journal",
    sourceUrl: "https://thelancet.com",
    author: "Mei-Ling Carter",
    summary: "A human phase-1 trial targeting chronic arthritic joint degeneration using temporary Yamanaka factors has successfully regenerated healthy cartilage layers within three months.",
    content: "A research paper published in Lancet has stunned rheumatology circles. Instead of managing systemic inflammation, a revolutionary genetic therapy delivered via nanoscale lipid carriers successfully reprogrammed local chondrocyte cells back to their embryonic growth states.\n\nOver the course of 12 weeks, the 40 test subjects demonstrated a 92% increase in localized collagen density and a total reduction in reported osteophyte friction scores. No significant adverse inflammation markers or off-target cell growth spikes were tracked in any of the patients.\n\n'We are moving from joint replacement to joint rejuvenation,' commented lead author Carter. Standard plans for worldwide multicenter phase-2 trials are currently undergoing expedited regulatory review.",
    publishedAt: "2026-05-18T10:00:00Z",
    category: NewsCategory.HEALTH,
    imageUrl: "https://images.unsplash.com/photo-1530026405186-ed1ea0ac7a63?auto=format&fit=crop&w=800&q=80",
    readTime: "4 min read"
  },
  {
    id: "art-sports-1",
    title: "Breakthrough Underdog Victory in Global Athletics Championship 100m Dash",
    sourceName: "Sports Illustrated",
    sourceUrl: "https://si.com",
    author: "Danielle Stone",
    summary: "21-year-old amateur wildcard runner Oliver Kojo clocks a mind-bending 9.68 seconds to shatter continental records and claim gold.",
    content: "In what is being called the single greatest shock in athletics history, Oliver Kojo of Ghana won the 100m sprint final from lane 8. Facing five-time grand champion athletes, Kojo delivered a blistering start and maintained a flawless mechanical posture to edge out competitors.\n\nKojo, who entered the qualifying brackets on a developmental wildcard pass, had spent the season training on unpaved gravel tracks with local athletic associations.\n\n'I didn't think about the records, I just ran for my community,' Kojo stated in a teary post-win interview. Commercial sponsorships are already flooding in as the sports world prepares for next Olympic cycle selections.",
    publishedAt: "2026-05-18T18:20:00Z",
    category: NewsCategory.SPORTS,
    imageUrl: "https://images.unsplash.com/photo-1502224562085-639556652f33?auto=format&fit=crop&w=800&q=80",
    readTime: "3 min read"
  },
  {
    id: "art-long-analysis-1",
    title: "The Geneva AI Charter: Global Powers Agree on Binding Safety Safeguards",
    sourceName: "Reuters World",
    sourceUrl: "https://reuters.com",
    author: "Amara Okoye",
    summary: "Seventy-two sovereign nations and forty-five tech giants have signed a landmark binding legal charter establishing absolute human oversight and monitoring on high-performance general systems.",
    content: "In a historic and highly anticipated visual coordinates forum in Geneva, representatives from seventy-two sovereign states and forty-five leading global technology corporations signed the First Universal Charter on General Autonomous Systems. This event is being hailed by legal scholars and computational theorists alike as the absolute water-shed moment of the twenty-first century. The comprehensive document, which runs over six hundred pages of highly detailed legal-technical guidelines, establishes the world's very first legally binding framework of guidelines designed to govern the training, military containment, and public deployment of artificial intelligence.\n\nFor nearly a decade, global policy-makers have watched with growing consternation as the computational capacity assigned to private enterprise scaled at double-exponential speed. While local governments struggled to understand basic neural architectures, massive datacenters were constructed across independent jurisdictions, effectively operating in a legal vacuum. The newly enacted charter addresses this severe asymmetry by imposing a strict, globally standardized audit scheme on any model utilizing computing infrastructures exceeding ten to the twenty-sixth power of floating-point operations. Any enterprise intending to cross this specific threshold must register, submit to independent validation, and maintain absolute physical kill-switches.\n\nFurthermore, a crucial pillar of the Geneva visual forum is the complete, unconditional ban on autonomous lethal weaponry and algorithmic target indicators that bypass immediate human verification loops. 'We cannot delegate the ultimate decision of life and death to automated weights and biases,' remarked Ambassador Cecile Durand, who spearheaded the diplomatic consensus representing the European Consortium of Scientists. This clause was heavily debated, with multiple defense and security conglomerates raising strong objections regarding tactical delays, but global pressure from civil society and premier academic institutes eventually solidified the absolute human-in-the-loop guarantee as an non-negotiable term of signing.\n\nTo enforce these extensive regulations, the Charter institutes the International AI Advisory Board (IAIB), a highly specialized multinational monitoring body modeled after traditional atomic energy inspection commissions. The IAIB will possess designated authority to conduct unannounced on-site thermal and network audits of any datacenter across signing countries. If a facility is discovered running unlogged experimental training grids or bypassing basic alignment guards, the advisory board can order immediate physical disconnection of power lines and coordinate severe international economic sanctions against the violating entity.\n\nThe response from the corporate sector has been mixed but generally compliant. Leading executive scientists from multiple tech giants delivered joint addresses expressing support for the regulatory alignment, noting that standard rules mitigate safety liabilities and discourage dangerous competitive races. Nevertheless, some independent computer science unions caution that small, non-aligned groups operating in underground sovereign nodes might capitalize on these restrictions to train optimized malicious agents without regulatory friction. The Geneva global accord represents only the first step in a prolonged, multi-decadal struggle to preserve humanity's control over its own creations. It is a historical testament that global community can still unite when facing universal futures.",
    publishedAt: "2026-05-20T05:00:00Z",
    category: NewsCategory.TECHNOLOGY,
    imageUrl: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80",
    readTime: "7 min read"
  }
];

const INITIAL_USERS: UserProfile[] = [
  {
    id: "usr-normal",
    email: "user@news.com",
    username: "news_reader",
    role: "user",
    interests: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY],
    notificationsEnabled: true,
    notificationSettings: {
      breaking: true,
      subscribedCategories: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY],
      frequency: "instant"
    },
    createdAt: "2026-05-19T10:00:00Z",
    savedArticles: []
  },
  {
    id: "usr-admin",
    email: "admin@news.com",
    username: "news_commander",
    role: "admin",
    interests: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY, NewsCategory.BUSINESS, NewsCategory.SCIENCE, NewsCategory.HEALTH],
    notificationsEnabled: true,
    notificationSettings: {
      breaking: true,
      subscribedCategories: [NewsCategory.WORLD, NewsCategory.TECHNOLOGY, NewsCategory.BUSINESS, NewsCategory.SCIENCE],
      frequency: "instant"
    },
    createdAt: "2023-01-01T00:00:00Z",
    savedArticles: ["art-tech-1", "art-world-1"]
  }
];

const INITIAL_USER_PASSWORDS: Record<string, string> = {
  "usr-normal": "demo123",
  "usr-admin": "admin123"
};

const INITIAL_COMMENTS: Comment[] = [
  {
    id: "comm-1",
    articleId: "art-tech-1",
    userId: "usr-normal",
    username: "news_reader",
    content: "This is staggering! Imagine having high-performance quantum processing in small drone or satellite systems. Cryptography is really changing.",
    timestamp: "2026-05-19T15:10:00Z"
  },
  {
    id: "comm-2",
    articleId: "art-world-1",
    userId: "usr-admin",
    username: "news_commander",
    content: "An excellent milestone for marine conservation. The challenge now is actual physical enforcement on the high seas. Multi-national effort is a must.",
    timestamp: "2026-05-19T09:00:00Z"
  }
];

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: "notif-1",
    title: "BREAKING - Global Accord Signed",
    body: "164 countries have agreed to the massive Blue Zone Geneva Ocean Preservation Accord, preserving 30% of high seas.",
    timestamp: "2026-05-19T08:20:00Z",
    category: NewsCategory.WORLD,
    articleId: "art-world-1",
    isRead: false
  },
  {
    id: "notif-2",
    title: "BREAKING TECH ALERT",
    body: "Researchers showcase quantum supremacy on edge computing lattices. Breakthrough speeds observed.",
    timestamp: "2026-05-19T14:35:00Z",
    category: NewsCategory.TECHNOLOGY,
    articleId: "art-tech-1",
    isRead: false
  }
];

export class Database {
  private static cachedData: DatabaseSchema | null = null;

  public static async get(): Promise<DatabaseSchema> {
    if (this.cachedData) {
      return this.cachedData;
    }

    try {
      const exists = await fs
        .access(DB_PATH)
        .then(() => true)
        .catch(() => false);

      if (exists) {
        const content = await fs.readFile(DB_PATH, "utf-8");
        this.cachedData = JSON.parse(content);
        return this.cachedData!;
      }
    } catch (e) {
      console.error("Failed to read database file, compiling fallbacks:", e);
    }

    // Default configuration bootstrap
    const defaultDb: DatabaseSchema = {
      users: INITIAL_USERS,
      userPasswords: INITIAL_USER_PASSWORDS,
      articles: INITIAL_ARTICLES,
      comments: INITIAL_COMMENTS,
      notifications: INITIAL_NOTIFICATIONS
    };

    await this.save(defaultDb);
    this.cachedData = defaultDb;
    return defaultDb;
  }

  public static async save(schema: DatabaseSchema): Promise<void> {
    this.cachedData = schema;
    try {
      await fs.writeFile(DB_PATH, JSON.stringify(schema, null, 2), "utf-8");
    } catch (e) {
      console.error("Failed writing persistent database:", e);
    }
  }

  // Articles helpers
  public static async getArticles(): Promise<Article[]> {
    const db = await this.get();
    return db.articles;
  }

  public static async addArticles(newArticles: Article[]): Promise<void> {
    const db = await this.get();
    // Prevent duplicate entries
    const existingIds = new Set(db.articles.map(a => a.id));
    const uniqueNews = newArticles.filter(a => !existingIds.has(a.id));
    if (uniqueNews.length > 0) {
      db.articles = [...uniqueNews, ...db.articles]; // Prepends newest
      await this.save(db);
    }
  }

  public static async removeArticle(id: string): Promise<void> {
    const db = await this.get();
    db.articles = db.articles.filter(a => a.id !== id);
    // Remove cleanups
    db.comments = db.comments.filter(c => c.articleId !== id);
    db.notifications = db.notifications.filter(n => n.articleId !== id);
    await this.save(db);
  }

  // Moderation
  public static async updateArticleFlag(id: string, isFlagged: boolean): Promise<void> {
    const db = await this.get();
    const art = db.articles.find(a => a.id === id);
    if (art) {
      art.isFlagged = isFlagged;
      await this.save(db);
    }
  }

  // Comments helpers
  public static async getComments(articleId?: string): Promise<Comment[]> {
    const db = await this.get();
    if (articleId) {
      return db.comments.filter((c) => c.articleId === articleId && !c.isBlocked);
    }
    return db.comments;
  }

  public static async addComment(comment: Comment): Promise<Comment> {
    const db = await this.get();
    db.comments.push(comment);
    await this.save(db);
    return comment;
  }

  public static async toggleCommentBlock(commentId: string): Promise<void> {
    const db = await this.get();
    const comment = db.comments.find(c => c.id === commentId);
    if (comment) {
      comment.isBlocked = !comment.isBlocked;
      await this.save(db);
    }
  }

  // Users helpers
  public static async getUsers(): Promise<UserProfile[]> {
    const db = await this.get();
    return db.users;
  }

  public static async findUserByEmail(email: string): Promise<UserProfile | null> {
    const db = await this.get();
    return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  public static async registerUser(profile: UserProfile, secret: string): Promise<UserProfile> {
    const db = await this.get();
    db.users.push(profile);
    db.userPasswords[profile.id] = secret;
    await this.save(db);
    return profile;
  }

  public static async updatePreferences(userId: string, interests: NewsCategory[], notificationsEnabled: boolean, pushBreaking: boolean): Promise<UserProfile | null> {
    const db = await this.get();
    const user = db.users.find(u => u.id === userId);
    if (user) {
      user.interests = interests;
      user.notificationsEnabled = notificationsEnabled;
      user.notificationSettings.breaking = pushBreaking;
      user.notificationSettings.subscribedCategories = interests;
      await this.save(db);
      return user;
    }
    return null;
  }

  public static async updateSavedStatus(userId: string, articleId: string, action: "save" | "unsave"): Promise<UserProfile | null> {
    const db = await this.get();
    const user = db.users.find(u => u.id === userId);
    if (user) {
      if (action === "save") {
        if (!user.savedArticles.includes(articleId)) {
          user.savedArticles.push(articleId);
        }
      } else {
        user.savedArticles = user.savedArticles.filter(id => id !== articleId);
      }
      await this.save(db);
      return user;
    }
    return null;
  }

  public static async deleteUser(userId: string): Promise<void> {
    const db = await this.get();
    db.users = db.users.filter(u => u.id !== userId);
    delete db.userPasswords[userId];
    await this.save(db);
  }

  // Notifications
  public static async getNotifications(userId?: string): Promise<AppNotification[]> {
    const db = await this.get();
    return db.notifications;
  }

  public static async addNotification(notif: AppNotification): Promise<AppNotification> {
    const db = await this.get();
    db.notifications.unshift(notif); // Put on top
    await this.save(db);
    return notif;
  }

  public static async markNotificationRead(id: string): Promise<void> {
    const db = await this.get();
    const notif = db.notifications.find(n => n.id === id);
    if (notif) {
      notif.isRead = true;
      await this.save(db);
    }
  }

  public static async clearNotifications(): Promise<void> {
    const db = await this.get();
    db.notifications = [];
    await this.save(db);
  }
}
