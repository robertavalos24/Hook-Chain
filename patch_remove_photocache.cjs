const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

const photoCacheBlock = `      // Save dedicated persistent photo cache entry so photos are never lost
      try {
        let photoCache: Record<string, { imageUrl?: string; variationPhotos?: Record<string, string> }> = {};
        const cacheRaw = localStorage.getItem("hc_recipe_photos");
        if (cacheRaw) {
          const parsedCache = JSON.parse(cacheRaw);
          Object.entries(parsedCache).forEach(([k, v]: [string, any]) => {
            if (v && typeof v === "object") {
              photoCache[k] = {
                imageUrl: typeof v.imageUrl === 'string' ? v.imageUrl : undefined,
                variationPhotos: cleanPhotosRecord(v.variationPhotos)
              };
            }
          });
        }
        const photoEntry = {
          imageUrl: primaryImg,
          variationPhotos: safePhotos
        };
        photoCache[editRecipeId] = photoEntry;
        photoCache[editName.trim()] = photoEntry;
        
        // Aliases
        if (editName.toLowerCase().includes("clutch")) {
          photoCache["The Sam Clutch"] = photoEntry;
          photoCache["Sam Clutch"] = photoEntry;
        } else if (editName.toLowerCase().includes("chelsea")) {
          photoCache["The Chelsea"] = photoEntry;
          photoCache["Chelsea"] = photoEntry;
        }
        localStorage.setItem("hc_recipe_photos", JSON.stringify(photoCache));
      } catch (err) {
        console.warn("Error saving hc_recipe_photos (likely quota exceeded):", err);
      }`;

code = code.replace(photoCacheBlock, '');

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched photoCache out of RecipeBuilderMatrix");
