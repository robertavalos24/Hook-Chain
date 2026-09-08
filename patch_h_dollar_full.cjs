const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const targetStart = `function H$(n){if(Dl)return()=>{};const e=[],s=()=>{for(;e.length>0;){const i=e.pop();try{i&&i();}catch{}}},a=(i,c)=>{ao(i,\`Realtime \${c}\`),Dl&&s();};try{`;

const replacementStart = `function H$(n){if(Dl)return()=>{};const e=[],s=()=>{for(;e.length>0;){const i=e.pop();try{i&&i();}catch{}}},a=(i,c)=>{ao(i,\`Realtime \${c}\`),Dl&&s();};(async()=>{try{ if(typeof Vw !== "undefined" && Vw.authStateReady) await Vw.authStateReady(); else await new Promise(r=>setTimeout(r, 1500)); }catch(err){} try{`;

const targetEnd = `bagPhotos")));}catch(i){console.warn("[Firebase Realtime] Setup error:",i);}return s;}`;
const replacementEnd = `bagPhotos")));}catch(i){console.warn("[Firebase Realtime] Setup error:",i);}})();return s;}`;

if (code.includes(targetStart) && code.includes(targetEnd)) {
  code = code.replace(targetStart, replacementStart);
  code = code.replace(targetEnd, replacementEnd);
  fs.writeFileSync('assets/index-DvHwwmCa.js', code);
  console.log("Patched H$ successfully!");
} else {
  console.log("Could not find targets");
}
