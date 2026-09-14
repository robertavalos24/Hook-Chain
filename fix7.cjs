const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /Hn\s*=\s*async[^\{]*\{.{0,2000}/i;
let match = regex.exec(code);
if (match) {
    console.log("MATCH:", match[0].substring(0, 1500));
} else {
    // try to find where Hn is defined
    const idx = code.indexOf('Hn=');
    if(idx !== -1) {
        console.log("FOUND Hn=", code.substring(idx, idx + 1000));
    }
}
