const fs = require('fs');
let lines = fs.readFileSync('src/components/Materials.tsx', 'utf8').split('\n');
let replaced = 0;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('}}') && lines[i-2] && lines[i-2].includes('setUnitCost((pPrice / pQty).toFixed(5)')) {
    lines[i] = lines[i].replace('}}', '}\n                          }}');
    replaced++;
  }
}
console.log('Replaced', replaced);
fs.writeFileSync('src/components/Materials.tsx', lines.join('\n'));
