const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /Hn=async[^\{]*\{.{0,2000}/i;
let match = regex.exec(code);
if (match) {
    console.log("MATCH:", match[0].substring(0, 1500));
} else {
    // maybe Hn is not async?
    const r2 = /Hn=[^;]*=>[^\{]*\{.{0,2000}/i;
    let m2 = r2.exec(code);
    if(m2) console.log("MATCH2:", m2[0].substring(0, 1500));
}
