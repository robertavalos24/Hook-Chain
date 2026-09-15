import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

code = code.replace('donation.");e()}};[N,g]=v.useState("")', 'donation.");e()}};const [N,g]=v.useState("")');

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
console.log("Fixed the syntax error.");
