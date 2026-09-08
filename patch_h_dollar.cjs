const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = `function H$(n){if(Dl)return()=>{};const e=[],s=()=>{for(;e.length>0;){const i=e.pop();try{i&&i();}catch{}}},a=(i,c)=>{ao(i,\`Realtime \${c}\`),Dl&&s();};try{`;

const replacement = `function H$(n){if(Dl)return()=>{};const e=[],s=()=>{for(;e.length>0;){const i=e.pop();try{i&&i();}catch{}}},a=(i,c)=>{ao(i,\`Realtime \${c}\`),Dl&&s();};(async()=>{try{ if(typeof Vw !== "undefined" && Vw.authStateReady) await Vw.authStateReady(); else await new Promise(r=>setTimeout(r, 1500)); }catch(err){} try{`;

if (code.includes(target)) {
  code = code.replace(target, replacement);
  
  // Now we need to close the async IIFE after the catch block
  // But wait, the try block ends at the end of H$.
  // Let's find where H$ ends.
  
  // An easier way: just inject the start of the IIFE at `try{n.onMaterials`
  // and we don't need to close it if we just do:
  // `setTimeout(async () => { ... }, 0)`
  // Wait, replacing `try{n.onMaterials` with `(async()=>{ try{n.onMaterials`
  // Then finding the end of `H$`...
  console.log("Found target!");
} else {
  console.log("Target not found!");
}
