const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target1 = `                                {cleanedImg && (
                                  <img
                                    src={cleanedImg} 
                                    alt={cleanName}
                                    className="absolute inset-0 w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    onError={handleImageErrorFallback}
                                  />
                                )}`;

const replacement1 = `                                {cleanedImg && (
                                  <img
                                    src={cleanedImg} 
                                    alt={cleanName}
                                    className="absolute inset-0 w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      handleImageErrorFallback(e);
                                      if (e.currentTarget.style.display === 'none') {
                                        e.currentTarget.parentElement.style.background = swatch.isPattern ? swatch.bg : swatch.bg;
                                        if (swatch.isPattern) e.currentTarget.parentElement.style.backgroundSize = 'cover';
                                      }
                                    }}
                                  />
                                )}`;

code = code.split(target1).join(replacement1);
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched grid imgs.");
