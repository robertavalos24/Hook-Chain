const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

// 1. Add a cleanup effect on mount to purge hc_recipe_photos
const cleanupEffect = `  useEffect(() => {
    // ONE-TIME CLEANUP: Purge legacy base64 image cache to free up localStorage quota
    try {
      if (localStorage.getItem("hc_recipe_photos")) {
        localStorage.removeItem("hc_recipe_photos");
        console.log("Cleared bloated hc_recipe_photos from localStorage");
      }
    } catch (e) {
      console.error("Failed to clear localStorage", e);
    }
  }, []);`;

code = code.replace(
  '  const [editTags, setEditTags] = useState<string[]>([]);',
  cleanupEffect + '\n\n  const [editTags, setEditTags] = useState<string[]>([]);'
);


// 2. Replace Primary Image upload with text input
const oldPrimaryUpload = `                      <div className="flex gap-2 mt-2">
                        <label className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors border border-stone-200">
                          {isUploading["__primary__"] ? (
                            <span className="animate-pulse">Compressing...</span>
                          ) : (
                            <>
                              <ImagePlus size={14} />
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
                            </>
                          )}
                        </label>
                        {editPrimaryImage && (
                          <button 
                            type="button"
                            onClick={() => setEditPrimaryImage("")}
                            className="p-2 bg-stone-100 text-stone-500 hover:text-rose-500 hover:bg-rose-50 rounded-lg border border-stone-200 transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>`;

// Wait, let's look for exactly what is there.
