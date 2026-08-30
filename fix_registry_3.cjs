const fs = require('fs');
let content = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

const newDefinitions = `,
  {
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

content = content.replace("  }\n];\n\nconst STORAGE_KEY", newDefinitions + "\n\nconst STORAGE_KEY");

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', content);
console.log('fixed registry 3');
