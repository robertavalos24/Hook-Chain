const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const idx = code.indexOf('onSubmit:Hn');
console.log("onSubmit:Hn at", idx);
if (idx !== -1) {
    const start = Math.max(0, idx - 2000);
    const end = Math.min(code.length, idx + 500);
    const block = code.substring(start, end);
    // Find where Hn is defined in this block
    console.log(block);
}
