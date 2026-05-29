import React, { useState, useEffect } from "react";
import { Article, Comment, UserProfile, NewsCategory, AppNotification } from "../types.ts";
import { Shield, Users, Radio, AlertTriangle, FileText, ToggleLeft, ToggleRight, Trash2, CheckCircle, WifiOff, Wifi, Plus, Globe } from "lucide-react";

interface AdminPanelProps {
  users: UserProfile[];
  comments: Comment[];
  articles: Article[];
  notifications: AppNotification[];
  isOffline: boolean;
  onToggleOffline: () => void;
  onDeleteUser: (userId: string) => void;
  onToggleCommentBlock: (commentId: string) => void;
  onDeleteArticle: (articleId: string) => void;
  onSimulateNotification: (notif: { title: string; body: string; category: NewsCategory }) => void;
  onCreateArticle: (article: Partial<Article>) => void;
  geminiConnected: boolean;
}

export default function AdminPanel({
  users,
  comments,
  articles,
  notifications,
  isOffline,
  onToggleOffline,
  onDeleteUser,
  onToggleCommentBlock,
  onDeleteArticle,
  onSimulateNotification,
  onCreateArticle,
  geminiConnected
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<"users" | "moderation" | "broadcast" | "create">("broadcast");
  
  // Create Article form state
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<NewsCategory>(NewsCategory.WORLD);
  const [newSource, setNewSource] = useState("Associated Press");
  const [newAuthor, setNewAuthor] = useState("Jonathan Miller");
  const [newSummary, setNewSummary] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newImage, setNewImage] = useState("https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800");

  // Broadcast form state
  const [pushTitle, setPushTitle] = useState("🚨 DEEP SPACE TELEMETRY RECEIVED");
  const [pushBody, setPushBody] = useState("Scientists confirm receipt of repeating signals from Proxima b corridor.");
  const [pushCategory, setPushCategory] = useState<NewsCategory>(NewsCategory.SCIENCE);

  const handleCreateArticle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newContent) return alert("Title and Content are required.");
    onCreateArticle({
      title: newTitle,
      category: newCategory,
      sourceName: newSource,
      author: newAuthor,
      summary: newSummary || newTitle.substring(0, 80) + "...",
      content: newContent,
      imageUrl: newImage
    });
    // Reset Form
    setNewTitle("");
    setNewSummary("");
    setNewContent("");
  };

  const handleBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pushTitle || !pushBody) return;
    onSimulateNotification({
      title: pushTitle,
      body: pushBody,
      category: pushCategory
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl flex flex-col h-full text-slate-200 shadow-2xl overflow-hidden font-sans">
      {/* Header Panel */}
      <div className="bg-slate-950 p-5 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-rose-500/10 text-rose-400 p-2.5 rounded-xl border border-rose-500/20">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-semibold text-lg tracking-tight text-white flex items-center gap-2">
              Console Admin Control
            </h1>
            <p className="text-xs text-slate-400">GLOBAL NEWS CONNECT System Host</p>
          </div>
        </div>

        {/* Real-time Telemetry Indicators */}
        <div className="flex items-center gap-2.5">
          <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border flex items-center gap-1.5 ${
            geminiConnected 
              ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" 
              : "bg-slate-800 text-slate-500 border-slate-700"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${geminiConnected ? 'bg-indigo-400 animate-pulse' : 'bg-slate-600'}`}></span>
            Gemini Search Enabled
          </span>

          <button 
            onClick={onToggleOffline}
            className={`cursor-pointer px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all ${
              isOffline 
                ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-semibold" 
                : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
            }`}
            title="Demonstrate dynamic LocalStorage caching offline support!"
          >
            {isOffline ? (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span>Simulated Offline</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span>Live Mode Connected</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Admin Module Navigation Tabs */}
      <div className="grid grid-cols-4 bg-slate-950/60 border-b border-slate-800 text-xs font-mono font-medium">
        <button
          onClick={() => setActiveTab("broadcast")}
          className={`py-3.5 border-b-2 text-center transition-all cursor-pointer ${
            activeTab === "broadcast" ? "border-rose-500 text-rose-400 bg-slate-900/45" : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Radio className="w-3.5 h-3.5 inline mr-1.5" />
          Push Broadcast
        </button>
        <button
          onClick={() => setActiveTab("create")}
          className={`py-3.5 border-b-2 text-center transition-all cursor-pointer ${
            activeTab === "create" ? "border-rose-500 text-rose-400 bg-slate-900/45" : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Plus className="w-3.5 h-3.5 inline mr-1.5" />
          Create News
        </button>
        <button
          onClick={() => setActiveTab("users")}
          className={`py-3.5 border-b-2 text-center transition-all cursor-pointer ${
            activeTab === "users" ? "border-rose-500 text-rose-400 bg-slate-900/45" : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Users className="w-3.5 h-3.5 inline mr-1.5" />
          Manage Users ({users.length})
        </button>
        <button
          onClick={() => setActiveTab("moderation")}
          className={`py-3.5 border-b-2 text-center transition-all cursor-pointer ${
            activeTab === "moderation" ? "border-rose-500 text-rose-400 bg-slate-900/45" : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 inline mr-1.5" />
          Moderate Feed
        </button>
      </div>

      {/* Main Panel Content Scroll Area */}
      <div className="flex-1 overflow-y-auto p-6 bg-slate-900/50">
        
        {/* TAB 1: Broadcasting Breaking News */}
        {activeTab === "broadcast" && (
          <div className="space-y-5">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <h3 className="font-semibold text-sm text-slate-200 mb-1">Interactive Breaking News Simulation</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Broadcast breaking alerts directly to the connected Android device. This triggers a stylized, immediate push-notification dialog at the top of the mobile screen in real time.
              </p>
            </div>

            <form onSubmit={handleBroadcast} className="space-y-4">
              <div>
                <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Alert Header</label>
                <input
                  type="text"
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Alert Category</label>
                <select
                  value={pushCategory}
                  onChange={(e) => setPushCategory(e.target.value as NewsCategory)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {Object.values(NewsCategory).map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Push Snippet Body</label>
                <textarea
                  value={pushBody}
                  onChange={(e) => setPushBody(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white h-24 focus:outline-none focus:border-rose-500 resize-none"
                  required
                ></textarea>
              </div>

              <button
                type="submit"
                className="w-full bg-rose-600 hover:bg-rose-500 text-white font-medium text-sm py-3 rounded-xl transition-all shadow-lg shadow-rose-950/20 active:translate-y-[1px] cursor-pointer"
              >
                Send Mock Push Notification
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: Custom News Articles Creator */}
        {activeTab === "create" && (
          <form onSubmit={handleCreateArticle} className="space-y-4 font-sans">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Title Headline</label>
                <input
                  type="text"
                  placeholder="e.g., Breakthrough fusion energy reactor joins power grid"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as NewsCategory)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {Object.values(NewsCategory).map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Reputed News Publisher</label>
                <input
                  type="text"
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Author Broadcaster</label>
                <input
                  type="text"
                  value={newAuthor}
                  onChange={(e) => setNewAuthor(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Image URL Placeholder</label>
              <input
                type="url"
                value={newImage}
                onChange={(e) => setNewImage(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Summary Lead Bullet (2-3 sentences)</label>
              <input
                type="text"
                placeholder="Brief summary sentence..."
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs uppercase font-mono font-medium text-slate-400 mb-1.5">Full Editorial Markdown/Plain Text Content</label>
              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Insert full news report contents here..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white h-36 focus:outline-none focus:border-rose-500 resize-none font-sans"
                required
              ></textarea>
            </div>

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm py-3 rounded-xl transition-all shadow-lg active:translate-y-[1px] cursor-pointer"
            >
              Post Moderated Live Article
            </button>
          </form>
        )}

        {/* TAB 3: Registered Users Administration Table */}
        {activeTab === "users" && (
          <div className="space-y-4">
            <h3 className="font-semibold text-sm mb-3">Registered Users Directory</h3>
            {users.length === 0 ? (
              <p className="text-xs text-slate-500">No users registered yet.</p>
            ) : (
              <div className="overflow-hidden border border-slate-800 rounded-xl bg-slate-950 font-sans">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 font-mono text-[10px] uppercase">
                      <th className="p-3">Username / Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Preferences</th>
                      <th className="p-3 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((usr) => (
                      <tr key={usr.id} className="border-b border-slate-900 hover:bg-slate-900/40">
                        <td className="p-3">
                          <div className="font-semibold text-white">{usr.username}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{usr.email}</div>
                        </td>
                        <td className="p-3 capitalize">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-mono border ${
                            usr.role === "admin" 
                              ? "bg-rose-500/10 text-rose-400 border-rose-500/20" 
                              : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                          }`}>
                            {usr.role}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="text-slate-400">Interests: {usr.interests.join(", ") || "None"}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">Alerts: {usr.notificationsEnabled ? "ON" : "OFF"}</div>
                        </td>
                        <td className="p-3 text-right">
                          {usr.role === "admin" ? (
                            <span className="text-slate-500 text-[10px] italic">System Locked</span>
                          ) : (
                            <button
                              onClick={() => onDeleteUser(usr.id)}
                              className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-rose-950/20 transition-all cursor-pointer"
                              title="Delete Account"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            
            <div className="bg-slate-950/45 p-4 rounded-xl border border-slate-800 text-xs text-slate-400 mt-6 leading-relaxed">
              <strong>Showcase Credentials:</strong>
              <div className="mt-2 space-y-1 font-mono text-[11px] grid grid-cols-2">
                <div>📬 User: <span className="text-emerald-400">user@news.com</span> / <span className="text-slate-300">demo123</span></div>
                <div>⚡ Admin: <span className="text-emerald-400">admin@news.com</span> / <span className="text-slate-300">admin123</span></div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: General News & Comment Moderation */}
        {activeTab === "moderation" && (
          <div className="space-y-6">
            {/* Article Deletion / Moderation Board */}
            <div className="space-y-3">
              <h3 className="font-semibold text-xs uppercase font-mono text-slate-400 tracking-wider">Published Articles Moderation</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {articles.map((art) => (
                  <div key={art.id} className="p-3 bg-slate-950 rounded-xl border border-slate-850 flex items-center justify-between gap-3 text-xs">
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-white truncate">{art.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{art.sourceName} • {art.category}</div>
                    </div>
                    <button
                      onClick={() => onDeleteArticle(art.id)}
                      className="text-rose-400 hover:text-rose-300 p-1.5 rounded bg-rose-500/5 hover:bg-rose-500/10 transition-all cursor-pointer"
                      title="Delist News"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Comments Administration and Reporting Panel */}
            <div className="space-y-3 pt-4 border-t border-slate-800">
              <h3 className="font-semibold text-xs uppercase font-mono text-slate-400 tracking-wider">Readers Discussion Oversight</h3>
              {comments.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No comments submitted yet across articles.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {comments.map((comm) => (
                    <div 
                      key={comm.id} 
                      className={`p-3 bg-slate-950 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all ${
                        comm.isBlocked ? "border-amber-500/30 bg-amber-500/5" : "border-slate-850"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-white">{comm.username}</span>
                          <span className="text-[9px] text-slate-500 font-mono">{new Date(comm.timestamp).toLocaleTimeString()}</span>
                          {comm.isBlocked && (
                            <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono">Blocked</span>
                          )}
                        </div>
                        <p className="text-slate-300 text-xs mt-1 italic font-sans truncate">"{comm.content}"</p>
                      </div>

                      <button
                        onClick={() => onToggleCommentBlock(comm.id)}
                        className={`text-xs px-2.5 py-1.5 rounded-lg font-mono transition-all cursor-pointer ${
                          comm.isBlocked 
                            ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30" 
                            : "bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 border border-amber-500/30"
                        }`}
                      >
                        {comm.isBlocked ? "Approve" : "Block"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </div>
      
      {/* Footer Branding */}
      <div className="bg-slate-950 px-6 py-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500 font-mono">
        <span>© 2026 GNC NETWORK</span>
        <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> SECURE CONSOLE LIVE</span>
      </div>
    </div>
  );
}
