const fs = require("fs");
let b = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let startIdx = b.indexOf("function KP(");
let endIdx = b.indexOf("function Tse(", startIdx);
let kpSub = b.substring(startIdx, endIdx);

// Fix button map (em)
kpSub = kpSub.replace(/t\.jsxDEV\("button",\{\s*key:em,/g, 'C.createElement("button",{ key: em,');

// Fix div map (item.id) with explicit key
kpSub = kpSub.replace(/t\.jsxDEV\("div",\{\s*key:item\.id,/g, 'C.createElement("div",{ key: item.id,');

// Fix div map 1 (inventory grid item)
let r1 = /t\.jsxDEV\("div",\{\s*className:`group relative flex flex-col justify-between p-3/g;
kpSub = kpSub.replace(r1, 'C.createElement("div",{ key: item.id, className:`group relative flex flex-col justify-between p-3');

// Fix div map 2 (studio grid item)
let r2 = /t\.jsxDEV\("div",\{\s*className:`group relative flex flex-col bg-white rounded-3xl/g;
kpSub = kpSub.replace(r2, 'C.createElement("div",{ key: item.id, className:`group relative flex flex-col bg-white rounded-3xl');

// Fix div map 3 (checkout cart item)
let r3 = /t\.jsxDEV\("div",\{\s*className:"py-3\.5 flex items-center justify-between gap-3"/g;
kpSub = kpSub.replace(r3, 'C.createElement("div",{ key: item.id, className:"py-3.5 flex items-center justify-between gap-3"');

b = b.substring(0, startIdx) + kpSub + b.substring(endIdx);
fs.writeFileSync("assets/index-DvHwwmCa.js", b);
console.log("All replacements attempted.");
