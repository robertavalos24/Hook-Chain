import fs from 'fs';
const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
const match = code.match(/(.{0,100}>Add .{0,100})/g);
if (match) {
  for (const m of match.slice(0, 20)) console.log(m);
}
