const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 'console.log(`[Automation] Auto-dispatching 7-day post-delivery review email for order ${M.id}`),fa(M.id,{isReview:!0}))';
const replacement = 'console.log(`[Automation] Auto-dispatching 7-day post-delivery review email for order ${M.id}`),fa(M.id,{isReview:!0}).then(()=>{_n("orders",M.id,{reviewEmailSent:!0,reviewSentAt:new Date().toISOString()})}))';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully patched review email automation loop.");
} else {
    console.log("Target not found!");
}
