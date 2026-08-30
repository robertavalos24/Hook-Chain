const fs = require('fs');
let text = fs.readFileSync('src/components/Materials.tsx', 'utf8');

text = text.replace(
  `import { Package, Layers, Plus, Pencil, Trash2, Check, ExternalLink, Image as ImageIcon, Search } from 'lucide-react';`,
  `import { Package, Layers, Plus, Pencil, Trash2, Check, ExternalLink, Image as ImageIcon, Search } from 'lucide-react';\nimport { getDynamicBagImageAndFilter } from '../utils/colorFilters';`
);

const imgRegex = /<img\s+src=\{material\.imageUrl\}\s+alt=\{material\.name\}\s+className="w-full h-full object-cover"\s*\/>/g;
text = text.replace(imgRegex, `{(() => {
                            if (material.category === 'Ready Made Bag') {
                              const { src, filterClass } = getDynamicBagImageAndFilter(material);
                              return src ? (
                                <img src={src} alt={material.name} className={\`w-full h-full object-cover \${filterClass}\`} />
                              ) : null;
                            }
                            return <img src={material.imageUrl} alt={material.name} className="w-full h-full object-cover" />;
                          })()}`);

fs.writeFileSync('src/components/Materials.tsx', text);
