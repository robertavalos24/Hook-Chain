const fs = require('fs');
let content = fs.readFileSync('src/components/Materials.tsx', 'utf8');

content = content.replace(
  '} else if (material.imageUrl) {',
  `} else if (material.imageUrl && material.imageUrl.startsWith('#')) {
    return (
      <div className="w-8 h-8 rounded-full border border-stone-200 overflow-hidden shrink-0 shadow-2xs">
        <div className="w-full h-full" style={{ backgroundColor: material.imageUrl }}></div>
      </div>
    );
  } else if (material.imageUrl) {`
);

fs.writeFileSync('src/components/Materials.tsx', content);
