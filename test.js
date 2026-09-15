import fs from 'fs';
const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
const search = 'r("market-mode")';
const index = code.indexOf(search);
console.log(code.substring(index + 500, index + 4000));
