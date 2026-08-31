const fs = require('fs');
let content = fs.readFileSync('src/components/Materials.tsx', 'utf-8');

const swatchCode = `  } else if (material.colorHex) {
    return (
      <div className="w-8 h-8 rounded-lg border border-stone-200 overflow-hidden shrink-0 shadow-2xs" style={{ backgroundColor: material.colorHex }} />
    );
  } else if (material.imageUrl) {`;

if (!content.includes('material.colorHex')) {
  content = content.replace('} else if (material.imageUrl) {', swatchCode);
  fs.writeFileSync('src/components/Materials.tsx', content);
}

