const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
let idx = code.indexOf('clutchStitch==="loose"');
if (idx !== -1) {
    console.log(code.substring(idx - 100, idx + 1000));
}
