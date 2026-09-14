const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /Hn\s*=\s*(?:async\s*)?(?:[a-zA-Z0-9_$]+)\s*=>\s*\{.{0,2000}/i;
let match = regex.exec(code);
if (match) {
    console.log("MATCH:", match[0].substring(0, 1500));
}
