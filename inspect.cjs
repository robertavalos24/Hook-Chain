const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
let idx = code.indexOf('Unpaid Complete');
if (idx !== -1) {
    console.log(code.substring(Math.max(0, idx - 1500), idx + 1500));
}
