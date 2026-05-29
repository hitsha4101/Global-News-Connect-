/**
 * Shared Type Definitions for Global News Connect
 */

export enum NewsCategory {
  WORLD = "World",
  TECHNOLOGY = "Technology",
  BUSINESS = "Business",
  SCIENCE = "Science",
  HEALTH = "Health",
  SPORTS = "Sports",
  ENTERTAINMENT = "Entertainment"
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: "user" | "admin";
  interests: NewsCategory[];
  notificationsEnabled: boolean;
  notificationSettings: {
    breaking: boolean;
    subscribedCategories: NewsCategory[];
    frequency: "instant" | "daily" | "weekly";
  };
  createdAt: string;
  savedArticles: string[]; // List of article IDs
}

export interface Article {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  author: string;
  summary: string;
  content: string;
  publishedAt: string;
  category: NewsCategory;
  imageUrl: string;
  readTime: string;
  isFlagged?: boolean;
}

export interface Comment {
  id: string;
  articleId: string;
  userId: string;
  username: string;
  content: string;
  timestamp: string;
  isBlocked?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  category: NewsCategory;
  articleId?: string;
  isRead: boolean;
}

export interface AppState {
  currentUser: UserProfile | null;
  articles: Article[];
  savedArticles: Article[]; // For full offline accessibility
  notifications: AppNotification[];
  isOffline: boolean;
  activeCategory: NewsCategory | "All" | "For You" | "Saved";
  searchQuery: string;
  isDevAdmin: boolean;
}
