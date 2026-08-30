const fs = require('fs');

let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace standard recipe image block
content = content.replace(
  /\{\(recipe\.imageUrl \|\| \(recipe\.name\.toLowerCase\(\)\.includes\('chelsea'\) && \(recipe\.name\.toLowerCase\(\)\.includes\('mini'\) \? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE\)\)\) && \(\s*<div className="mt-2 mb-3 w-full h-44 rounded-lg overflow-hidden bg-stone-50 border border-stone-200\/50">\s*<img\s*src=\{recipe\.imageUrl \|\| \(recipe\.name\.toLowerCase\(\)\.includes\('chelsea'\) && \(recipe\.name\.toLowerCase\(\)\.includes\('mini'\) \? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE\)\) \|\| undefined\}\s*alt=\{recipe\.name\}\s*className="w-full h-full object-cover object-center"\s*referrerPolicy="no-referrer"\s*\/>\s*<\/div>\s*\)/g,
  `{(() => {
                        const finalSrc = recipe.imageUrl || (recipe.name.toLowerCase().includes('chelsea') ? (recipe.name.toLowerCase().includes('mini') ? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE) : '');
                        return finalSrc ? (
                          <div className="mt-2 mb-3 w-full h-44 rounded-lg overflow-hidden bg-stone-50 border border-stone-200/50">
                            <img 
                              src={finalSrc} 
                              alt={recipe.name} 
                              className="w-full h-full object-cover object-center" 
                              referrerPolicy="no-referrer" 
                            />
                          </div>
                        ) : (
                          <div className="mt-2 mb-3 w-full h-44 rounded-lg bg-stone-100/50 flex flex-col items-center justify-center text-stone-300 border border-stone-200/50 border-dashed">
                            <ShoppingBag size={32} className="mb-2 opacity-40" />
                            <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">No Photo</span>
                          </div>
                        );
                      })()}`
);

// Helper for clutch images
function replaceClutchImg(imgVar, altText) {
  const regex = new RegExp(
    `<img\\s*src=\\{${imgVar}\\}\\s*alt="${altText}"\\s*className="w-full h-full object-contain object-center"\\s*referrerPolicy="no-referrer"\\s*\\/>`,
    'g'
  );
  content = content.replace(regex, 
    `{${imgVar} ? (
                          <img 
                            src={${imgVar}} 
                            alt="${altText}" 
                            className="w-full h-full object-contain object-center" 
                            referrerPolicy="no-referrer" 
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg">
                            <ShoppingBag size={24} className="mb-1 opacity-40" />
                            <span className="text-[10px] font-medium uppercase tracking-wider opacity-60">Upload Photo</span>
                          </div>
                        )}`
  );
}

replaceClutchImg('CLUTCH_PHOTO_HANDLE', 'Top Handle Clutch');
replaceClutchImg('CLUTCH_PHOTO_NO_HANDLE', 'No Handle Clutch Pouch');
replaceClutchImg('clutchHandleStyle === \\\'no-handle\\\' \\? CLUTCH_PHOTO_NO_HANDLE_SEQUINS : CLUTCH_PHOTO_SEQUINS', 'Sequins Clutch');
replaceClutchImg('CLUTCH_PHOTO_FRINGE', 'Fringe Clutch');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
console.log('Fixed images');
