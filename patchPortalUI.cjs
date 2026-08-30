const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace the activeColorSwatch rendering logic
const originalRender = `{activeColorSwatch.bg && (
                    <>
                      <div 
                        className="absolute inset-0 mix-blend-color opacity-70 pointer-events-none transition-colors duration-500"
                        style={{ backgroundColor: activeColorSwatch.bg }}
                      />
                      <div 
                        className="absolute inset-0 mix-blend-multiply opacity-30 pointer-events-none transition-colors duration-500"
                        style={{ backgroundColor: activeColorSwatch.bg }}
                      />
                    </>
                  )}`;

const newRender = `{activeColorSwatch.bg && !activeColorSwatch.isPattern && (
                    <>
                      <div 
                        className="absolute inset-0 mix-blend-color opacity-70 pointer-events-none transition-colors duration-500"
                        style={{ backgroundColor: activeColorSwatch.bg }}
                      />
                      <div 
                        className="absolute inset-0 mix-blend-multiply opacity-30 pointer-events-none transition-colors duration-500"
                        style={{ backgroundColor: activeColorSwatch.bg }}
                      />
                    </>
                  )}
                  {activeColorSwatch.isPattern && (
                    <div 
                      className="absolute inset-0 mix-blend-multiply opacity-70 pointer-events-none transition-colors duration-500 bg-repeat"
                      style={{ backgroundImage: activeColorSwatch.bg, backgroundSize: '150px' }}
                    />
                  )}`;

// Note: there are two places where activeColorSwatch is rendered. 
// 1. the main large image 
// 2. the small thumbnail below.
code = code.split(originalRender).join(newRender);

// Add the disclaimer
const originalShoppingBag = `<ShoppingBag className="text-stone-300" size={64} />
              )}
              </div>
              <div className="bg-white p-6 border-t border-stone-200">`;

const newShoppingBag = `<ShoppingBag className="text-stone-300" size={64} />
              )}
              </div>
              
              <div className="px-4 py-2 bg-stone-100/50 border-b border-stone-200/60">
                <p className="text-[10px] sm:text-xs text-stone-500 text-center leading-relaxed italic">
                  *Disclaimer: Preview colors are digitally altered via AI to demonstrate variations. Each bag is meticulously handmade, so actual colors and textures may vary.
                </p>
              </div>

              <div className="bg-white p-6 border-t border-stone-200">`;

code = code.replace(originalShoppingBag, newShoppingBag);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code, 'utf8');
console.log("Portal UI patched");
