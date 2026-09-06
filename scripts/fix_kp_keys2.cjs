const fs = require("fs");
let b = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let startIdx = b.indexOf("function KP(");
let endIdx = b.indexOf("function Tse(", startIdx);
let kpSub = b.substring(startIdx, endIdx);

// Button replace
let btnRegex = /t\.jsxDEV\("button",\{\s*key:em,\s*type:"button",([^]*?)\},void 0,!1/g;
kpSub = kpSub.replace(btnRegex, (match, p1) => {
    console.log("Patched button key:em");
    return `t.jsxDEV("button",{type:"button",${p1}},em,!1`;
});

// Div replace
let divRegex = /t\.jsxDEV\("div",\{\s*key:item\.id,\s*className:"p-3 rounded-2xl border([^]*?)\},void 0,!1/g;
kpSub = kpSub.replace(divRegex, (match, p1) => {
    console.log("Patched div key:item.id");
    return `t.jsxDEV("div",{className:"p-3 rounded-2xl border${p1}},item.id,!1`;
});

b = b.substring(0, startIdx) + kpSub + b.substring(endIdx);
fs.writeFileSync("assets/index-DvHwwmCa.js", b);
