const fs = require('fs');
let content = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// Inside renderImage, if category is yarn or unit is skeins, and colorHex exists, show it
content = content.replace(
  'const renderImage = (material: Material) => {',
  `const renderImage = (material: Material) => {
    if ((material.category === 'Yarn' || material.unit === 'skeins') && material.colorHex) {
      return (
        <div className="w-8 h-8 rounded-full border border-stone-200 overflow-hidden shrink-0 shadow-2xs">
          <div className="w-full h-full" style={{ backgroundColor: material.colorHex }}></div>
        </div>
      );
    }`
);

fs.writeFileSync('src/components/Materials.tsx', content);
