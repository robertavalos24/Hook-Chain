const fs = require("fs");
let b = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let startIdx = b.indexOf("function KP(");
let endIdx = b.indexOf("function Tse(", startIdx);
let kpSub = b.substring(startIdx, endIdx);

let buttonStr = `t.jsxDEV("button",{                            key:em,`;
kpSub = kpSub.replace(buttonStr, `C.createElement("button",{                            key:em,`);

let divStr = `t.jsxDEV("div",{                      key:item.id,`;
kpSub = kpSub.replace(divStr, `C.createElement("div",{                      key:item.id,`);

// What about the 3 missing keys in the main map renders?
// 1. group relative flex flex-col justify-between p-3
let map1 = `t.jsxDEV("div",{                 className:\`group relative flex flex-col justify-between p-3`;
kpSub = kpSub.replace(map1, `C.createElement("div",{ key: item.id, className:\`group relative flex flex-col justify-between p-3`);

// 2. group relative flex flex-col bg-white rounded-3xl
let map2 = `t.jsxDEV("div",{             className:\`group relative flex flex-col bg-white rounded-3xl`;
kpSub = kpSub.replace(map2, `C.createElement("div",{ key: item.id, className:\`group relative flex flex-col bg-white rounded-3xl`);

// 3. py-3.5 flex items-center justify-between gap-3
let map3 = `t.jsxDEV("div",{               className:"py-3.5 flex items-center justify-between gap-3"`;
kpSub = kpSub.replace(map3, `C.createElement("div",{ key: item.id, className:"py-3.5 flex items-center justify-between gap-3"`);

b = b.substring(0, startIdx) + kpSub + b.substring(endIdx);
fs.writeFileSync("assets/index-DvHwwmCa.js", b);
console.log("Patched successfully with C.createElement");
