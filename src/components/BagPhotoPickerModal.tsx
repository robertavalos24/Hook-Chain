import React, { useState, useMemo, useRef } from 'react';
import { 
  X, 
  Search, 
  Camera, 
  Upload, 
  Check, 
  Sparkles, 
  Filter, 
  Eye, 
  Image as ImageIcon,
  CheckCircle2,
  Trash2,
  Tag,
  Layers,
  ArrowRight
} from 'lucide-react';
import { 
  BAG_PHOTO_DEFINITIONS, 
  BagPhotoDefinition, 
  getBagPhotoUrl, 
  loadStoredBagPhotos, 
  loadStoredReadyMadePhotos,
  saveReadyMadeBagPhoto,
  removeReadyMadeBagPhotoByKey,
  removeReadyMadeBagPhoto,
  cleanImageUrl, 
  handleImageErrorFallback,
  isUserUploadedPhoto
} from '../utils/bagPhotoRegistry';
import { compressAndReadImage } from '../utils/imageUtils';
import { Material, Recipe } from '../types';
import { useAppContext } from '../store';

export interface SelectablePhotoItem {
  id: string;
  key: string;
  title: string;
  label: string;
  category: 'Sam Clutch' | 'Chelsea' | 'Custom Uploads' | 'Other';
  colorway?: string;
  angle?: 'front' | 'side' | 'open' | 'interior' | 'back' | 'detail' | string;
  url: string;
  source: 'studio-catalog' | 'ready-made-upload' | 'recipe' | 'custom';
  desc?: string;
  isRecommended?: boolean;
}

interface BagPhotoPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPhoto: (url: string, photoInfo?: SelectablePhotoItem) => void;
  currentPhotoUrl?: string;
  targetBagName?: string;
  targetColorway?: string;
  targetCategory?: string;
  materials?: Material[];
  recipes?: Recipe[];
}

export function BagPhotoPickerModal({
  isOpen,
  onClose,
  onSelectPhoto,
  currentPhotoUrl = '',
  targetBagName = '',
  targetColorway = '',
  targetCategory = '',
  materials = [],
  recipes = []
}: BagPhotoPickerModalProps) {
  const { updateMaterial, updateRecipe } = useAppContext();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedColor, setSelectedColor] = useState<string>('All');
  const [selectedAngle, setSelectedAngle] = useState<string>('All');
  const [selectedUrl, setSelectedUrl] = useState<string>(currentPhotoUrl);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedPhotos, setUploadedPhotos] = useState<{ id: string; url: string; name: string }[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync current photo when opening modal
  React.useEffect(() => {
    if (isOpen) {
      setSelectedUrl(currentPhotoUrl || '');
    }
  }, [isOpen, currentPhotoUrl]);

  // Aggregate all available photos from Studio Registry, Ready-Made Storage, Materials, and Recipes
  const allAvailablePhotos = useMemo(() => {
    const list: SelectablePhotoItem[] = [];
    const seenUrls = new Set<string>();

    const storedBagPhotos = loadStoredBagPhotos();
    const storedReadyMade = loadStoredReadyMadePhotos();

    // 1. Official Studio Catalog definitions
    BAG_PHOTO_DEFINITIONS.forEach(def => {
      const liveUrl = getBagPhotoUrl(def.id) || storedBagPhotos[def.id] || '';
      if (liveUrl && isUserUploadedPhoto(liveUrl)) {
        const clean = cleanImageUrl(liveUrl);
        if (clean && !seenUrls.has(clean)) {
          seenUrls.add(clean);
          list.push({
            id: def.id,
            key: def.id,
            title: def.name,
            label: def.label,
            category: def.category,
            colorway: def.colorway,
            angle: def.angle,
            url: clean,
            source: 'studio-catalog',
            desc: def.desc
          });
        }
      }
    });

    // 2. Custom Ready-Made Bag Uploads
    Object.entries(storedReadyMade).forEach(([key, val]) => {
      if (val && typeof val === 'string' && isUserUploadedPhoto(val)) {
        const clean = cleanImageUrl(val);
        if (clean && !seenUrls.has(clean)) {
          seenUrls.add(clean);
          let label = key.replace(/^(id_|name_|gallery_)/, '').replace(/_/g, ' ');
          // Capitalize words
          label = label.replace(/\b\w/g, l => l.toUpperCase());
          
          let cat: 'Sam Clutch' | 'Chelsea' | 'Custom Uploads' = 'Custom Uploads';
          if (label.toLowerCase().includes('clutch') || label.toLowerCase().includes('sam')) cat = 'Sam Clutch';
          if (label.toLowerCase().includes('chelsea')) cat = 'Chelsea';

          let color: string | undefined = undefined;
          ['Dark Green', 'Burgundy', 'Denim Blue', 'Navy Blue', 'Beige', 'Black', 'White', 'Pink', 'Lavender', 'Red', 'Emerald'].forEach(c => {
            if (label.toLowerCase().includes(c.toLowerCase())) color = c;
          });

          list.push({
            id: `rm-${key}`,
            key: key,
            title: label.length > 3 ? label : 'Ready-Made Upload',
            label: label.length > 3 ? label : 'Custom Bag Photo',
            category: cat,
            colorway: color,
            angle: label.toLowerCase().includes('side') ? 'side' : label.toLowerCase().includes('open') ? 'open' : 'front',
            url: clean,
            source: 'ready-made-upload',
            desc: 'Custom uploaded ready-made bag photo'
          });
        }
      }
    });

    // 3. Materials with custom imageUrl
    materials.forEach(mat => {
      if (mat.imageUrl && typeof mat.imageUrl === 'string' && isUserUploadedPhoto(mat.imageUrl)) {
        const clean = cleanImageUrl(mat.imageUrl);
        if (clean && !seenUrls.has(clean)) {
          seenUrls.add(clean);
          const isClutch = (mat.name || '').toLowerCase().includes('clutch') || (mat.name || '').toLowerCase().includes('sam');
          const isChelsea = (mat.name || '').toLowerCase().includes('chelsea');
          
          list.push({
            id: `mat-${mat.id}`,
            key: mat.id,
            title: mat.name,
            label: mat.name,
            category: isClutch ? 'Sam Clutch' : isChelsea ? 'Chelsea' : 'Custom Uploads',
            colorway: mat.yarnType || undefined,
            angle: 'front',
            url: clean,
            source: 'custom',
            desc: `From inventory item "${mat.name}"`
          });
        }
      }
    });

    // 4. Recipes with custom imageUrl
    recipes.forEach(rec => {
      if (rec.imageUrl && typeof rec.imageUrl === 'string' && isUserUploadedPhoto(rec.imageUrl)) {
        const clean = cleanImageUrl(rec.imageUrl);
        if (clean && !seenUrls.has(clean)) {
          seenUrls.add(clean);
          const isClutch = (rec.name || '').toLowerCase().includes('clutch') || (rec.name || '').toLowerCase().includes('sam');
          const isChelsea = (rec.name || '').toLowerCase().includes('chelsea');

          list.push({
            id: `rec-${rec.id}`,
            key: rec.id,
            title: `${rec.name} (Recipe Cover)`,
            label: rec.name,
            category: isClutch ? 'Sam Clutch' : isChelsea ? 'Chelsea' : 'Custom Uploads',
            angle: 'front',
            url: clean,
            source: 'recipe',
            desc: `Recipe blueprint photo for "${rec.name}"`
          });
        }
      }
    });

    // 5. In-session uploaded photos
    uploadedPhotos.forEach(up => {
      if (up.url && !seenUrls.has(up.url)) {
        seenUrls.add(up.url);
        list.unshift({
          id: up.id,
          key: up.id,
          title: up.name || 'Newly Uploaded Photo',
          label: up.name || 'Camera Upload',
          category: 'Custom Uploads',
          angle: 'front',
          url: up.url,
          source: 'custom',
          desc: 'Newly uploaded in this session'
        });
      }
    });

    // Score & tag recommendations based on targetBagName and targetColorway
    const cleanTargetColor = (targetColorway || '').toLowerCase().trim();
    const cleanTargetName = (targetBagName || '').toLowerCase().trim();

    list.forEach(item => {
      const itemTitle = item.title.toLowerCase();
      const itemColor = (item.colorway || '').toLowerCase();
      
      let isRec = false;
      if (cleanTargetColor && (itemColor.includes(cleanTargetColor) || itemTitle.includes(cleanTargetColor))) {
        if (cleanTargetName.includes('clutch') && item.category === 'Sam Clutch') isRec = true;
        else if (cleanTargetName.includes('chelsea') && item.category === 'Chelsea') isRec = true;
        else isRec = true;
      } else if (cleanTargetName && (itemTitle.includes(cleanTargetName) || cleanTargetName.includes(item.label.toLowerCase()))) {
        isRec = true;
      }

      item.isRecommended = isRec;
    });

    // Sort: Recommended first, then by title
    return list.sort((a, b) => {
      if (a.isRecommended && !b.isRecommended) return -1;
      if (!a.isRecommended && b.isRecommended) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [materials, recipes, uploadedPhotos, targetBagName, targetColorway, refreshTrigger]);

  // Unique Colorways present in available photos
  const availableColors = useMemo(() => {
    const colors = new Set<string>();
    allAvailablePhotos.forEach(p => {
      if (p.colorway) colors.add(p.colorway);
    });
    return Array.from(colors).sort();
  }, [allAvailablePhotos]);

  // Filtered photos based on search query, category, color, and angle
  const filteredPhotos = useMemo(() => {
    return allAvailablePhotos.filter(photo => {
      // Category filter
      if (selectedCategory !== 'All') {
        if (selectedCategory === 'Custom Uploads') {
          if (photo.source !== 'ready-made-upload' && photo.source !== 'custom') return false;
        } else if (photo.category !== selectedCategory) {
          return false;
        }
      }

      // Color filter
      if (selectedColor !== 'All') {
        if (!photo.colorway || !photo.colorway.toLowerCase().includes(selectedColor.toLowerCase())) {
          if (!photo.title.toLowerCase().includes(selectedColor.toLowerCase())) {
            return false;
          }
        }
      }

      // Angle filter
      if (selectedAngle !== 'All') {
        if (photo.angle !== selectedAngle) {
          return false;
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = photo.title.toLowerCase().includes(q);
        const matchesLabel = photo.label.toLowerCase().includes(q);
        const matchesColor = (photo.colorway || '').toLowerCase().includes(q);
        const matchesDesc = (photo.desc || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesLabel && !matchesColor && !matchesDesc) {
          return false;
        }
      }

      return true;
    });
  }, [allAvailablePhotos, selectedCategory, selectedColor, selectedAngle, searchQuery]);

  // Handle uploading a new photo right inside this modal
  const handleUploadNewPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const compressed = await compressAndReadImage(file, 1200, 1200, 0.88);
      const newId = `upload-${Date.now()}`;
      const newPhoto = {
        id: newId,
        url: compressed,
        name: file.name.replace(/\.[^/.]+$/, "")
      };
      
      setUploadedPhotos(prev => [newPhoto, ...prev]);
      setSelectedUrl(compressed);
    } catch (err) {
      console.error('Failed to compress/upload image', err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeletePhoto = (e: React.MouseEvent, photo: SelectablePhotoItem) => {
    e.stopPropagation();
    if (photo.source === 'custom') {
      if (photo.id.startsWith('mat-')) {
        const materialId = photo.key;
        const mat = materials.find(m => m.id === materialId);
        if (mat) {
          const cleanPhotoUrl = cleanImageUrl(photo.url);
          const isMainImage = cleanImageUrl(mat.imageUrl) === cleanPhotoUrl;
          
          let updatedGallery = mat.galleryImages || [];
          if (updatedGallery.length > 0) {
            updatedGallery = updatedGallery.filter(url => cleanImageUrl(url) !== cleanPhotoUrl);
          }
          
          updateMaterial(materialId, {
            imageUrl: isMainImage ? '' : mat.imageUrl,
            galleryImages: updatedGallery
          });
          
          removeReadyMadeBagPhoto(materialId, mat.name);
        }
      } else {
        setUploadedPhotos(prev => prev.filter(p => p.url !== photo.url));
      }
      if (selectedUrl === photo.url) setSelectedUrl('');
      setRefreshTrigger(prev => prev + 1);
    } else if (photo.source === 'recipe') {
      const recipeId = photo.key;
      const rec = recipes.find(r => r.id === recipeId);
      if (rec) {
        updateRecipe(recipeId, {
          imageUrl: ''
        });
      }
      if (selectedUrl === photo.url) setSelectedUrl('');
      setRefreshTrigger(prev => prev + 1);
    } else if (photo.source === 'ready-made-upload') {
      removeReadyMadeBagPhotoByKey(photo.key);
      if (selectedUrl === photo.url) setSelectedUrl('');
      setRefreshTrigger(prev => prev + 1);
    }
  };

  const handleConfirmSelection = () => {
    if (!selectedUrl) {
      onSelectPhoto('');
      onClose();
      return;
    }

    const matchedItem = allAvailablePhotos.find(p => p.url === selectedUrl);
    onSelectPhoto(selectedUrl, matchedItem);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-5 bg-stone-950/70 backdrop-blur-md overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-stone-200 w-full max-w-4xl my-auto relative overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-5 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shadow-xs border border-amber-200">
              <Camera size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-serif font-bold text-stone-900">
                  Select &amp; Match Bag Photo
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-200/80 text-stone-700">
                  {allAvailablePhotos.length} Available
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium">
                {targetBagName ? (
                  <span>
                    Matching photo for: <strong className="text-stone-800">{targetBagName}</strong>
                    {targetColorway && (
                      <span className="ml-1.5 inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                        {targetColorway}
                      </span>
                    )}
                  </span>
                ) : (
                  'Choose a photo from the studio library, colorway angles, or uploaded camera shots.'
                )}
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="p-4 border-b border-stone-100 bg-white space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search photos by color (e.g. Dark Green, Burgundy), angle, or model..."
                className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-9 pr-8 py-2 text-xs font-medium text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-stone-400 hover:text-stone-700 rounded-full cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Quick Upload Button */}
            <div className="flex items-center gap-2 shrink-0">
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleUploadNewPhoto} 
                accept="image/*" 
                className="hidden" 
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                {isUploading ? (
                  <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <Upload size={14} />
                )}
                <span>Upload New Photo</span>
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Category Filter */}
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
              {['All', 'Sam Clutch', 'Chelsea', 'Custom Uploads'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer text-[11px] ${
                    selectedCategory === cat
                      ? 'bg-white text-stone-900 shadow-2xs font-bold'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Angle Filter */}
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
              {[
                { id: 'All', label: 'All Angles' },
                { id: 'front', label: 'Front' },
                { id: 'side', label: 'Side Profile' },
                { id: 'open', label: 'Interior / Open' }
              ].map(angle => (
                <button
                  key={angle.id}
                  type="button"
                  onClick={() => setSelectedAngle(angle.id)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer text-[11px] ${
                    selectedAngle === angle.id
                      ? 'bg-white text-stone-900 shadow-2xs font-bold'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {angle.label}
                </button>
              ))}
            </div>

            {/* Color Filter */}
            {availableColors.length > 0 && (
              <select
                value={selectedColor}
                onChange={e => setSelectedColor(e.target.value)}
                className="bg-stone-100 border-none rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 focus:ring-1 focus:ring-amber-500 outline-none cursor-pointer"
              >
                <option value="All">All Colors ({availableColors.length})</option>
                {availableColors.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}

            {/* Reset Filters */}
            {(selectedCategory !== 'All' || selectedColor !== 'All' || selectedAngle !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSelectedColor('All');
                  setSelectedAngle('All');
                  setSearchQuery('');
                }}
                className="text-[11px] font-bold text-amber-700 hover:text-amber-900 underline ml-auto cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Main Photo Grid */}
        <div className="p-5 overflow-y-auto flex-1 bg-stone-50/50">
          {filteredPhotos.length === 0 ? (
            <div className="py-16 text-center max-w-sm mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto mb-3">
                <ImageIcon size={24} />
              </div>
              <h3 className="text-sm font-bold text-stone-800 mb-1">No matching photos found</h3>
              <p className="text-xs text-stone-500 mb-4">
                Try clearing your search terms or upload a new photo directly from your device.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Upload size={14} />
                <span>Upload a Photo</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredPhotos.map(photo => {
                const isSelected = selectedUrl === photo.url;
                
                return (
                  <div
                    key={photo.id}
                    onClick={() => setSelectedUrl(photo.url)}
                    className={`group relative bg-white rounded-2xl border-2 overflow-hidden transition-all duration-200 cursor-pointer flex flex-col ${
                      isSelected 
                        ? 'border-amber-600 ring-2 ring-amber-500/30 shadow-md scale-[1.02]' 
                        : 'border-stone-200/90 hover:border-stone-400 shadow-2xs hover:shadow-sm'
                    }`}
                  >
                    {/* Thumbnail Container */}
                    <div className="relative aspect-square w-full bg-stone-100 overflow-hidden flex items-center justify-center">
                      <img
                        src={photo.url}
                        alt={photo.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        referrerPolicy="no-referrer"
                        onError={handleImageErrorFallback}
                      />

                      {/* Selected Overlay Checkmark */}
                      {isSelected && (
                        <div className="absolute inset-0 bg-amber-950/25 backdrop-blur-[1px] flex items-center justify-center z-20 pointer-events-none">
                          <div className="w-9 h-9 rounded-full bg-amber-600 text-white flex items-center justify-center shadow-lg transform scale-110">
                            <Check size={20} className="stroke-[3]" />
                          </div>
                        </div>
                      )}

                      {/* Delete Button (Top Right) */}
                      {(photo.source === 'custom' || photo.source === 'ready-made-upload' || photo.source === 'recipe') && (
                        <button
                          type="button"
                          onClick={(e) => handleDeletePhoto(e, photo)}
                          title="Delete photo"
                          className="absolute top-2 right-2 z-30 p-1.5 rounded-full bg-stone-900/60 hover:bg-red-600 text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-sm"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}

                      {/* Angle Badge (Top Left) */}
                      {photo.angle && (
                        <div className="absolute top-2 left-2 z-10">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shadow-2xs backdrop-blur-md ${
                            photo.angle === 'front' 
                              ? 'bg-stone-900/80 text-white' 
                              : photo.angle === 'side'
                              ? 'bg-blue-900/80 text-blue-100'
                              : 'bg-emerald-900/80 text-emerald-100'
                          }`}>
                            {photo.angle === 'front' ? 'Front' : photo.angle === 'side' ? 'Side' : 'Interior'}
                          </span>
                        </div>
                      )}

                      {/* Recommendation Badge (Top Right) */}
                      {photo.isRecommended && (
                        <div className="absolute top-2 right-2 z-10">
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-amber-400 text-stone-950 shadow-2xs border border-amber-300 animate-pulse">
                            <Sparkles size={10} className="fill-stone-950" />
                            <span>Match</span>
                          </span>
                        </div>
                      )}

                      {/* Colorway Pill (Bottom Left) */}
                      {photo.colorway && (
                        <div className="absolute bottom-2 left-2 z-10 bg-stone-950/75 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-md border border-white/20 shadow-xs max-w-[90%] truncate">
                          {photo.colorway}
                        </div>
                      )}
                    </div>

                    {/* Metadata Footer */}
                    <div className="p-2.5 bg-white flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-stone-900 leading-snug line-clamp-2" title={photo.title}>
                          {photo.title}
                        </h4>
                        {photo.desc && (
                          <p className="text-[10px] text-stone-400 line-clamp-1 mt-0.5">
                            {photo.desc}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 mt-2 border-t border-stone-100 flex items-center justify-between">
                        <span className="text-[10px] text-stone-400 font-medium">
                          {photo.category}
                        </span>
                        
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUrl(photo.url);
                          }}
                          className={`text-[10px] font-bold px-2 py-1 rounded-md transition-colors cursor-pointer ${
                            isSelected 
                              ? 'bg-amber-600 text-white' 
                              : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                          }`}
                        >
                          {isSelected ? '✓ Selected' : 'Choose'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer with Active Selection Summary */}
        <div className="p-4 border-t border-stone-200 bg-white shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Current Selection Status */}
          <div className="flex items-center gap-3 min-w-0">
            {selectedUrl ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0">
                  <img
                    src={selectedUrl}
                    alt="Selected"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-stone-900 block truncate">
                    {allAvailablePhotos.find(p => p.url === selectedUrl)?.title || 'Custom Selected Photo'}
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 size={11} /> Ready to match
                  </span>
                </div>
              </div>
            ) : (
              <span className="text-xs text-stone-400 italic">
                No photo selected (will use automatic colorway fallback)
              </span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 justify-end">
            {selectedUrl && (
              <button
                type="button"
                onClick={() => setSelectedUrl('')}
                className="px-3 py-2 text-xs font-bold text-stone-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
              >
                Clear Selection
              </button>
            )}
            
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleConfirmSelection}
              className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Check size={14} className="stroke-[2.5]" />
              <span>Confirm &amp; Match Photo</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
