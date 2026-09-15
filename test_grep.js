import fs from 'fs';
const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
const match = code.match(/(.{0,100}HC_APP_VERSION.{0,100})/g);
if (match) {
  for (const m of match) console.log(m);
}
