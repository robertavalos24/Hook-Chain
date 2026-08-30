const fs = require('fs');
let text = fs.readFileSync('src/components/Materials.tsx', 'utf8');

if (!text.includes('getDynamicBagImageAndFilter')) {
  text = text.replace(
    `import { Package, Layers, Plus, Pencil, Trash2, Check, ExternalLink, Image as ImageIcon, Search } from 'lucide-react';`,
    `import { Package, Layers, Plus, Pencil, Trash2, Check, ExternalLink, Image as ImageIcon, Search } from 'lucide-react';\nimport { getDynamicBagImageAndFilter } from '../utils/colorFilters';`
  );
}

text = text.replace(
  /<div className="w-7 h-7 rounded-lg border border-stone-200 overflow-hidden bg-stone-100 shrink-0 shadow-2xs">\s*<img\s*src=\{material\.imageUrl\}\s*alt=\{material\.name\}\s*className="w-full h-full object-cover"\s*\/>\s*<\/div>/g,
  `<div className="w-7 h-7 rounded-lg border border-stone-200 overflow-hidden bg-stone-100 shrink-0 shadow-2xs">
                            {(() => {
                              if (material.category && material.category.toLowerCase().includes('bag')) {
                                const { src, filterClass } = getDynamicBagImageAndFilter(material);
                                return <img src={src} alt={material.name} className={\`w-full h-full object-cover \${filterClass}\`} />;
                              }
                              return <img src={material.imageUrl} alt={material.name} className="w-full h-full object-cover" />;
                            })()}
                          </div>`
);

fs.writeFileSync('src/components/Materials.tsx', text);
