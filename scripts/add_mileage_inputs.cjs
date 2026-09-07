const fs = require("fs");
let js = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let target = `B.category === "utilities"
               ? el("div", { className: "grid grid-cols-2 gap-2" },`;
if (!js.includes(target)) {
  target = `B.category === "utilities" ? el("div", { className: "grid grid-cols-2 gap-2" },`;
  if (!js.includes(target)) {
    target = `B.category==="utilities"?el("div",{className:"grid grid-cols-2 gap-2"}`;
  }
}

// Find exactly how it's formatted
let utilityStr = js.match(/B\.category\s*===\s*"utilities"\s*\?\s*el\("div",\s*\{\s*className:\s*"grid grid-cols-2 gap-2"\s*\},/);

if (utilityStr) {
  let replacement = `B.category === "mileage" ? el("div", { className: "grid grid-cols-2 gap-2" }, el("div", null, el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Miles Driven"), el("input", { type: "number", step: "0.1", min: "0.1", required: true, value: B.totalBill, onChange: te => { const miles = te.target.value; const amt = miles ? (parseFloat(miles) * 0.67).toFixed(2) : ""; E({ ...B, totalBill: miles, amount: amt }); }, placeholder: "0.0", className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900" }) ), el("div", null, el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Deduction ($)"), el("input", { type: "text", readOnly: true, value: B.amount ? "$" + B.amount : "", className: "w-full px-3 py-2 bg-stone-100 border border-stone-200 rounded-lg text-sm font-bold text-stone-600 focus:outline-none" }) ) ) : ` + utilityStr[0];

  js = js.replace(utilityStr[0], replacement);
  console.log("Replaced mileage inputs");
} else {
  console.log("Could not find utilityStr");
}

let extraTextTarget = `B.category === "utilities" && B.totalBill && el("div", { className: "bg-emerald-50 text-emerald-800 p-3 rounded-lg text-xs font-medium flex justify-between items-center border border-emerald-100" },`;
let extraTextReplace = `B.category === "mileage" && B.totalBill ? el("div", { className: "bg-emerald-50 text-emerald-800 p-3 rounded-lg text-xs font-medium flex justify-between items-center border border-emerald-100" }, el("span", null, "Standard IRS Rate (67¢/mile):"), el("span", { className: "font-bold text-sm" }, "$" + B.amount)) : ` + extraTextTarget;
if (js.includes(extraTextTarget)) {
  js = js.replace(extraTextTarget, extraTextReplace);
  console.log("Replaced extra mileage info");
}

let extraDescTarget = `placeholder: "e.g. Studio Rent, Electric Bill, Canva Pro Subscription, Cotton Yarn",`;
let extraDescReplace = `placeholder: B.category === "mileage" ? "e.g. Trip to post office, Craft market travel" : "e.g. Studio Rent, Electric Bill, Canva Pro Subscription, Cotton Yarn",`;
if (js.includes(extraDescTarget)) {
  js = js.replace(extraDescTarget, extraDescReplace);
  console.log("Replaced extra desc target");
}

fs.writeFileSync("assets/index-DvHwwmCa.js", js);
