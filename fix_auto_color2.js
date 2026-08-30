import fs from 'fs';
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const searchThumb = `<img 
                        src={activeDisplayPhoto} 
                        alt={selectedRecipe.name} 
                        className="w-16 h-16 rounded-xl object-cover border border-stone-700 shadow-md flex-shrink-0"
                        referrerPolicy="no-referrer"
                      />`;
                      
const replaceThumb = `<div className="relative w-16 h-16 rounded-xl overflow-hidden border border-stone-700 shadow-md flex-shrink-0">
                        <img 
                          src={activeDisplayPhoto} 
                          alt={selectedRecipe.name} 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        {!hasExactColorwayPhoto && activeColorSwatch.bg && (
                          <>
                            <div 
                              className="absolute inset-0 pointer-events-none mix-blend-color opacity-60"
                              style={{ backgroundColor: activeColorSwatch.bg }}
                            />
                            <div 
                              className="absolute inset-0 pointer-events-none mix-blend-multiply opacity-30"
                              style={{ backgroundColor: activeColorSwatch.bg }}
                            />
                          </>
                        )}
                      </div>`;
                      
code = code.replace(searchThumb, replaceThumb);
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
