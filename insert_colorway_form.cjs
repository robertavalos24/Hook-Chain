const fs = require('fs');
let content = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const target = `            {/* Notes */}
            <div className="mb-6">`;

const colorwayFormStr = `            {/* Colorway & Photo Mapping */}
            <div className="mb-6 border border-stone-200 rounded-xl overflow-hidden bg-white shadow-xs">
              <button
                type="button"
                onClick={() => setIsColorwaysExpanded(!isColorwaysExpanded)}
                className="w-full flex items-center justify-between p-4 bg-stone-50 hover:bg-stone-100 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg">🎨</span>
                  <div>
                    <h3 className="text-sm font-bold text-stone-900">Colorway Options & Photos</h3>
                    <p className="text-xs text-stone-500 font-normal">Attach specific bag photos to yarn colors (e.g. Red, Beige, Cheetah)</p>
                  </div>
                </div>
                {isColorwaysExpanded ? <ChevronUp size={20} className="text-stone-400" /> : <ChevronDown size={20} className="text-stone-400" />}
              </button>
              
              {isColorwaysExpanded && (
                <div className="p-4 border-t border-stone-200 bg-white">
                  {/* Photo Preset Actions */}
                  <div className="flex flex-wrap gap-2 mb-4 pb-4 border-b border-stone-100">
                    <button type="button" onClick={handleBatchApplyColorwaysToAll} className="px-3 py-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors border border-stone-200 cursor-pointer">
                      Load Standard Yarn Inventory Photos
                    </button>
                    <button type="button" onClick={handleApplyClutchPhotos} className="px-3 py-1.5 text-xs font-semibold bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg transition-colors border border-purple-200 cursor-pointer">
                      Load Authentic Sam Clutch Photos
                    </button>
                    <button type="button" onClick={handleApplyChelseaPhotos} className="px-3 py-1.5 text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-colors border border-blue-200 cursor-pointer">
                      Load Authentic Chelsea Bag Photos
                    </button>
                  </div>
                  
                  {/* Colorway List */}
                  <div className="space-y-3">
                    {Object.entries(colorwayImages).map(([colorName, imgUrl]) => (
                      <div key={colorName} className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 bg-stone-50 rounded-lg border border-stone-200">
                        <div className="w-full sm:w-1/3 flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full border border-stone-300 flex-shrink-0" style={{ backgroundColor: getYarnColorSwatch(colorName).bg }} />
                          <span className="text-sm font-semibold text-stone-800 truncate" title={colorName}>{colorName}</span>
                        </div>
                        <div className="flex-1 flex gap-2">
                          <input
                            type="text"
                            value={imgUrl}
                            onChange={e => setColorwayImages(prev => ({ ...prev, [colorName]: e.target.value }))}
                            placeholder="e.g. data:image/svg+xml... or https://imgur.com/..."
                            className="flex-1 border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-1.5 text-xs border bg-white"
                            disabled={isLocked}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const newColorways = { ...colorwayImages };
                              delete newColorways[colorName];
                              setColorwayImages(newColorways);
                            }}
                            className="p-1.5 text-stone-400 hover:text-red-600 bg-white border border-stone-200 hover:border-red-200 rounded-md transition-colors cursor-pointer"
                            title="Remove colorway"
                            disabled={isLocked}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                    
                    {Object.keys(colorwayImages).length === 0 && (
                      <div className="text-center py-4 text-xs text-stone-500 bg-stone-50 rounded-lg border border-stone-200 border-dashed">
                        No colorway overrides added yet.
                      </div>
                    )}
                  </div>
                  
                  {/* Add Custom Colorway */}
                  <div className="mt-4 pt-4 border-t border-stone-100 flex gap-2">
                    <input
                      type="text"
                      value={customColorwayName}
                      onChange={e => setCustomColorwayName(e.target.value)}
                      placeholder="New color name (e.g. Matcha, Cheetah)"
                      className="flex-1 border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-1.5 text-sm border"
                      onKeyDown={e => e.key === 'Enter' && handleAddCustomColorway()}
                      disabled={isLocked}
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomColorway}
                      className="inline-flex items-center gap-1 px-4 py-1.5 bg-stone-800 hover:bg-black text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      disabled={!customColorwayName.trim() || isLocked}
                    >
                      <Plus size={16} /> Add Color
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Notes */}
            <div className="mb-6">`;

const replacedContent = content.replace(target, colorwayFormStr);
fs.writeFileSync('src/components/Recipes.tsx', replacedContent);
console.log('Inserted colorway form section.');
