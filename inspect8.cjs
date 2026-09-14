const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
let idx = code.indexOf('Or=async le=>');
if (idx !== -1) {
    console.log(code.substring(idx + 1800, idx + 4000));
}
