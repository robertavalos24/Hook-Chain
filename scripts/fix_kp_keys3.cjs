const fs = require("fs");
let b = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let startIdx = b.indexOf("function KP(");
let endIdx = b.indexOf("function Tse(", startIdx);
let kpSub = b.substring(startIdx, endIdx);

// Button replace
kpSub = kpSub.replace(/key:em,(\s*type:"button",)/g, "$1");
kpSub = kpSub.replace(/children:em\s*\}/g, "children:em},em");

// Div replace
kpSub = kpSub.replace(/key:item.id,(\s*className:"p-3 rounded-2xl)/g, "$1");
let targetDiv = `                      children:[                        // Left info`;
kpSub = kpSub.replace(targetDiv, "                      children:[                        // Left info");
// wait, easier to just replace `key:item.id,` with `` and find the closing bracket of that div.
