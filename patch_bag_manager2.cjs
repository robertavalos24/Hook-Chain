const fs = require('fs');
let content = fs.readFileSync('src/components/BagPhotoManager.tsx', 'utf8');

// Add Trash2 to imports
content = content.replace("AlertCircle, Link }", "AlertCircle, Link, Trash2 }");

// Add state variables
const stateTarget = `  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);`;
const stateNew = `  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [linkingSlotId, setLinkingSlotId] = useState<string | null>(null);
  const [linkingUrl, setLinkingUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);`;
content = content.replace(stateTarget, stateNew);

// Replace handlePasteUrl and add handleDeletePhoto
const funcTarget = `  const handlePasteUrl = (id: string) => {
    const url = window.prompt("Paste your Image URL (from Google Drive, Imgur, etc):");
    if (url && url.trim()) {
      saveStoredBagPhoto(id, url.trim());
      setPhotoMap(prev => ({ ...prev, [id]: url.trim() }));
      setUploadStatus('Linked cloud image successfully!');
      setTimeout(() => setUploadStatus(null), 3000);
    }
  };`;

const funcNew = `  const handleStartLink = (id: string, e?: React.MouseEvent) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    setLinkingSlotId(id);
    setLinkingUrl('');
  };

  const handleSaveLink = (id: string) => {
    if (linkingUrl && linkingUrl.trim()) {
      saveStoredBagPhoto(id, linkingUrl.trim());
      setPhotoMap(prev => ({ ...prev, [id]: linkingUrl.trim() }));
      setUploadStatus('Linked cloud image successfully!');
      setTimeout(() => setUploadStatus(null), 3000);
    }
    setLinkingSlotId(null);
  };

  const handleDeletePhoto = (id: string) => {
    const updated = { ...photoMap };
    delete updated[id];
    setPhotoMap(updated);
    localStorage.setItem('hc_custom_real_bag_photos', JSON.stringify(updated));
    setUploadStatus('Photo deleted.');
    setTimeout(() => setUploadStatus(null), 3000);
  };`;
content = content.replace(funcTarget, funcNew);

// Fix the overlay link button
const overlayTarget = `onClick={(e) => { e.preventDefault(); e.stopPropagation(); handlePasteUrl(def.id); }}`;
const overlayNew = `onClick={(e) => handleStartLink(def.id, e)}`;
content = content.replace(overlayTarget, overlayNew);

// Fix the bottom area
const bottomTarget = `<div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between">
                      <span className="text-[10px] text-stone-400 font-mono truncate max-w-[150px]">
                        {def.filename}
                      </span>
                      <div className="flex gap-3">
                      <button onClick={() => handlePasteUrl(def.id)} className="text-[11px] text-stone-600 font-semibold hover:text-stone-900 flex items-center gap-1">
                        <Link size={10} /> Paste Link
                      </button>
                      <label className="text-[11px] text-amber-800 font-semibold hover:underline cursor-pointer">
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleSingleSlotUpload(def.id, e.target.files[0]);
                            }
                          }}
                        />
                      </label>
                      </div>
                    </div>`;

const bottomNew = `<div className="mt-3 pt-2.5 border-t border-stone-100 min-h-[36px]">
                      {linkingSlotId === def.id ? (
                        <div className="flex items-center gap-2 w-full">
                          <input 
                            type="text" 
                            placeholder="Paste link here..."
                            className="flex-1 text-[11px] px-2 py-1 border border-stone-200 rounded outline-none focus:border-amber-400"
                            value={linkingUrl}
                            onChange={e => setLinkingUrl(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => { if (e.key === 'Enter') handleSaveLink(def.id); if (e.key === 'Escape') setLinkingSlotId(null); }}
                          />
                          <button onClick={() => handleSaveLink(def.id)} className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded">Save</button>
                          <button onClick={() => setLinkingSlotId(null)} className="text-[11px] font-bold text-stone-500 bg-stone-100 px-2 py-1 rounded">Cancel</button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between w-full h-full">
                          <span className="text-[10px] text-stone-400 font-mono truncate max-w-[150px]">
                            {def.filename}
                          </span>
                          <div className="flex gap-3 items-center">
                            {hasCustom && (
                              <button onClick={() => handleDeletePhoto(def.id)} className="text-red-500 hover:text-red-700 cursor-pointer" title="Delete custom photo">
                                <Trash2 size={12} />
                              </button>
                            )}
                            <button onClick={() => handleStartLink(def.id)} className="text-[11px] text-stone-600 font-semibold hover:text-stone-900 flex items-center gap-1 cursor-pointer">
                              <Link size={10} /> Link
                            </button>
                            <label className="text-[11px] text-amber-800 font-semibold hover:underline cursor-pointer">
                              Upload
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  if (e.target.files?.[0]) {
                                    handleSingleSlotUpload(def.id, e.target.files[0]);
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>`;

content = content.replace(bottomTarget, bottomNew);

fs.writeFileSync('src/components/BagPhotoManager.tsx', content);
console.log('patched bag manager 2');
