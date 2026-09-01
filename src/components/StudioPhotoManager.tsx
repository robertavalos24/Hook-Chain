import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Camera, 
  Upload, 
  Check, 
  Trash2, 
  RotateCw, 
  Eye, 
  Sparkles, 
  Layers, 
  CheckCircle2, 
  AlertCircle, 
  CloudUpload, 
  Image as ImageIcon,
  FolderOpen,
  RefreshCw,
  Plus,
  X
} from 'lucide-react';
import { 
  BAG_PHOTO_DEFINITIONS, 
  BagPhotoDefinition, 
  getBagPhotoUrl, 
  saveStoredBagPhoto, 
  removeStoredBagPhoto, 
  saveMultipleBagPhotos, 
  matchUploadedFileToBagId,
  handleImageErrorFallback,
  persistBagPhotosToCloud
} from '../utils/bagPhotoRegistry';
import { compressAndReadImage } from '../utils/imageUtils';

interface QueuedUploadItem {
  id: string;
  file: File;
  previewUrl: string;
  matchedBagId: string | null;
  status: 'pending' | 'success' | 'error';
  errorMessage?: string;
}

interface StudioPhotoManagerProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function StudioPhotoManager({ isOpen, onClose }: StudioPhotoManagerProps = {}) {
  const [selectedCategory, setSelectedCategory] = useState<'Sam Clutch' | 'Chelsea' | 'All'>('Sam Clutch');
  const [selectedColorFilter, setSelectedColorFilter] = useState<string>('All');
  const [photosMap, setPhotosMap] = useState<Record<string, string>>({});
  const [uploadQueue, setUploadQueue] = useState<QueuedUploadItem[]>([]);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  // Reload current photos from registry/storage
  const refreshPhotos = () => {
    const map: Record<string, string> = {};
    BAG_PHOTO_DEFINITIONS.forEach(def => {
      const url = getBagPhotoUrl(def.id);
      if (url) {
        map[def.id] = url;
      }
    });
    setPhotosMap(map);
  };

  useEffect(() => {
    refreshPhotos();
    const handleUpdate = () => refreshPhotos();
    window.addEventListener('hc-bag-photos-updated', handleUpdate);
    return () => window.removeEventListener('hc-bag-photos-updated', handleUpdate);
  }, []);

  // Filter definitions based on active category & color
  const filteredDefinitions = React.useMemo(() => {
    return BAG_PHOTO_DEFINITIONS.filter(def => {
      if (selectedCategory !== 'All' && def.category !== selectedCategory) {
        return false;
      }
      if (selectedColorFilter !== 'All' && def.colorway !== selectedColorFilter) {
        return false;
      }
      return true;
    });
  }, [selectedCategory, selectedColorFilter]);

  // Group definitions by model/colorway group
  const groupedDefinitions = React.useMemo(() => {
    const groups: { [key: string]: BagPhotoDefinition[] } = {};
    filteredDefinitions.forEach(def => {
      const groupKey = `${def.category} — ${def.colorway || 'Standard'} (${def.name.split(' - ')[0]})`;
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(def);
    });
    return groups;
  }, [filteredDefinitions]);

  // Handle batch file selection (e.g. multiple photos 2 through 9)
  const handleBatchFileSelection = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const newQueue: QueuedUploadItem[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;

      try {
        const compressed = await compressAndReadImage(file, 1400, 1400, 0.88);
        const autoMatch = matchUploadedFileToBagId(file.name);

        newQueue.push({
          id: `queue-${Date.now()}-${i}`,
          file,
          previewUrl: compressed,
          matchedBagId: autoMatch,
          status: 'pending'
        });
      } catch (err) {
        console.error('Failed to read file', file.name, err);
      }
    }

    setUploadQueue(prev => [...prev, ...newQueue]);
  };

  // Re-assign a queued photo to another bag slot
  const handleUpdateQueueTarget = (queueId: string, newBagId: string) => {
    setUploadQueue(prev => prev.map(item => 
      item.id === queueId ? { ...item, matchedBagId: newBagId || null } : item
    ));
  };

  // Remove item from queue
  const handleRemoveQueueItem = (queueId: string) => {
    setUploadQueue(prev => prev.filter(item => item.id !== queueId));
  };

  // Process and save all matched items in queue
  const handleSaveAllQueued = async () => {
    if (uploadQueue.length === 0) return;
    setIsProcessingQueue(true);
    setCloudSyncing(true);

    const batchUpdates: Record<string, string> = {};
    let savedCount = 0;

    uploadQueue.forEach(item => {
      if (item.matchedBagId && item.previewUrl) {
        batchUpdates[item.matchedBagId] = item.previewUrl;
        savedCount++;
      }
    });

    if (savedCount > 0) {
      saveMultipleBagPhotos(batchUpdates);
      persistBagPhotosToCloud();
      refreshPhotos();
      setSuccessBanner(`Successfully linked and saved ${savedCount} bag photo angle${savedCount > 1 ? 's' : ''} to the studio registry!`);
      setTimeout(() => setSuccessBanner(null), 6000);
      setUploadQueue([]);
    }

    setIsProcessingQueue(false);
    setCloudSyncing(false);
  };

  // Single slot upload
  const handleSingleSlotUpload = async (bagId: string, file: File) => {
    try {
      const compressed = await compressAndReadImage(file, 1400, 1400, 0.88);
      saveStoredBagPhoto(bagId, compressed);
      persistBagPhotosToCloud();
      refreshPhotos();
      setSuccessBanner(`Photo updated for ${BAG_PHOTO_DEFINITIONS.find(d => d.id === bagId)?.label || bagId}`);
      setTimeout(() => setSuccessBanner(null), 4000);
    } catch (err) {
      console.error('Single upload failed', err);
    }
  };

  const handleSingleSlotRemove = (bagId: string) => {
    removeStoredBagPhoto(bagId);
    persistBagPhotosToCloud();
    refreshPhotos();
  };

  const stats = React.useMemo(() => {
    const total = BAG_PHOTO_DEFINITIONS.length;
    const uploaded = Object.keys(photosMap).length;
    const percentage = Math.round((uploaded / total) * 100);
    return { total, uploaded, percentage };
  }, [photosMap]);

  const content = (
    <div className="flex flex-col w-full max-w-6xl mx-auto space-y-6">
      
      {/* Header & Stats Banner */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200/90 dark:border-stone-800 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 mb-1">
                <span className="p-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900">
                  <Camera size={20} />
                </span>
                <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                  Studio Bag Photo & Multi-Angle Manager
                </h2>
              </div>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="md:hidden p-2 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 cursor-pointer"
                >
                  <X size={20} />
                </button>
              )}
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Upload multiple photos and angles (Front View, Side Profile, Open/Interior) for the base bags so customers can click through and inspect them in high fidelity.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider block">
                Coverage
              </span>
              <span className="text-lg font-bold text-stone-900 dark:text-stone-100">
                {stats.uploaded} / {stats.total} Angles ({stats.percentage}%)
              </span>
            </div>

            <button
              type="button"
              onClick={() => batchFileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-stone-200 text-white dark:text-stone-900 font-semibold text-sm shadow-xs transition-all cursor-pointer"
            >
              <CloudUpload size={16} />
              <span>Batch Upload Photos</span>
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="hidden md:flex p-2.5 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition-colors cursor-pointer"
                title="Close Manager"
              >
                <X size={20} />
              </button>
            )}
            <input
              ref={batchFileInputRef}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => handleBatchFileSelection(e.target.files)}
            />
          </div>
        </div>

        {/* Success Alert Banner */}
        <AnimatePresence>
          {successBanner && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mt-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-center justify-between text-sm"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-medium">{successBanner}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Batch Upload & Mapping Staging Area (When items are in queue) */}
      <AnimatePresence>
        {uploadQueue.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="bg-amber-50/70 dark:bg-stone-900/90 rounded-2xl p-6 border-2 border-amber-300 dark:border-amber-700/60 shadow-md space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-200 flex items-center gap-2">
                  <Sparkles size={18} className="text-amber-600" />
                  Staged Uploads ({uploadQueue.length} Photos Ready for Assignment)
                </h3>
                <p className="text-xs text-amber-800 dark:text-amber-300/80">
                  Review the auto-detected bag and angle assignments below. You can change any slot assignment using the dropdown before saving.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUploadQueue([])}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveAllQueued}
                  disabled={isProcessingQueue}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  <Check size={15} />
                  <span>Save All to Bag Catalog</span>
                </button>
              </div>
            </div>

            {/* Queue Item Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pt-2">
              {uploadQueue.map(item => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-stone-950 rounded-xl p-3 border border-amber-200 dark:border-stone-800 shadow-2xs flex flex-col space-y-2.5"
                >
                  <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveQueueItem(item.id)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] text-stone-500 truncate block font-mono">
                      {item.file.name}
                    </span>

                    {/* Assignment Selector */}
                    <label className="text-[10px] font-bold text-stone-600 dark:text-stone-400 uppercase tracking-wide block">
                      Assign to Bag Slot:
                    </label>
                    <select
                      value={item.matchedBagId || ''}
                      onChange={(e) => handleUpdateQueueTarget(item.id, e.target.value)}
                      className={`w-full text-xs font-medium rounded-lg p-1.5 border focus:ring-1 cursor-pointer ${
                        item.matchedBagId
                          ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30 text-stone-900 dark:text-stone-100'
                          : 'border-amber-300 bg-amber-50/50 text-amber-900'
                      }`}
                    >
                      <option value="">-- Choose Bag Slot --</option>
                      {BAG_PHOTO_DEFINITIONS.map(def => (
                        <option key={def.id} value={def.id}>
                          {def.name} ({def.angle || 'front'})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter Tabs (Category & Colorway) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800/60 p-1 rounded-xl border border-stone-200/80 dark:border-stone-700/80">
          {(['Sam Clutch', 'Chelsea', 'All'] as const).map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-2xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Colorway Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {(['All', 'Dark Green', 'Beige', 'Burgundy', 'Denim Blue', 'Navy Blue'] as const).map(col => (
            <button
              key={col}
              type="button"
              onClick={() => setSelectedColorFilter(col)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer whitespace-nowrap ${
                selectedColorFilter === col
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900 dark:border-stone-100'
                  : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-800 hover:border-stone-300'
              }`}
            >
              {col}
            </button>
          ))}
        </div>
      </div>

      {/* Bag Groups and Angle Cards */}
      <div className="space-y-6">
        {Object.entries(groupedDefinitions).map(([groupTitle, defs]: [string, BagPhotoDefinition[]]) => (
          <div
            key={groupTitle}
            className="bg-white dark:bg-stone-900 rounded-2xl p-5 border border-stone-200/90 dark:border-stone-800 shadow-2xs space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {groupTitle}
                </h3>
                <p className="text-xs text-stone-500">
                  {defs.length} angle{defs.length > 1 ? 's' : ''} available for this silhouette
                </p>
              </div>
            </div>

            {/* Angle Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {defs.map((def: BagPhotoDefinition) => {
                const currentPhoto = photosMap[def.id];
                const inputId = `file-input-${def.id}`;

                return (
                  <div
                    key={def.id}
                    className={`rounded-xl border p-3 flex flex-col justify-between transition-all ${
                      currentPhoto
                        ? 'bg-stone-50/50 dark:bg-stone-950/40 border-stone-200 dark:border-stone-800'
                        : 'bg-stone-100/40 dark:bg-stone-950/20 border-dashed border-stone-300 dark:border-stone-700'
                    }`}
                  >
                    <div>
                      {/* Image Preview / Empty Placeholder */}
                      <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-stone-200/70 dark:bg-stone-900 flex items-center justify-center group mb-2.5">
                        {currentPhoto ? (
                          <>
                            <img
                              src={currentPhoto}
                              alt={def.name}
                              onError={handleImageErrorFallback}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                            {/* Hover Overlay */}
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <label
                                htmlFor={inputId}
                                title="Replace this photo"
                                className="p-2 rounded-full bg-white text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer shadow-md"
                              >
                                <RefreshCw size={14} />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleSingleSlotRemove(def.id)}
                                title="Remove photo"
                                className="p-2 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer shadow-md"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </>
                        ) : (
                          <label
                            htmlFor={inputId}
                            className="flex flex-col items-center justify-center p-4 text-center cursor-pointer w-full h-full hover:bg-stone-200/50 dark:hover:bg-stone-800/40 transition-colors"
                          >
                            <Camera size={26} className="text-stone-400 mb-1" />
                            <span className="text-[11px] font-semibold text-stone-600 dark:text-stone-400">
                              Upload {def.angle ? def.angle.toUpperCase() : 'PHOTO'}
                            </span>
                            <span className="text-[10px] text-stone-400">
                              Click or drop
                            </span>
                          </label>
                        )}

                        {/* Angle Tag Badge */}
                        <div className="absolute top-2 left-2 bg-stone-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
                          {def.angle || 'angle'}
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h4 className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {def.label}
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-2 mt-0.5">
                        {def.desc}
                      </p>
                    </div>

                    {/* Footer / Upload input */}
                    <div className="mt-3 pt-2 border-t border-stone-200/60 dark:border-stone-800/60 flex items-center justify-between">
                      <span className={`text-[10px] font-semibold ${
                        currentPhoto ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-400'
                      }`}>
                        {currentPhoto ? '✓ Studio Photo Active' : 'No photo uploaded'}
                      </span>

                      <label
                        htmlFor={inputId}
                        className="text-xs font-semibold text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Upload size={12} />
                        <span>{currentPhoto ? 'Change' : 'Upload'}</span>
                      </label>
                      <input
                        id={inputId}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleSingleSlotUpload(def.id, f);
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

    </div>
  );

  if (isOpen !== undefined) {
    if (!isOpen) return null;
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 md:p-8 animate-in fade-in duration-200">
        <div className="relative w-full max-w-6xl max-h-[92vh] overflow-y-auto bg-stone-50 dark:bg-stone-950 rounded-3xl p-4 sm:p-6 shadow-2xl border border-stone-200 dark:border-stone-800">
          {content}
        </div>
      </div>
    );
  }

  return content;
}
