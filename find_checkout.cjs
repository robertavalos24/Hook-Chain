const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /isCheckoutHold/g;
let match;
while ((match = regex.exec(code)) !== null) {
    console.log(code.substring(match.index - 300, match.index + 300));
    console.log("-----------------------");
}
