import fs from 'fs';
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace the image rendering in CustomerOrderPortal.tsx around line 918
const searchImage = `<img 
                          src={activeDisplayPhoto} 
                          alt={\`\${selectedRecipe.name} - \${currentYarnColorSummary}\`} 
                          className="w-full h-full object-cover transition-all duration-500 group-hover:scale-105 animate-fadeIn"
                          referrerPolicy="no-referrer"
                        />`;

const replaceImage = `<img 
                          src={activeDisplayPhoto} 
                          alt={\`\${selectedRecipe.name} - \${currentYarnColorSummary}\`} 
                          className="w-full h-full object-cover transition-all duration-500 group-hover:scale-105 animate-fadeIn"
                          referrerPolicy="no-referrer"
                        />
                        {/* Auto-Color Tinting for bags without explicit colorway photos */}
                        {!hasExactColorwayPhoto && activeColorSwatch.bg && (
                          <div 
                            className="absolute inset-0 pointer-events-none mix-blend-color opacity-60 transition-colors duration-500 group-hover:scale-105"
                            style={{ backgroundColor: activeColorSwatch.bg }}
                          />
                        )}
                        {!hasExactColorwayPhoto && activeColorSwatch.bg && (
                          <div 
                            className="absolute inset-0 pointer-events-none mix-blend-multiply opacity-30 transition-colors duration-500 group-hover:scale-105"
                            style={{ backgroundColor: activeColorSwatch.bg }}
                          />
                        )}`;

code = code.replace(searchImage, replaceImage);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
