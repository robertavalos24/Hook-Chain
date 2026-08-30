const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// 1. Line 904
const target904 = `                  {activeColorSwatch.isPattern && (
                    <div 
                      className="absolute inset-0 mix-blend-multiply opacity-70 pointer-events-none transition-colors duration-500 bg-repeat"
                      style={{ background: activeColorSwatch.bg, backgroundSize: '150px' }}
                    />
                  )}`;
const replacement904 = `                  {activeColorSwatch.isPattern && (
                    <div 
                      className="absolute inset-0 mix-blend-multiply opacity-70 pointer-events-none transition-colors duration-500 bg-repeat bg-[length:150px]"
                      style={{ background: activeColorSwatch.bg }}
                    />
                  )}`;
code = code.replace(target904, replacement904);

// 2. Line 1586
const target1586 = `                              <div 
                                className="w-full aspect-square rounded-xl shadow-inner border border-amber-100 mb-2.5 relative overflow-hidden" 
                                style={{ background: !yarn.imageUrl ? swatch.bg : undefined, backgroundSize: !yarn.imageUrl && swatch.isPattern ? 'cover' : undefined }}
                              >`;
const replacement1586 = `                              <div 
                                className={\`w-full aspect-square rounded-xl shadow-inner border border-amber-100 mb-2.5 relative overflow-hidden \${!yarn.imageUrl && swatch.isPattern ? 'bg-cover' : ''}\`}
                                style={{ background: !yarn.imageUrl ? swatch.bg : undefined }}
                              >`;
code = code.replace(target1586, replacement1586);

// 3. Line 1668
const target1668 = `                              <div 
                                className="w-full aspect-square rounded-xl shadow-inner border border-stone-200/50 mb-2.5 relative overflow-hidden" 
                                style={{ background: !yarn.imageUrl ? swatch.bg : undefined, backgroundSize: !yarn.imageUrl && swatch.isPattern ? 'cover' : undefined }}
                              >`;
const replacement1668 = `                              <div 
                                className={\`w-full aspect-square rounded-xl shadow-inner border border-stone-200/50 mb-2.5 relative overflow-hidden \${!yarn.imageUrl && swatch.isPattern ? 'bg-cover' : ''}\`}
                                style={{ background: !yarn.imageUrl ? swatch.bg : undefined }}
                              >`;
code = code.replace(target1668, replacement1668);

// 4. Line 1855
const target1855 = `                      {activeColorSwatch.isPattern && (
                        <div 
                          className="absolute inset-0 mix-blend-multiply opacity-70 pointer-events-none transition-colors duration-500 bg-repeat"
                          style={{ background: activeColorSwatch.bg, backgroundSize: '150px' }}
                        />
                      )}`;
const replacement1855 = `                      {activeColorSwatch.isPattern && (
                        <div 
                          className="absolute inset-0 mix-blend-multiply opacity-70 pointer-events-none transition-colors duration-500 bg-repeat bg-[length:150px]"
                          style={{ background: activeColorSwatch.bg }}
                        />
                      )}`;
code = code.replace(target1855, replacement1855);

// 5. Line 2150
const target2150 = `            <div 
              className="w-8 h-8 rounded-full shadow-inner border border-stone-300 shrink-0" 
              style={{ background: colorMode === 'preset' ? activeColorSwatch.bg || '#d6d3d1' : '#d6d3d1', backgroundSize: colorMode === 'preset' && activeColorSwatch.isPattern ? 'cover' : undefined }} 
            />`;
const replacement2150 = `            <div 
              className={\`w-8 h-8 rounded-full shadow-inner border border-stone-300 shrink-0 \${colorMode === 'preset' && activeColorSwatch.isPattern ? 'bg-cover' : ''}\`}
              style={{ background: colorMode === 'preset' ? activeColorSwatch.bg || '#d6d3d1' : '#d6d3d1' }} 
            />`;
code = code.replace(target2150, replacement2150);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched backgroundSize.");
