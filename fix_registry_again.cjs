const fs = require('fs');
let content = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

// Undo the bad replace
content = content.replace("aliases: string[, {\n    id: 'chelsea-leopard',\n    name: 'Chelsea (Leopard)',\n    label: 'Chelsea Leopard',\n    filename: 'Chelsea_leopard.jpg',\n    aliases: ['leopard'],\n    category: 'Chelsea',\n    desc: 'Leopard print Chelsea bag',\n    defaultPath: 'https://i.imgur.com/ud05u6m.jpg'\n  },\n  {\n    id: 'sam-handle-bluegreen',\n    name: 'Sam Clutch - Top Handle (Blue/Green)',\n    label: 'Top Handle (Blue/Green)',\n    filename: 'Sam Clutch_bluegreen.jpg',\n    aliases: ['blue green clutch', 'teal clutch'],\n    category: 'Sam Clutch',\n    desc: 'Blueish Green Clutch with handle',\n    defaultPath: 'https://i.imgur.com/Sj6lzS1.jpg'\n  },\n  {\n    id: 'sam-no-handle-red',\n    name: 'Sam Clutch No Handle (Red)',\n    label: 'No Handle Pouch (Red)',\n    filename: 'Sam Clutch_red.jpg',\n    aliases: ['red clutch'],\n    category: 'Sam Clutch',\n    desc: 'Red Clutch no handle',\n    defaultPath: 'https://i.imgur.com/8oi1Q75.jpg'\n  }\n];", "aliases: string[];");

// Now let's find the end of BAG_PHOTO_DEFINITIONS array.
// The array ends with:
//   }
// ];
// const STORAGE_KEY = 'hc_custom_real_bag_photos';

const targetEnd = `    defaultPath: 'https://i.imgur.com/iXGjb0V.jpg'
  }
];`;

const newDefinitions = `    defaultPath: 'https://i.imgur.com/iXGjb0V.jpg'
  },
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

content = content.replace(targetEnd, newDefinitions);

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', content);
console.log('fixed registry again');
