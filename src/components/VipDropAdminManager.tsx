import React, { useState } from 'react';
import { useAppContext } from '../store';
import { VipSubscriber, SocialFeedPost } from '../types';
import { 
  Bell, 
  Sparkles, 
  Users, 
  Download, 
  Search, 
  Trash2,
  RefreshCw, 
  Plus, 
  Instagram, 
  Video, 
  ExternalLink, 
  Check, 
  Mail, 
  Phone, 
  Copy, 
  Send, 
  ShieldCheck, 
  Share2, 
  Eye, 
  Tag
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface DropItem {
  id: string;
  bagType: string;
  quantity: string;
  color: string;
  accessories: string;
}

export function VipDropAdminManager() {
  const { 
    vipSubscribers, 
    removeVipSubscriber, 
    clearAllVipSubscribers, 
    addVipSubscriber,
    socialPosts,
    addSocialPost,
    deleteSocialPost,
    socialBrandConfig,
    updateSocialBrandConfig,
    recipes,
    materials
  } = useAppContext();
  const { mode } = useTheme();

  const [activeTab, setActiveTab] = useState<'subscribers' | 'social_branding' | 'broadcast_simulator'>('subscribers');
  const [searchTerm, setSearchTerm] = useState('');
  const [interestFilter, setInterestFilter] = useState<string>('all');
  const [copiedDraft, setCopiedDraft] = useState(false);

  // New Subscriber Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newInterest, setNewInterest] = useState<'ready_made_drops' | 'luxury_yarns' | 'commission_slots' | 'all'>('all');

  // New Social Post State
  const [isAddPostOpen, setIsAddPostOpen] = useState(false);
  const [postPlatform, setPostPlatform] = useState<'instagram' | 'tiktok'>('instagram');
  const [postCaption, setPostCaption] = useState('');
  const [postHandle, setPostHandle] = useState(socialBrandConfig.instagramHandle);
  const [postImageUrl, setPostImageUrl] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [postBagName, setPostBagName] = useState('');
  const [postYarnColor, setPostYarnColor] = useState('');
  const [postTags, setPostTags] = useState('#chunkycrochet #handmade');

  // Dynamic Inventory Options
  const readyMadeBags = materials.filter(m => m.category === 'Ready-Made Bags' || m.unit === 'bags' || (m.name && m.name.toLowerCase().includes('ready-made')));
  const bagTypes = Array.from(new Set(readyMadeBags.map(m => m.name))).filter(Boolean);

  const yarnColors = Array.from(new Set(
    materials.filter(m => m.category === 'Yarn').map(m => m.name)
  )).filter(Boolean);
  
  const accessoriesList = Array.from(new Set(
    materials
      .filter(m => 
        m.category !== 'Yarn' && 
        m.category !== 'Ready-Made Bags' && 
        m.unit !== 'bags' && 
        !m.name.toLowerCase().includes('ready-made') && 
        !m.name.toLowerCase().includes('frame') && 
        !m.category.toLowerCase().includes('frame')
      )
      .map(m => m.name)
  )).filter(Boolean);

  // Broadcast Draft Config
  const [dropItems, setDropItems] = useState<DropItem[]>([]);
  const [selectedBagType, setSelectedBagType] = useState(() => bagTypes.length > 0 ? bagTypes[0] : 'Chelsea Double');
  const [selectedQuantity, setSelectedQuantity] = useState('1');
  const [selectedColor, setSelectedColor] = useState(() => yarnColors.length > 0 ? yarnColors[0] : 'Oat Milk');
  const [selectedAccessories, setSelectedAccessories] = useState('None');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);

  const filteredSubscribers = vipSubscribers.filter(sub => {
    const matchesSearch = 
      sub.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.email.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesInterest = 
      interestFilter === 'all' || 
      sub.interests.includes('all') || 
      sub.interests.includes(interestFilter as any);

    return matchesSearch && matchesInterest;
  });

  const exportSubscribersCsv = () => {
    if (vipSubscribers.length === 0) return;
    const headers = ['ID', 'Name', 'Email', 'Interests', 'Date Subscribed', 'Notes'];
    const rows = vipSubscribers.map(s => [
      s.id,
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.email}"`,
      `"${(s.interests || []).join('; ')}"`,
      s.dateSubscribed,
      `"${(s.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hook_and_chain_vip_subscribers_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddSubscriberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    addVipSubscriber({
      name: newName.trim() || 'Subscriber',
      email: newEmail.trim(),
      interests: [newInterest]
    });
    setIsAddModalOpen(false);
    setNewName('');
    setNewEmail('');
  };

  const handleAddPostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postImageUrl.trim() || !postCaption.trim()) return;

    addSocialPost({
      platform: postPlatform,
      caption: postCaption.trim(),
      handle: postHandle.trim() || (postPlatform === 'instagram' ? socialBrandConfig.instagramHandle : socialBrandConfig.tiktokHandle),
      imageUrl: postImageUrl.trim(),
      postUrl: postUrl.trim() || (postPlatform === 'instagram' ? socialBrandConfig.instagramUrl : socialBrandConfig.tiktokUrl),
      likesCount: Math.floor(Math.random() * 2000) + 500,
      bagName: postBagName.trim() || undefined,
      yarnColor: postYarnColor.trim() || undefined,
      tags: postTags.split(' ').map(t => t.trim()).filter(Boolean)
    });

    setIsAddPostOpen(false);
    setPostCaption('');
    setPostImageUrl('');
    setPostUrl('');
    setPostBagName('');
    setPostYarnColor('');
  };

  const addDropItem = () => {
    setDropItems(prev => [...prev, {
      id: `di_${Date.now()}`,
      bagType: selectedBagType,
      quantity: selectedQuantity,
      color: selectedColor,
      accessories: selectedAccessories
    }]);
  };

  const removeDropItem = (id: string) => {
    setDropItems(prev => prev.filter(item => item.id !== id));
  };
    
  const storeUrl = window.location.origin + '?mode=ready_made';
  
  const activeItems = dropItems.length > 0 ? dropItems : [{
    id: 'temp',
    bagType: selectedBagType,
    quantity: selectedQuantity,
    color: selectedColor,
    accessories: selectedAccessories
  }];

  const itemsText = activeItems.map(item => {
    const acc = item.accessories && item.accessories !== 'None' ? ` with ${item.accessories}` : '';
    const cleanBag = item.bagType.replace(new RegExp(`\\s*-\\s*${item.color}`, 'i'), '');
    return `• ${item.quantity}x ${cleanBag} in ${item.color}${acc}`;
  }).join('\n');
  
  const subjectBagType = activeItems.length === 1 
    ? activeItems[0].bagType.replace(new RegExp(`\\s*-\\s*${activeItems[0].color}`, 'i'), '')
    : 'New Arrivals';

  const generatedBroadcastEmail = `Subject: Hook & Chain Inventory Update: ${subjectBagType}\n\nHi {{name}},\n\nOur inventory has just been updated! We have added the following to the shop:\n\n${itemsText}\n\nShop the latest update here:\n${storeUrl}\n\nThank you for supporting slow handmade fashion.\n\nWarmly,\nHook & Chain Atelier`;

  const copyBroadcastDraft = () => {
    navigator.clipboard?.writeText(generatedBroadcastEmail);
    setCopiedDraft(true);
    setTimeout(() => setCopiedDraft(false), 2000);
  };

  const sendAutomatedEmails = async () => {
    const emails = filteredSubscribers.map(s => s.email).filter(Boolean).join(',');
    if (!emails) {
      alert("No subscribers in the current filter list.");
      return;
    }
    
    setSendingBroadcast(true);
    try {
      const safeBody = generatedBroadcastEmail.replace('Hi {{name}},', 'Hi Subscriber,').replace(/Subject:.*\n\n/, '');
      const subject = `Hook & Chain Inventory Update: ${subjectBagType}`;
      
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'hookanchain@gmail.com', // Primary to yourself or a non-reply
          bcc: emails,
          subject,
          body: safeBody
        })
      });
      
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to send");
      
      setSendSuccess(true);
      setTimeout(() => {
        setSendSuccess(false);
        setActiveTab('subscribers');
        setDropItems([]);
      }, 1500);
    } catch (e: any) {
      alert(`Error sending emails: ${e.message}\n\nPlease ensure your GMAIL_APP_PASSWORD is set in your .env file.`);
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className={`p-6 rounded-3xl border shadow-sm ${
        mode === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider">
                <Bell size={13} className="text-amber-500" />
                Brand Growth Hub
              </span>
              <span className="text-xs text-stone-400 font-medium">
                {vipSubscribers.length} Registered Subscribers
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
              Mailing List & Social Community Manager
            </h3>
            <p className="text-xs text-stone-500 max-w-2xl leading-relaxed">
              Grow your patron waitlist, simulate high-converting drop announcements, and manage your Instagram & TikTok brand lookbook feeds.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportSubscribersCsv}
              disabled={vipSubscribers.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 text-white hover:bg-stone-800 text-xs font-bold transition-all cursor-pointer shadow-sm"
            >
              <Plus size={14} />
              <span>Add Subscriber</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 pt-6 mt-6 border-t border-stone-100 dark:border-stone-800">
          <button
            type="button"
            onClick={() => setActiveTab('subscribers')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'subscribers'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
            }`}
          >
            <Users size={14} />
            <span>Mailing List Subscribers ({vipSubscribers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('broadcast_simulator')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'broadcast_simulator'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
            }`}
          >
            <Send size={14} />
            <span>Drop Announcement Simulator</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('social_branding')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'social_branding'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
            }`}
          >
            <Instagram size={14} />
            <span>Social Handles & Lookbook Feeds ({socialPosts.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: SUBSCRIBERS LIST */}
      {activeTab === 'subscribers' && (
        <div className={`p-6 rounded-3xl border shadow-sm space-y-4 ${
          mode === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
        }`}>
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-3 text-stone-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search subscribers by name, email, phone, or IG handle..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={interestFilter}
                onChange={e => setInterestFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-medium focus:outline-none"
              >
                <option value="all">All Drop Interests</option>
                <option value="ready_made_drops">🛍️ Ready-Made Bags</option>
                <option value="luxury_yarns">🧶 Rare Yarns</option>
                <option value="commission_slots">🎨 Commission Slots</option>
              </select>
            </div>
          </div>

          {/* Subscribers Table */}
          {filteredSubscribers.length === 0 ? (
            <div className="py-12 text-center text-stone-400 space-y-2">
              <Users size={32} className="mx-auto opacity-40" />
              <p className="text-sm font-medium">No subscribers match your search.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-100 dark:border-stone-800 text-stone-400 uppercase tracking-wider font-bold">
                    <th className="pb-3 px-3">Patron</th>
                    <th className="pb-3 px-3">Contact</th>
                    <th className="pb-3 px-3">Drop Interests</th>
                    <th className="pb-3 px-3">Joined Date</th>
                    <th className="pb-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {filteredSubscribers.map(sub => (
                    <tr key={sub.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50 transition-colors">
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-stone-900 dark:text-stone-100">{sub.name}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <a 
                            href={`mailto:${encodeURIComponent(sub.email)}`}
                            className="text-stone-800 dark:text-stone-200 font-mono hover:underline hover:text-amber-700 transition-colors flex items-center gap-1"
                            title={`Email ${sub.name}`}
                          >
                            <Mail size={11} className="text-amber-600 shrink-0" />
                            <span>{sub.email}</span>
                          </a>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          {sub.interests.map(interest => (
                            <span key={interest} className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                              {interest === 'ready_made_drops' && '🛍️ Ready-Made'}
                              {interest === 'luxury_yarns' && '🧶 Rare Yarns'}
                              {interest === 'commission_slots' && '🎨 Commissions'}
                              {interest === 'all' && '✨ All Drops'}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-stone-400 font-mono text-[11px]">
                        {sub.dateSubscribed}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeVipSubscriber(sub.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                          title="Remove subscriber"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BROADCAST SIMULATOR */}
      {activeTab === 'broadcast_simulator' && (
        <div className={`p-6 rounded-3xl border shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-6 ${
          mode === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
        }`}>
          <div className="space-y-4">
            <div>
              <h4 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100">
                Mailing List Updates
              </h4>
              <p className="text-xs text-stone-500 mt-0.5">
                Automatically generate and send inventory updates to the {filteredSubscribers.length} subscribers in your current filter.
              </p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  Bag Type
                </label>
                <select
                  value={selectedBagType}
                  onChange={e => setSelectedBagType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium focus:ring-2 focus:ring-amber-500"
                >
                  {bagTypes.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                  {!bagTypes.includes(selectedBagType) && <option value={selectedBagType}>{selectedBagType}</option>}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  Quantity Added
                </label>
                <input
                  type="number"
                  min="1"
                  value={selectedQuantity}
                  onChange={e => setSelectedQuantity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  Colorway
                </label>
                <select
                  value={selectedColor}
                  onChange={e => setSelectedColor(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium focus:ring-2 focus:ring-amber-500"
                >
                  {yarnColors.map(color => (
                    <option key={color} value={color}>{color}</option>
                  ))}
                  {!yarnColors.includes(selectedColor) && <option value={selectedColor}>{selectedColor}</option>}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  Accessories / Finish
                </label>
                <select
                  value={selectedAccessories}
                  onChange={e => setSelectedAccessories(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium focus:ring-2 focus:ring-amber-500"
                >
                  <option value="None">None</option>
                  {accessoriesList.map(acc => (
                    <option key={acc} value={acc}>{acc}</option>
                  ))}
                  {selectedAccessories !== 'None' && !accessoriesList.includes(selectedAccessories) && (
                    <option value={selectedAccessories}>{selectedAccessories}</option>
                  )}
                </select>
              </div>
            </div>
            
            <button
              type="button"
              onClick={addDropItem}
              className="w-full mt-2 py-2.5 rounded-xl border-2 border-dashed border-stone-200 dark:border-stone-700 text-stone-500 hover:border-amber-400 hover:text-amber-600 transition-colors text-xs font-bold flex items-center justify-center gap-1"
            >
              <Plus size={14} />
              Add Item to Drop List
            </button>

            {dropItems.length > 0 && (
              <div className="space-y-2 mt-4 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-3">
                <h5 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">Current Drop List</h5>
                {dropItems.map(item => (
                  <div key={item.id} className="flex items-center justify-between bg-white dark:bg-stone-800 p-2.5 rounded-lg border border-stone-100 dark:border-stone-700">
                    <div className="flex-1">
                      <div className="text-sm font-bold text-stone-800 dark:text-stone-200">
                        {item.quantity}x {item.bagType.replace(new RegExp(`\\s*-\\s*${item.color}`, 'i'), '')}
                      </div>
                      <div className="text-xs text-stone-500">
                        {item.color} {item.accessories && item.accessories !== 'None' ? ` + ${item.accessories}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDropItem(item.id)}
                      className="p-1.5 text-stone-400 hover:text-rose-500 transition-colors"
                      title="Remove from drop list"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Preview Box */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Email Copy Preview
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sendingBroadcast}
                  onClick={sendAutomatedEmails}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 text-white hover:bg-sky-600 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                  title="Sends automated email directly from your backend"
                >
                  {sendSuccess ? <Check size={14} /> : (sendingBroadcast ? <RefreshCw size={14} className="animate-spin" /> : <Mail size={14} />)}
                  <span className="hidden sm:inline">
                    {sendSuccess ? 'Sent Successfully' : (sendingBroadcast ? 'Sending...' : 'Send Broadcast')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={copyBroadcastDraft}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 text-xs font-bold transition-all cursor-pointer"
                >
                  {copiedDraft ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  <span>{copiedDraft ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 font-mono text-xs whitespace-pre-wrap leading-relaxed">
              {generatedBroadcastEmail}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SOCIAL BRANDING & POSTS */}
      {activeTab === 'social_branding' && (
        <div className="space-y-6">
          {/* Social Links Config Form */}
          <div className={`p-6 rounded-3xl border shadow-sm space-y-4 ${
            mode === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
          }`}>
            <h4 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100">
              Brand Handles & Social Links
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  Instagram Handle
                </label>
                <input
                  type="text"
                  value={socialBrandConfig.instagramHandle}
                  onChange={e => updateSocialBrandConfig({ instagramHandle: e.target.value })}
                  placeholder="@hookandchain"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  TikTok Handle
                </label>
                <input
                  type="text"
                  value={socialBrandConfig.tiktokHandle}
                  onChange={e => updateSocialBrandConfig({ tiktokHandle: e.target.value })}
                  placeholder="@hookandchain.crochet"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  Brand Hashtag
                </label>
                <input
                  type="text"
                  value={socialBrandConfig.brandHashtag}
                  onChange={e => updateSocialBrandConfig({ brandHashtag: e.target.value })}
                  placeholder="#HookAndChain"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  Instagram Profile URL
                </label>
                <input
                  type="url"
                  value={socialBrandConfig.instagramUrl}
                  onChange={e => updateSocialBrandConfig({ instagramUrl: e.target.value })}
                  placeholder="https://instagram.com/hookandchain"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                  TikTok Profile URL
                </label>
                <input
                  type="url"
                  value={socialBrandConfig.tiktokUrl}
                  onChange={e => updateSocialBrandConfig({ tiktokUrl: e.target.value })}
                  placeholder="https://tiktok.com/@hookandchain.crochet"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                  Instagram Live Widget Embed Code (Primary)
                </label>
                <textarea
                  value={socialBrandConfig.instagramWidgetCode || ''}
                  onChange={e => updateSocialBrandConfig({ instagramWidgetCode: e.target.value })}
                  placeholder='Paste your <iframe> or <script> widget code here to display a live Instagram feed...'
                  rows={2}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-xs font-mono focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div className="space-y-1.5 md:col-span-2 mt-2">
                <label className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                  Instagram Live Widget Embed Code (Fallback)
                </label>
                <textarea
                  value={socialBrandConfig.fallbackInstagramWidgetCode || ''}
                  onChange={e => updateSocialBrandConfig({ fallbackInstagramWidgetCode: e.target.value })}
                  placeholder='Paste your secondary <iframe> or <script> widget code here...'
                  rows={2}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-xs font-mono focus:ring-2 focus:ring-amber-500"
                />
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs text-stone-600 dark:text-stone-400 font-semibold">Active Widget:</span>
                  <button
                    type="button"
                    onClick={() => updateSocialBrandConfig({ activeWidget: 'primary' })}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors ${socialBrandConfig.activeWidget !== 'fallback' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-stone-100 text-stone-500'}`}
                  >
                    Primary
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSocialBrandConfig({ activeWidget: 'fallback' })}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors ${socialBrandConfig.activeWidget === 'fallback' ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-stone-100 text-stone-500'}`}
                  >
                    Fallback
                  </button>
                </div>
                <p className="text-[10px] text-stone-400">If your primary widget runs out of monthly views, you can activate the fallback widget here.</p>
              </div>
              <div className="space-y-1.5 md:col-span-2 mt-4 pt-4 border-t border-stone-200 dark:border-stone-800">
                <label className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                  Native Instagram Post Links (Option 2)
                </label>
                <p className="text-[10px] text-stone-400 mb-2">Paste one Instagram Post/Reel link per line to embed them directly.</p>
                <textarea
                  value={(socialBrandConfig.customInstagramLinks || []).join('\n')}
                  onChange={e => updateSocialBrandConfig({ customInstagramLinks: e.target.value.split('\n').filter(l => l.trim()) })}
                  placeholder={'https://www.instagram.com/p/C_abc123/\nhttps://www.instagram.com/p/C_xyz789/'}
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-xs font-mono focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Social Posts List */}
          <div className={`p-6 rounded-3xl border shadow-sm space-y-4 ${
            mode === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100">
                  Featured Lookbook Reels & Posts
                </h4>
                <p className="text-xs text-stone-500">
                  These posts appear in the customer inspiration lookbook and link directly to your commission customizer.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAddPostOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 text-white hover:bg-stone-800 text-xs font-bold cursor-pointer shadow-sm"
              >
                <Plus size={14} />
                <span>Add Post / Reel</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {socialPosts.map(post => (
                <div key={post.id} className="p-4 rounded-2xl border border-stone-200 dark:border-stone-700 flex gap-3 relative group">
                  <img
                    src={post.imageUrl}
                    alt={post.caption}
                    className="w-20 h-24 object-cover rounded-xl shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        {post.platform === 'instagram' ? (
                          <span className="text-pink-600 flex items-center gap-1"><Instagram size={12} /> IG</span>
                        ) : (
                          <span className="text-cyan-400 flex items-center gap-1"><Video size={12} /> TikTok</span>
                        )}
                        <span className="text-stone-400">· {post.handle}</span>
                      </div>
                      <p className="text-xs line-clamp-2 text-stone-600 dark:text-stone-300 mt-1">{post.caption}</p>
                      {post.bagName && <div className="text-[11px] text-amber-600 font-medium mt-1">👜 {post.bagName}</div>}
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteSocialPost(post.id)}
                      className="text-stone-400 hover:text-rose-500 self-end p-1 transition-colors cursor-pointer"
                      title="Delete post"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Subscriber Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 max-w-md w-full border border-stone-200 dark:border-stone-800 space-y-4 max-h-[90vh] overflow-y-auto my-auto">
            <h4 className="font-serif font-bold text-lg">Add Subscriber</h4>
            <form onSubmit={handleAddSubscriberSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="e.g. Mia Jenkins"
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  placeholder="mia@example.com"
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Interest Preference</label>
                <select
                  value={newInterest}
                  onChange={e => setNewInterest(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                >
                  <option value="all">✨ All Drops</option>
                  <option value="ready_made_drops">🛍️ Ready-Made Bag Drops</option>
                  <option value="luxury_yarns">🧶 Rare Yarns</option>
                  <option value="commission_slots">🎨 Custom Commission Slots</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold cursor-pointer"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Social Post Modal */}
      {isAddPostOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 max-w-md w-full border border-stone-200 dark:border-stone-800 space-y-4 max-h-[90vh] overflow-y-auto my-auto">
            <h4 className="font-serif font-bold text-lg">Add Lookbook Post / Reel</h4>
            <form onSubmit={handleAddPostSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Platform</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPostPlatform('instagram')}
                    className={`flex-1 py-2 rounded-xl border text-xs font-bold ${postPlatform === 'instagram' ? 'bg-pink-600 text-white' : 'bg-stone-100'}`}
                  >
                    Instagram
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostPlatform('tiktok')}
                    className={`flex-1 py-2 rounded-xl border text-xs font-bold ${postPlatform === 'tiktok' ? 'bg-stone-950 text-cyan-300' : 'bg-stone-100'}`}
                  >
                    TikTok
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Image URL / Reel Poster</label>
                <input
                  type="url"
                  required
                  value={postImageUrl}
                  onChange={e => setPostImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Caption</label>
                <textarea
                  rows={2}
                  required
                  value={postCaption}
                  onChange={e => setPostCaption(e.target.value)}
                  placeholder="Handcrafting the Chelsea Double..."
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Featured Bag Model (Optional)</label>
                <input
                  type="text"
                  value={postBagName}
                  onChange={e => setPostBagName(e.target.value)}
                  placeholder="e.g. Chelsea Double or Sam Clutch"
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-500 mb-1">Post URL (Optional)</label>
                <input
                  type="url"
                  value={postUrl}
                  onChange={e => setPostUrl(e.target.value)}
                  placeholder="https://instagram.com/p/..."
                  className="w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddPostOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold cursor-pointer"
                >
                  Add to Lookbook
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
