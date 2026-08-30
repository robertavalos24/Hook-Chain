const fs = require('fs');
let lines = fs.readFileSync('src/components/Materials.tsx', 'utf8').split('\n');

for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes("setUnitCost((pPrice / pQty).toFixed(5)") && lines[i].includes("}}")) {
    lines[i] = lines[i].replace("}}", "}\n                        }}");
  }
}

fs.writeFileSync('src/components/Materials.tsx', lines.join('\n'));
