const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const idx = code.indexOf('Reserve Ready-Made Piece');
if (idx !== -1) {
    const block = code.substring(idx, idx + 1000);
    console.log(block);
}
