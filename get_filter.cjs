const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
let match = code.match(/stock!==undefined\?Number\(.*?\):0/);
if (match) {
    console.log("Found:", match[0]);
    console.log(code.substring(Math.max(0, match.index - 200), match.index + 200));
} else {
    // Try another regex
    match = code.match(/stock.{0,50}Number/);
    if (match) {
        console.log("Found2:", match[0]);
        console.log(code.substring(Math.max(0, match.index - 200), match.index + 200));
    }
}
