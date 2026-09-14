const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const matches = code.match(/.{0,500}isReservation:!0.{0,500}/ig);
if (matches) {
    matches.forEach((m, i) => {
        console.log(`\n\n--- MATCH ${i+1} ---`);
        console.log(m);
    });
}
