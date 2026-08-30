const fs = require('fs');
let lines = fs.readFileSync('src/components/Materials.tsx', 'utf8').split('\n');
if (lines[1173].trim() === '`}') {
  lines[1173] = lines[1173].replace('`}', '}`}');
}
fs.writeFileSync('src/components/Materials.tsx', lines.join('\n'));
