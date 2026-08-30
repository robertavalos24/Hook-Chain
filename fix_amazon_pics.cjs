const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

const imageReplacement = `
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
                                  <Link size={14} className="text-stone-400" />
                                )}
                              </div>
                            );
                          } else if (material.link) {
                            return (
                              <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-50 shrink-0 shadow-2xs flex items-center justify-center">
                                <Link size={14} className="text-stone-400" />
                              </div>
                            );
                          }
                          return (
                            <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-50 shrink-0 shadow-2xs flex items-center justify-center">
                              <Package size={14} className="text-stone-300" />
                            </div>
                          );
`;

code = code.replace(/\} else if \(material\.imageUrl\) \{[\s\S]*?return null;\s*\}/, '} else if (material.imageUrl) {\n                            return (\n                              <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden bg-stone-100 shrink-0 shadow-2xs">\n                                <img \n                                  src={material.imageUrl || undefined} \n                                  alt={material.name} \n                                  referrerPolicy="no-referrer"\n                                  onError={handleImageErrorFallback}\n                                  className="w-full h-full object-cover" \n                                />\n                              </div>\n                            );\n                          }' + imageReplacement);

fs.writeFileSync('src/components/Materials.tsx', code);
