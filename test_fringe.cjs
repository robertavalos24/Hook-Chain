const fs = require('fs');
const materials = JSON.parse(fs.readFileSync('public/materials.json', 'utf8') || '[]');
console.log(materials.find(m => m.name.toLowerCase().includes('fringe')));
