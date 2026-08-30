import fs from 'fs';
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

// 1. Remove standard colorway forcing on edit
const oldInitialColorways = `    // Ensure all 9 standard colorways are pre-loaded alongside any custom ones
    const initialColorways = recipe.colorwayImages && Object.keys(recipe.colorwayImages).length > 0
      ? { ...getStandardBagColorwayMap(), ...recipe.colorwayImages }
      : getStandardBagColorwayMap();
    setColorwayImages(initialColorways);`;

const newInitialColorways = `    // Do not force load standard colorways anymore, only load what is saved
    const initialColorways = recipe.colorwayImages ? { ...recipe.colorwayImages } : {};
    setColorwayImages(initialColorways);`;

code = code.replace(oldInitialColorways, newInitialColorways);


// 2. Change availableColorwaysList to ONLY show what is in colorwayImages
const oldAvailableList = `  const availableColorwaysList = useMemo(() => {
    const list: { key: string; name: string; swatch: { bg: string; border?: string }; isCustom?: boolean }[] = [];
    const seen = new Set<string>();

    // 1. All in-studio yarns
    yarnMaterials.forEach(yarn => {
      seen.add(yarn.name.toLowerCase().trim());
      seen.add(yarn.id);
      list.push({
        key: yarn.name,
        name: yarn.name,
        swatch: getYarnColorSwatch(yarn.name),
        isCustom: false
      });
    });

    // 2. Extra keys already saved in colorwayImages
    Object.keys(colorwayImages).forEach(key => {
      if (!seen.has(key.toLowerCase().trim()) && !seen.has(key)) {
        list.push({
          key,
          name: key,
          swatch: getYarnColorSwatch(key),
          isCustom: true
        });
        seen.add(key.toLowerCase().trim());
      }
    });

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [yarnMaterials, colorwayImages]);`;

const newAvailableList = `  const availableColorwaysList = useMemo(() => {
    const list: { key: string; name: string; swatch: { bg: string; border?: string }; isCustom?: boolean }[] = [];
    
    Object.keys(colorwayImages).forEach(key => {
        list.push({
          key,
          name: key,
          swatch: getYarnColorSwatch(key),
          isCustom: true
        });
    });

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [yarnMaterials, colorwayImages]);`;

code = code.replace(oldAvailableList, newAvailableList);

// 3. Add isColorwaysExpanded state to Recipes.tsx component
const searchState = `  const [previewZoomImage, setPreviewZoomImage] = useState<{ url: string; title: string } | null>(null);`;
const replaceState = searchState + `\n  const [isColorwaysExpanded, setIsColorwaysExpanded] = useState(false);`;
code = code.replace(searchState, replaceState);

// 4. Wrap colorways UI in conditional rendering
const oldColorwaysUIHeader = `                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h4 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
                      <Camera size={16} className="text-purple-600" />
                      Colorway Photos
                    </h4>
                    <p className="text-[11px] text-stone-500 mt-1 max-w-sm">
                      Add a default cover photo for this bag, and upload specific photos for each colorway. The customer order page will automatically render the exact photo for the bag and color they select!
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-2">`;
                  
const newColorwaysUIHeader = `                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 cursor-pointer" onClick={() => setIsColorwaysExpanded(!isColorwaysExpanded)}>
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-stone-800 flex items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5"><Camera size={16} className="text-purple-600" /> Colorway Photos ({availableColorwaysList.length})</span>
                      <span className="text-xs text-purple-700 bg-purple-100 px-2 py-1 rounded-md">{isColorwaysExpanded ? 'Collapse' : 'Expand'}</span>
                    </h4>
                    {!isColorwaysExpanded && (
                      <p className="text-[11px] text-stone-500 mt-1 max-w-sm">
                        Click to manage specific colorway photos for this recipe.
                      </p>
                    )}
                  </div>
                </div>
                
                {isColorwaysExpanded && (
                <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <p className="text-[11px] text-stone-500 max-w-sm">
                    Upload specific photos for each colorway. The customer order page will automatically render the exact photo for the bag and color they select!
                  </p>
                  <div className="flex items-center gap-2">`;

code = code.replace(oldColorwaysUIHeader, newColorwaysUIHeader);

const oldColorwaysUIFooter = `                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-stone-200 my-4" />`;
                
const newColorwaysUIFooter = `                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                </>
                )}

                <div className="border-t border-stone-200 my-4" />`;
                
code = code.replace(oldColorwaysUIFooter, newColorwaysUIFooter);

fs.writeFileSync('src/components/Recipes.tsx', code);
