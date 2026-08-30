const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const oldStr = `{activeColorSwatch.bg && (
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

const newStr = `{activeColorSwatch.bg && !activeColorSwatch.isPattern && (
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
                          style={{ background: activeColorSwatch.bg, backgroundSize: '150px' }}
                        />
                      )}`;

code = code.replace(oldStr, newStr);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched pattern thumbnail");
