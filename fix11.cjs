const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /Reserve Ready-Made/i;
const match = regex.exec(code);
if (match) {
    const idx = match.index;
    const start = Math.max(0, idx - 500);
    const end = Math.min(code.length, idx + 500);
    console.log(code.substring(start, end));
} else {
    console.log("NOT FOUND");
}
