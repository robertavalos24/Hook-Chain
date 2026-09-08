const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

// The problematic code:
// _n("orders",Oe.id,{customerConfirmationEmailSent:!0,customerConfirmationSentAt:new Date().toISOString()})},500)
// We need to inject a local state update right before it!
// Ot(prev => prev.map(o => o.id === Oe.id ? {...o, customerConfirmationEmailSent: true} : o));

code = code.replace(
  /_n\("orders",Oe\.id,\{customerConfirmationEmailSent:!0,customerConfirmationSentAt:new Date\(\)\.toISOString\(\)\}\)\},500\)/g,
  `Ot(prev => prev.map(o => o.id === Oe.id ? {...o, customerConfirmationEmailSent: !0} : o)); _n("orders",Oe.id,{customerConfirmationEmailSent:!0,customerConfirmationSentAt:new Date().toISOString()})},500)`
);

code = code.replace(
  /_n\("orders",Oe\.id,\{ownerConfirmationEmailSent:!0,ownerConfirmationSentAt:new Date\(\)\.toISOString\(\)\}\)\},1800\)/g,
  `Ot(prev => prev.map(o => o.id === Oe.id ? {...o, ownerConfirmationEmailSent: !0} : o)); _n("orders",Oe.id,{ownerConfirmationEmailSent:!0,ownerConfirmationSentAt:new Date().toISOString()})},1800)`
);

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
console.log("Patched local state updates for emails.");
