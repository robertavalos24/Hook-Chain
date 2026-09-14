const fs = require('fs');
const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

let p = 0;
while ((p = code.indexOf('ready-made', p)) !== -1) {
  console.log('--- ready-made at', p, '---');
  console.log(code.substring(Math.max(0, p - 80), Math.min(code.length, p + 160)));
  p += 10;
}
