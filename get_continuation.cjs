const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 'isCheckoutHold:';
const idx = code.lastIndexOf('deliveryMethod:De,shippingFee:G,isCheckoutHold:');
if (idx !== -1) {
    const start = idx + 'deliveryMethod:De,shippingFee:G,isCheckoutHold:'.length;
    console.log(code.substring(start, start + 2000));
} else {
    console.log("Not found exactly.");
}
