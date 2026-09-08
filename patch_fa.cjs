const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 'return bn?Ot(Ia=>Ia.map((Vl,_idx170)=>Vl.id===v?{...Vl,shippedEmailSent:!0,shippedSentAt:new Date().toISOString(),lastEmailSentAt:new Date().toISOString(),lastEmailType:"shipped"}:Vl)):Fs&&Ot(Ia=>Ia.map((Vl,_idx171)=>Vl.id===v?{...Vl,reviewEmailSent:!0,reviewSentAt:new Date().toISOString(),lastEmailSentAt:new Date().toISOString(),lastEmailType:"review"}:Vl)),{success:!0,message:"Email notification sent successfully via backend!",mailtoUrl:Za}';

const replacement = 'return bn?(Ot(Ia=>Ia.map((Vl,_idx170)=>Vl.id===v?{...Vl,shippedEmailSent:!0,shippedSentAt:new Date().toISOString(),lastEmailSentAt:new Date().toISOString(),lastEmailType:"shipped"}:Vl)),_n("orders",v,{shippedEmailSent:!0,shippedSentAt:new Date().toISOString(),lastEmailSentAt:new Date().toISOString(),lastEmailType:"shipped"})):Fs&&(Ot(Ia=>Ia.map((Vl,_idx171)=>Vl.id===v?{...Vl,reviewEmailSent:!0,reviewSentAt:new Date().toISOString(),lastEmailSentAt:new Date().toISOString(),lastEmailType:"review"}:Vl)),_n("orders",v,{reviewEmailSent:!0,reviewSentAt:new Date().toISOString(),lastEmailSentAt:new Date().toISOString(),lastEmailType:"review"})),{success:!0,message:"Email notification sent successfully via backend!",mailtoUrl:Za}';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully patched `fa` function for shipped and review emails.");
} else {
    console.log("Target not found!");
}
