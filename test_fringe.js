const materials = JSON.parse(require('fs').readFileSync('public/materials.json', 'utf8') || '[]');
console.log(materials.filter(m => JSON.stringify(m).toLowerCase().includes('fringe')));
