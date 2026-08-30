const fs = require('fs');
let lines = fs.readFileSync('src/components/Materials.tsx', 'utf8').split('\n');

for (let i = 1470; i < 1475; i++) {
  if (lines[i].includes("                          `}")) {
    lines[i] = lines[i].replace("`}", "`}}");
  }
}

fs.writeFileSync('src/components/Materials.tsx', lines.join('\n'));
