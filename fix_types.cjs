const fs = require('fs');
let content = fs.readFileSync('src/types.ts', 'utf8');
content = content.replace(
  'yarnLengthYards?: number; // Total yardage required // e.g. "Requires 4 standard skeins with 5.5mm hook" or "Thick ribbon yarn, only 2 large skeins needed"',
  'yarnLengthYards?: number; // Total yardage required\n  notes?: string; // e.g. "Requires 4 standard skeins with 5.5mm hook" or "Thick ribbon yarn, only 2 large skeins needed"'
);
fs.writeFileSync('src/types.ts', content);
