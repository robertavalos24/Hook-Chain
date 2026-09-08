const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

code = code.replace(
  'async function HT(){if(Dl)return',
  'async function HT(){try{ if(typeof Vw !== "undefined" && Vw.authStateReady) await Vw.authStateReady(); else await new Promise(r=>setTimeout(r, 1500)); }catch(e){} if(Dl)return'
);

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
console.log("Patched HT()");
