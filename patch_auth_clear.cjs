const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

code = code.replace(
  'n&&n(s,t);}else{Zg=null,e&&e();}}),',
  'n&&n(s,t);}else{Zg=null;try{localStorage.removeItem("hc_admin_authenticated");}catch{}e&&e();}}),'
);

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
console.log("Patched auth clear on logout/expiration");
