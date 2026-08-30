const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// I will find the block:
//                        {(() => {
// ...
//                        })()}

code = code.replace(/\{\(\(\) => \{[\s\S]*?\}\)\(\)\}/, `{(={() => {
                          const isReadyMade = material.category === 'Ready-Made Bags' || material.unit === 'bags';
                          if (isReadyMade) {
                            const resolved = resolveReadyMadeBagPhoto(material, recipes, materials);
                            if (resolved.imageUrl) {
                              return (
                                <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-100 shrink-0 shadow-2xs">
                                  <img 
                                    src={resolved.imageUrl || undefined} 
                                    alt={material.name} 
                                    referrerPolicy="no-referrer"
                                    onError={handleImageErrorFallback}
                                    className={\`w-full h-full object-contain p-0.5 \${resolved.filterClass || ''}\`} 
                                  />
                                </div>
                              );
                            }
                          } else if (material.imageUrl) {
                            return (
                              <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-100 shrink-0 shadow-2xs">
                                <img 
                                  src={material.imageUrl || undefined} 
                                  alt={material.name} 
                                  referrerPolicy="no-referrer"
                                  onError={handleImageErrorFallback}
                                  className="w-full h-full object-cover" 
                                />
                              </div>
                            );
                          } else if (material.link && (material.link.includes('amazon') || material.link.includes('amzn'))) {
                            const asinMatch = material.link.match(/(?:dp|o|ASIN|a|product)\\/([a-zA-Z0-9]{10})/i) || material.link.match(/([a-zA-Z0-9]{10})(?:[/?]|$)/);
                            const asin = asinMatch ? asinMatch[1] : null;
                            const amzImg = asin ? \`https://images-na.ssl-images-amazon.com/images/P/\${asin}.01.LZZZZZZZ.jpg\` : null;
                            
                            return (
                              <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-white shrink-0 shadow-2xs flex items-center justify-center">
                                {amzImg ? (
                                  <img 
                                    src={amzImg} 
                                    alt="Amazon Preview" 
                                    className="w-full h-full object-cover" 
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      e.currentTarget.parentElement.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-stone-400"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>';
                                    }}
                                  />
                                ) : (
                                  <LinkIcon size={14} className="text-stone-400" />
                                )}
                              </div>
                            );
                          } else if (material.link) {
                            return (
                              <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-50 shrink-0 shadow-2xs flex items-center justify-center">
                                <LinkIcon size={14} className="text-stone-400" />
                              </div>
                            );
                          }
                          return (
                            <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-50 shrink-0 shadow-2xs flex items-center justify-center">
                              <Package size={14} className="text-stone-300" />
                            </div>
                          );
                        })()}`.replace('{(={()', '{(()'));

fs.writeFileSync('src/components/Materials.tsx', code);
