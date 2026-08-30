const fs = require('fs');
let content = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

content = content.replace("Fringe',\n  {", "Fringe'\n  },\n  {");

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', content);
console.log('fixed registry 5');
