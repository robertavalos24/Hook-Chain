const fs = require("fs");
let b = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let startIdx = b.indexOf("function KP(");
let endIdx = b.indexOf("function Tse(", startIdx);
let kpSub = b.substring(startIdx, endIdx);

// Fix 1: The button with key:em
let buttonTarget = `t.jsxDEV("button",{                            key:em,                            type:"button",`;
let buttonReplacement = `t.jsxDEV("button",{                            type:"button",`;

// We also need to add `,em` as the 3rd argument. The current 3rd argument is `void 0`.
// Let's find the full button call.
let buttonIdx = kpSub.indexOf(buttonTarget);
if (buttonIdx !== -1) {
    let callEnd = kpSub.indexOf("},void 0,!1", buttonIdx);
    if (callEnd !== -1) {
        let originalCall = kpSub.substring(buttonIdx, callEnd + 11);
        let newCall = originalCall.replace(buttonTarget, buttonReplacement);
        newCall = newCall.replace("},void 0,!1", "}," + "em" + ",!1");
        kpSub = kpSub.replace(originalCall, newCall);
        console.log("Patched button key:em");
    } else {
        console.log("Could not find end of button call");
    }
} else {
    console.log("Could not find button target");
}

// Fix 2: The div with key:item.id
let divTarget = `t.jsxDEV("div",{                      key:item.id,                      className:"p-3 rounded-2xl border border-stone-200 bg-white",`;
let divReplacement = `t.jsxDEV("div",{                      className:"p-3 rounded-2xl border border-stone-200 bg-white",`;

let divIdx = kpSub.indexOf(`t.jsxDEV("div",{                      key:item.id,`);
if (divIdx !== -1) {
    let callEnd = kpSub.indexOf("},void 0,!1", divIdx);
    if (callEnd !== -1) {
        let originalCall = kpSub.substring(divIdx, callEnd + 11);
        let newCall = originalCall.replace(`key:item.id,                      `, "");
        newCall = newCall.replace("},void 0,!1", "}," + "item.id" + ",!1");
        kpSub = kpSub.replace(originalCall, newCall);
        console.log("Patched div key:item.id");
    } else {
        console.log("Could not find end of div call");
    }
} else {
    console.log("Could not find div target");
}

// Are there any other missing keys?
// Remember the map renders that were missing keys:
// 1. group relative flex flex-col justify-between p-3
// 2. group relative flex flex-col bg-white rounded-3xl
// 3. py-3.5 flex items-center justify-between gap-3

let map1 = `t.jsxDEV("div",{                 className:\`group relative flex flex-col justify-between p-3`;
let m1Idx = kpSub.indexOf(map1);
if (m1Idx !== -1) {
    let end1 = kpSub.indexOf("},void 0,!1", m1Idx);
    if (end1 !== -1) {
        let orig = kpSub.substring(m1Idx, end1 + 11);
        let newC = orig.replace("},void 0,!1", "},item.id,!1");
        kpSub = kpSub.replace(orig, newC);
        console.log("Patched missing key 1");
    }
}

let map2 = `t.jsxDEV("div",{             className:\`group relative flex flex-col bg-white rounded-3xl`;
let m2Idx = kpSub.indexOf(map2);
if (m2Idx !== -1) {
    let end2 = kpSub.indexOf("},void 0,!1", m2Idx);
    if (end2 !== -1) {
        let orig = kpSub.substring(m2Idx, end2 + 11);
        let newC = orig.replace("},void 0,!1", "},item.id,!1");
        kpSub = kpSub.replace(orig, newC);
        console.log("Patched missing key 2");
    }
}

let map3 = `t.jsxDEV("div",{               className:"py-3.5 flex items-center justify-between gap-3",`;
let m3Idx = kpSub.indexOf(map3);
if (m3Idx !== -1) {
    let end3 = kpSub.indexOf("},void 0,!1", m3Idx);
    if (end3 !== -1) {
        let orig = kpSub.substring(m3Idx, end3 + 11);
        let newC = orig.replace("},void 0,!1", "},item.id,!1");
        kpSub = kpSub.replace(orig, newC);
        console.log("Patched missing key 3");
    }
}

b = b.substring(0, startIdx) + kpSub + b.substring(endIdx);
fs.writeFileSync("assets/index-DvHwwmCa.js", b);
console.log("Done patching KP");
