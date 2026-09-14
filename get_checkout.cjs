const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /Simulate Payment Success/;
const match = regex.exec(code);
if (match) {
    const idx = match.index;
    console.log(code.substring(Math.max(0, idx - 1000), Math.min(code.length, idx + 1000)));
} else {
    console.log("NOT FOUND");
}
