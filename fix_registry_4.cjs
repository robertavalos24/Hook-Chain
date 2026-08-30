const fs = require('fs');
let content = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

content = content.replace("defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Sam+Clutch\\nNo+Handle+%2B+Sequins+%2B+Fringe',\n  {\n    id: 'chelsea-leopard',", "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Sam+Clutch\\nNo+Handle+%2B+Sequins+%2B+Fringe'\n  },\n  {\n    id: 'chelsea-leopard',");

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', content);
