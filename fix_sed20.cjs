const fs = require('fs');
let lines = fs.readFileSync('src/components/Materials.tsx', 'utf8').split('\n');

for (let i = 1465; i < 1470; i++) {
  if (lines[i].includes("}}")) {
    lines[i] = lines[i].replace("}}", "}\n                          }}");
  }
}

fs.writeFileSync('src/components/Materials.tsx', lines.join('\n'));
