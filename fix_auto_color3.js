import fs from 'fs';
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const searchZoom = `<div className="relative bg-stone-100 flex items-center justify-center p-4">
              <img 
                src={activeDisplayPhoto} 
                alt={\`\${selectedRecipe?.name} - \${currentYarnColorSummary}\`} 
                className="max-h-[75vh] w-auto object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>`;
            
const replaceZoom = `<div className="relative bg-stone-100 flex items-center justify-center p-4">
              <div className="relative inline-block">
                <img 
                  src={activeDisplayPhoto} 
                  alt={\`\${selectedRecipe?.name} - \${currentYarnColorSummary}\`} 
                  className="max-h-[75vh] w-auto object-contain rounded-lg"
                  referrerPolicy="no-referrer"
                />
                {!hasExactColorwayPhoto && activeColorSwatch.bg && (
                  <>
                    <div 
                      className="absolute inset-0 pointer-events-none mix-blend-color opacity-60 rounded-lg"
                      style={{ backgroundColor: activeColorSwatch.bg }}
                    />
                    <div 
                      className="absolute inset-0 pointer-events-none mix-blend-multiply opacity-30 rounded-lg"
                      style={{ backgroundColor: activeColorSwatch.bg }}
                    />
                  </>
                )}
              </div>
            </div>`;
            
code = code.replace(searchZoom, replaceZoom);
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
