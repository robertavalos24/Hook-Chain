const fs = require('fs');
let text = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

text = text.replace(
  `import { ALL_CLUTCH_PHOTOS, ALL_BAG_PHOTOS, CLUTCH_PHOTO_HANDLE, CLUTCH_PHOTO_NO_HANDLE, CLUTCH_PHOTO_SEQUINS, CLUTCH_PHOTO_NO_HANDLE_SEQUINS, CLUTCH_PHOTO_FRINGE, SAM_CLUTCH_PHOTO_HANDLE_BEIGE, SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE, SAM_CLUTCH_PHOTO_SEQUINS_BEIGE, SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE, CHELSEA_PHOTO_BEIGE, CHELSEA_MINI_PHOTO_BEIGE, CHELSEA_DOUBLE_PHOTO_BEIGE } from '../utils/clutchVisuals';`,
  `import { ALL_CLUTCH_PHOTOS, ALL_BAG_PHOTOS, CLUTCH_PHOTO_HANDLE, CLUTCH_PHOTO_NO_HANDLE, CLUTCH_PHOTO_SEQUINS, CLUTCH_PHOTO_NO_HANDLE_SEQUINS, CLUTCH_PHOTO_FRINGE, SAM_CLUTCH_PHOTO_HANDLE_BEIGE, SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE, SAM_CLUTCH_PHOTO_SEQUINS_BEIGE, SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE, CHELSEA_PHOTO_BEIGE, CHELSEA_MINI_PHOTO_BEIGE, CHELSEA_DOUBLE_PHOTO_BEIGE } from '../utils/clutchVisuals';\nimport { getDynamicBagImageAndFilter } from '../utils/colorFilters';`
);

const oldImgBlock = `{bag.imageUrl ? (
                      <img src={bag.imageUrl} alt={bag.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-stone-300">
                        <ShoppingBag size={48} />
                      </div>
                    )}`;

const newImgBlock = `{(() => {
                      const { src, filterClass } = getDynamicBagImageAndFilter(bag);
                      return src ? (
                        <img src={src} alt={bag.name} className={\`w-full h-full object-cover \${filterClass}\`} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-stone-300">
                          <ShoppingBag size={48} />
                        </div>
                      );
                    })()}`;

text = text.replace(oldImgBlock, newImgBlock);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', text);
