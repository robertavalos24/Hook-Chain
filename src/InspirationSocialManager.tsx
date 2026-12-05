import * as React from 'react';
import { useState, useEffect } from "react";
import * as ReactDOM from "react-dom/client";
import { validateDirectImageUrl } from "./utils/cloudinary";

export interface InspirationPost {
  id: string;
  url: string;
  imageUrl?: string;
  caption?: string;
  platform?: "instagram" | "tiktok" | "pinterest" | "custom";
  createdAt?: string;
  tags?: string[];
}

export const InspirationSocialManager: React.FC = () => {
  const [posts, setPosts] = useState<InspirationPost[]>([]);
  const [instagramUrl, setInstagramUrl] = useState<string>("");
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [manualImageUrl, setManualImageUrl] = useState<string>("");
  const [manualCaption, setManualCaption] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Load posts from local storage and firestore
  const loadPosts = async () => {
    try {
      // 1. Try local storage
      const local = JSON.parse(localStorage.getItem("hc_inspiration_posts") || "[]");
      if (Array.isArray(local) && local.length > 0) {
        setPosts(local);
      }

      // 2. Fetch from cloud
      const res = await fetch("/api/db/sync?collection=inspiration");
      if (res.ok) {
        const cloudData = await res.json();
        if (Array.isArray(cloudData) && cloudData.length > 0) {
          setPosts(cloudData);
          localStorage.setItem("hc_inspiration_posts", JSON.stringify(cloudData));
        }
      }
    } catch (err) {
      console.warn("Could not load inspiration posts:", err);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  // Save posts locally and to Firestore
  const savePosts = async (updated: InspirationPost[], newPost?: InspirationPost) => {
    setPosts(updated);
    localStorage.setItem("hc_inspiration_posts", JSON.stringify(updated));

    if (newPost) {
      try {
        await fetch("/api/db/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            collection: "inspiration",
            id: newPost.id,
            data: newPost
          })
        });
      } catch (err) {
        console.warn("Cloud inspiration sync failed:", err);
      }
    }
  };

  // Module 6 #3: Instagram Direct Lookbook Importer
  const handleImportInstagram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instagramUrl.trim()) return;

    setIsImporting(true);
    try {
      const res = await fetch("/api/instagram/import-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: instagramUrl.trim() })
      });
      const data = await res.json();

      if (data.success && data.post) {
        const updated = [data.post, ...posts];
        await savePosts(updated, data.post);
        setInstagramUrl("");
        showToast("✓ Instagram lookbook photo and caption imported successfully!");
      } else {
        showToast("Error importing post: " + (data.error || "Please check URL"));
      }
    } catch (err: any) {
      showToast("Import error: " + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  // Manual Add
  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualImageUrl.trim()) return;

    const imgCheck = validateDirectImageUrl(manualImageUrl);
    if (!imgCheck.isValid) {
      showToast(imgCheck.errorMessage || "Base64 images are strictly prohibited. Use an http://, https://, or Cloudinary URL.");
      return;
    }

    const newPost: InspirationPost = {
      id: `insp_${Date.now()}`,
      url: imgCheck.sanitizedUrl || manualImageUrl.trim(),
      imageUrl: imgCheck.sanitizedUrl || manualImageUrl.trim(),
      caption: manualCaption.trim() || "Artisan Lookbook Inspiration",
      platform: "custom",
      createdAt: new Date().toISOString()
    };

    const updated = [newPost, ...posts];
    await savePosts(updated, newPost);
    setManualImageUrl("");
    setManualCaption("");
    showToast("✓ Lookbook photo added and synced to cloud!");
  };

  const handleDeletePost = async (id: string) => {
    const updated = posts.filter(p => p.id !== id);
    setPosts(updated);
    localStorage.setItem("hc_inspiration_posts", JSON.stringify(updated));

    try {
      await fetch(`/api/db/sync?collection=inspiration&id=${id}`, { method: "DELETE" });
    } catch {}
  };

  return (
    <div 
      className="bg-white text-stone-900 rounded-2xl border border-stone-200 shadow-sm overflow-hidden p-5 space-y-6"
      style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif" }}
    >
      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-4 right-4 z-[999999] bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-2xl text-xs font-bold border border-stone-700">
          {toastMsg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-stone-200">
        <div>
          <div className="text-xs font-extrabold text-amber-600 uppercase tracking-wider">Storefront Lookbook & Social</div>
          <h2 className="text-base font-black text-stone-900">Inspiration & Instagram Importer</h2>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-stone-100 text-stone-600">
          {posts.length} Curated Looks
        </span>
      </div>

      {/* Module 6 #3: Instagram Importer Card */}
      <form onSubmit={handleImportInstagram} className="p-4 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-lg">📸</span>
          <h3 className="font-extrabold text-xs text-stone-900">Instagram One-Tap Importer</h3>
        </div>
        <p className="text-[11.5px] text-stone-600">
          Paste any Instagram post URL from <code>@hook_an_chain</code> to pull the image and description into your customer lookbook.
        </p>

        <div className="flex gap-2">
          <input
            type="url"
            required
            value={instagramUrl}
            onChange={e => setInstagramUrl(e.target.value)}
            placeholder="https://www.instagram.com/p/..."
            className="flex-1 px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
          />
          <button
            type="submit"
            disabled={isImporting}
            className="px-4 py-2 rounded-lg bg-stone-950 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer transition-all shrink-0"
          >
            {isImporting ? "Importing..." : "Import Post →"}
          </button>
        </div>
      </form>

      {/* Manual Photo Add */}
      <form onSubmit={handleManualAdd} className="space-y-2 p-3.5 rounded-xl bg-stone-50 border border-stone-200">
        <h4 className="font-bold text-xs text-stone-800">Or Add Direct Photo URL</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="url"
            required
            value={manualImageUrl}
            onChange={e => setManualImageUrl(e.target.value)}
            placeholder="Image URL (https://...)"
            className="px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
          />
          <input
            type="text"
            value={manualCaption}
            onChange={e => setManualCaption(e.target.value)}
            placeholder="Caption / Styling notes..."
            className="px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-1.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold cursor-pointer transition-all"
        >
          Add to Lookbook
        </button>
      </form>

      {/* Lookbook Gallery */}
      <div className="space-y-3">
        <h3 className="font-extrabold text-xs text-stone-700 uppercase tracking-wider">Active Inspiration Feed</h3>
        {posts.length === 0 ? (
          <div className="text-center py-6 text-stone-400 text-xs">
            No lookbook items yet. Import your first post above to populate your customer storefront!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {posts.map(post => (
              <div 
                key={post.id} 
                className="group relative rounded-xl overflow-hidden border border-stone-200 bg-stone-100 aspect-square shadow-2xs"
              >
                <img 
                  src={post.imageUrl || post.url} 
                  alt={post.caption || "Lookbook photo"}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  onError={(e: any) => {
                    e.target.src = "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=400&q=80";
                  }}
                />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-between text-white text-[11px]">
                  <p className="line-clamp-3 leading-tight">{post.caption}</p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      className="px-2 py-1 rounded bg-stone-900 hover:bg-stone-800 text-white font-bold text-[10px]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Global initializer
declare global {
  interface Window {
    InspirationSocialManager: typeof InspirationSocialManager;
    renderInspirationSocial: (containerOrId?: string | HTMLElement) => void;
  }
}

window.renderInspirationSocial = function (containerOrId?: string | HTMLElement) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }
  if (!el) {
    el = document.getElementById("hc-inspiration-social-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "hc-inspiration-social-root";
      document.body.appendChild(el);
    }
  }
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }
  target._reactRoot.render(React.createElement(InspirationSocialManager, {}));
};

window.InspirationSocialManager = InspirationSocialManager;
