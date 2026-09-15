const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

// 1. Remove isUploading state
code = code.replace(
  'const [isUploading, setIsUploading] = useState<Record<string, boolean>>({});',
  ''
);

// 2. Remove handleFileUpload function completely
const handleFileUploadStr = `  const handleFileUpload = async (key: string, file: File) => {
    setIsUploading(prev => ({ ...prev, [key]: true }));
    try {
      const base64 = await compressImageFile(file, 800, 800, 0.7);
      if (key === "__primary__") {
        setEditPrimaryImage(base64);
      } else {
        setEditPhotos(prev => ({ ...prev, [key]: base64 }));
      }
      showToast(\`Image optimized and mapped (\${Math.round(base64.length / 1024)}kb)\`);
    } catch (e) {
      console.error(e);
      showToast("Failed to process image");
    } finally {
      setIsUploading(prev => ({ ...prev, [key]: false }));
    }
  };`;
code = code.replace(handleFileUploadStr, '');

// 3. Remove compressImageFile (and the export) - wait, it's exported, so maybe other files use it?
// Let's check if compressImageFile is used elsewhere.
// 4. Remove primary image upload label block
const primaryUploadLabel = `<label className="px-3 py-1.5 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs inline-flex items-center gap-1.5">
                        <span>📸</span>
                        <span>{editPrimaryImage ? "Change Picture" : "Upload Picture"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileUpload("__primary__", file);
                          }}
                        />
                      </label>
                      <span className="text-[11px] text-stone-400">JPG, PNG, WebP (auto-compressed)</span>`;

// Replace it with just a notice
const primaryUploadReplacement = `<span className="text-[11px] text-stone-500 font-bold">Use direct image URLs (e.g. Cloudinary)</span>`;
code = code.replace(primaryUploadLabel, primaryUploadReplacement);

// 5. Remove variation upload label block
const varUploadLabel = `<label className="px-2.5 py-1 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-800 text-[11px] font-bold cursor-pointer transition-colors shrink-0 inline-flex items-center gap-1 shadow-2xs">
                                  <span>{isUploading[varKey] ? "⏳" : "📁"}</span>
                                  <span>Upload</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    disabled={isUploading[varKey]}
                                    onClick={(e) => {
                                      (e.target as HTMLInputElement).value = "";
                                    }}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) handleFileUpload(varKey, file);
                                    }}
                                  />
                                </label>`;
code = code.replace(varUploadLabel, '');

// 6. Remove isUploading overlays in UI
const overlay1 = `{isUploading["__primary__"] && (
                      <div className="absolute inset-0 bg-stone-900/60 flex items-center justify-center text-white text-xs font-bold">
                        ⏳
                      </div>
                    )}`;
code = code.replace(overlay1, '');

const overlay2 = `{isUploading[varKey] && (
                                <div className="absolute inset-0 bg-stone-900/60 flex items-center justify-center text-white text-[10px] font-bold">
                                  ⏳
                                </div>
                              )}`;
code = code.replace(overlay2, '');


fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched file uploads in RecipeBuilderMatrix");
