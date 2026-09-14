const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const regex = /.{0,200}reserved.{0,200}/ig;
let match;
while ((match = regex.exec(code)) !== null) {
    if (match[0].toLowerCase().includes("pickup") || match[0].toLowerCase().includes("local")) {
        console.log("MATCH:", match[0]);
    }
}
