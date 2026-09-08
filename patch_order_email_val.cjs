const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 'value:F.customerContact||""';
const replacement = 'value:F.customerEmail||F.customerContact||""';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully patched OrderEditModal customer contact value display.");
} else {
    console.log("Target not found!");
}
