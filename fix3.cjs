const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /.{0,1000}This item is finished and in stock.{0,1000}/ig;
let match = regex.exec(code);
if (match) {
    console.log("MATCH:", match[0]);
}
