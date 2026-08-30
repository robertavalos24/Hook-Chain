const fs = require('fs');
let content = fs.readFileSync('src/components/BagPhotoManager.tsx', 'utf8');

// Add Link to imports
content = content.replace("Image as ImageIcon, Sparkles, RefreshCw, X, AlertCircle }", "Image as ImageIcon, Sparkles, RefreshCw, X, AlertCircle, Link }");

// Add prompt handler
const replaceUploadHandler = `  const handleSingleSlotUpload = async (id: string, file: File) => {`;
const linkHandler = `  const handlePasteUrl = (id: string) => {
    const url = window.prompt("Paste your Image URL (from Google Drive, Imgur, etc):");
    if (url && url.trim()) {
      saveStoredBagPhoto(id, url.trim());
      setPhotoMap(prev => ({ ...prev, [id]: url.trim() }));
      setUploadStatus('Linked cloud image successfully!');
      setTimeout(() => setUploadStatus(null), 3000);
    }
  };

  const handleSingleSlotUpload = async (id: string, file: File) => {`;

content = content.replace(replaceUploadHandler, linkHandler);

// Add to the hover overly
const overlayReplace = `<label className="px-3 py-1.5 bg-white text-stone-900 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50 shadow-md">
                            Replace
                            <input
                              type="file"`;

const overlayNew = `<button
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handlePasteUrl(def.id); }}
                            className="px-3 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-bold cursor-pointer hover:bg-black shadow-md flex items-center gap-1"
                          >
                            <Link size={12} /> Link
                          </button>
                          <label className="px-3 py-1.5 bg-white text-stone-900 rounded-lg text-xs font-bold cursor-pointer hover:bg-stone-50 shadow-md">
                            Upload
                            <input
                              type="file"`;

content = content.replace(overlayReplace, overlayNew);

// Add to bottom action bar
const bottomReplace = `<label className="text-[11px] text-amber-800 font-semibold hover:underline cursor-pointer">
                        Upload Image
                        <input`;

const bottomNew = `<div className="flex gap-3">
                      <button onClick={() => handlePasteUrl(def.id)} className="text-[11px] text-stone-600 font-semibold hover:text-stone-900 flex items-center gap-1">
                        <Link size={10} /> Paste Link
                      </button>
                      <label className="text-[11px] text-amber-800 font-semibold hover:underline cursor-pointer">
                        Upload
                        <input`;

content = content.replace(bottomReplace, bottomNew);

const bottomClose = `</label>
                    </div>`;
const bottomCloseNew = `</label>
                      </div>
                    </div>`;
content = content.replace(bottomClose, bottomCloseNew);

fs.writeFileSync('src/components/BagPhotoManager.tsx', content);
console.log('Done patch');
