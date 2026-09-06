const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

// We need to update MarketTagsModal to accept `recipes` and use `U0`
const oldModalTarget = `function MarketTagsModal({ materials, selectedIds, isOpen, onClose }) {`;
const newModalTarget = `function MarketTagsModal({ materials, recipes, selectedIds, isOpen, onClose }) {`;

// And update the invocation:
const oldInvoke = `isPrintTagsOpen && t.jsxDEV(MarketTagsModal, { materials: n, selectedIds: selectedTags, isOpen: isPrintTagsOpen, onClose: ()=>setIsPrintTagsOpen(!1) })`;
const newInvoke = `isPrintTagsOpen && t.jsxDEV(MarketTagsModal, { materials: n, recipes: e, selectedIds: selectedTags, isOpen: isPrintTagsOpen, onClose: ()=>setIsPrintTagsOpen(!1) })`;

// And update the price display:
const oldPrice = `children: "$" + Number(item.unitCost || 0).toFixed(2)`;
const newPrice = `children: "$" + Number(U0(item, recipes, materials).retailPrice || 0).toFixed(2)`;

if (bundle.includes(oldModalTarget)) {
    bundle = bundle.replace(oldModalTarget, newModalTarget);
    bundle = bundle.replace(oldInvoke, newInvoke);
    bundle = bundle.replace(oldPrice, newPrice);
    fs.writeFileSync(bundlePath, bundle);
    console.log("Updated MarketTagsModal to use U0 and recipes.");
} else {
    console.error("Could not find MarketTagsModal to update.");
}
