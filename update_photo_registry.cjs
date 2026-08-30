const fs = require('fs');
let content = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

// Replace defaultPaths
content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Chelsea+Standard+(Beige)'",
  "defaultPath: 'https://i.imgur.com/ipCqIro.jpg'"
);

content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Chelsea+MINI+(Beige)'",
  "defaultPath: 'https://i.imgur.com/hR93jAz.jpg'"
);

content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Chelsea+Double+(Beige)'",
  "defaultPath: 'https://i.imgur.com/py0UgwJ.jpg'"
);

content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Sam+Clutch\\nTop+Handle'",
  "defaultPath: 'https://i.imgur.com/YXihYaI.jpg'"
);

content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Sam+Clutch\\nTop+Handle+%2B+Sequins'",
  "defaultPath: 'https://i.imgur.com/7SvfsyR.jpg'"
);

content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Sam+Clutch\\nNo+Handle'",
  "defaultPath: 'https://i.imgur.com/bbjZepT.jpg'"
);

content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Sam+Clutch\\nNo+Handle+%2B+Sequins'",
  "defaultPath: 'https://i.imgur.com/iXGjb0V.jpg'"
);

content = content.replace(
  "defaultPath: 'https://placehold.co/600x450/e6ddd1/736655?text=Sam+Clutch\\nTop+Handle+%2B+Fringe'",
  "defaultPath: 'https://i.imgur.com/Y6rp0YB.jpg'"
);

// We still have 3 colors not mapped to generic beige slots. Let's add them as generic options in the registry or just wait.
// Actually, it's better to add them into the registry so the user can select them, but the user just gave me links without instructions for those.
// Wait, the user said:
// Leopard Chelsea -> https://imgur.com/ud05u6m
// Blueish Green Clutch with handle -> https://imgur.com/Sj6lzS1
// Red Clutch no handle -> https://imgur.com/8oi1Q75
// Let's add these as well to the BAG_PHOTO_DEFINITIONS

const newDefinitions = `  {
    id: 'chelsea-leopard',
    name: 'Chelsea (Leopard)',
    label: 'Chelsea Leopard',
    filename: 'Chelsea_leopard.jpg',
    aliases: ['leopard'],
    category: 'Chelsea',
    desc: 'Leopard print Chelsea bag',
    defaultPath: 'https://i.imgur.com/ud05u6m.jpg'
  },
  {
    id: 'sam-handle-bluegreen',
    name: 'Sam Clutch - Top Handle (Blue/Green)',
    label: 'Top Handle (Blue/Green)',
    filename: 'Sam Clutch_bluegreen.jpg',
    aliases: ['blue green clutch', 'teal clutch'],
    category: 'Sam Clutch',
    desc: 'Blueish Green Clutch with handle',
    defaultPath: 'https://i.imgur.com/Sj6lzS1.jpg'
  },
  {
    id: 'sam-no-handle-red',
    name: 'Sam Clutch No Handle (Red)',
    label: 'No Handle Pouch (Red)',
    filename: 'Sam Clutch_red.jpg',
    aliases: ['red clutch'],
    category: 'Sam Clutch',
    desc: 'Red Clutch no handle',
    defaultPath: 'https://i.imgur.com/8oi1Q75.jpg'
  }
];`;

content = content.replace('];', newDefinitions);

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', content);
console.log('updated registry');
