const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Fix 1: background vs backgroundColor for yarn thumbnails
code = code.replace(/style=\{\{ backgroundColor: !yarn\.imageUrl \? swatch\.bg : undefined \}\}/g, "style={{ background: !yarn.imageUrl ? swatch.bg : undefined, backgroundSize: !yarn.imageUrl && swatch.isPattern ? 'cover' : undefined }}");

// Fix 2: background vs backgroundColor in the mobile bottom bar
code = code.replace(/style=\{\{ backgroundColor: colorMode === 'preset' \? activeColorSwatch\.bg \|\| '#d6d3d1' : '#d6d3d1' \}\}/g, "style={{ background: colorMode === 'preset' ? activeColorSwatch.bg || '#d6d3d1' : '#d6d3d1', backgroundSize: colorMode === 'preset' && activeColorSwatch.isPattern ? 'cover' : undefined }}");

// Fix 3: The checkout drawer preview pattern 
const oldCheckoutStr = `{activeColorSwatch.bg && (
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

const newCheckoutStr = `{activeColorSwatch.bg && !activeColorSwatch.isPattern && (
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

if (code.includes(oldCheckoutStr)) {
  code = code.replace(oldCheckoutStr, newCheckoutStr);
} else {
  console.log("Could not find checkout string to patch!");
}

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched all swatches.");
