const fs = require('fs');
let content = fs.readFileSync('src/components/Materials.tsx', 'utf8');

content = content.replace(
  "} else if (material.link && (material.link.includes('amazon') || material.link.includes('amzn'))) {",
  "} else if (material.category !== 'Yarn' && material.unit !== 'skeins' && material.link && (material.link.includes('amazon') || material.link.includes('amzn'))) {"
);

fs.writeFileSync('src/components/Materials.tsx', content);
