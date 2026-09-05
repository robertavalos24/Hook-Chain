const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

// In ha (Order Card)
const haTarget = `j.status==="Placed"&&t.jsxDEV("span",{className:"text-[9px] font-bold text-emerald-700 bg-emerald-100/90 px-1 py-0.5 rounded border border-emerald-200 uppercase tracking-wider shrink-0",children:"New"},void 0,!1,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:838,columnNumber:17},this),`;

const haReplacement = haTarget + `
(j.isDeposit || j.depositPaid || (j.balanceDue > 0)) && t.jsxDEV("div",{className:"flex items-center gap-1 flex-wrap mt-1",children:[
  (j.depositPaid || j.isDeposit) && t.jsxDEV("span",{className:"text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-200 uppercase tracking-wider",children:["Deposit: $", Number(j.depositAmount || 0).toFixed(0), " Paid"]}),
  j.balanceDue > 0 && t.jsxDEV("span",{className:"text-[9px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 uppercase tracking-wider",children:["Balance Due: $", Number(j.balanceDue).toFixed(0)]}),
  j.balanceDue > 0 && t.jsxDEV("button",{
    type:"button",
    onClick:()=>{
      const bal = Number(j.balanceDue || 0);
      const tender = prompt("Collect Remaining Balance of $" + bal.toFixed(2) + " for " + j.customerName + "\\n\\nEnter Payment Tender (CASH / SQUARE / CARD):", "SQUARE");
      if (!tender) return;
      const updNotes = ((j.notes || "") + "\\n[BALANCE COLLECTED: $" + bal.toFixed(2) + " via " + tender.toUpperCase() + " on " + new Date().toLocaleDateString() + "]").trim();
      if (window.__updateAppOrder) {
        window.__updateAppOrder(j.id, {
          balanceDue: 0,
          balancePaid: true,
          status: "Completed",
          notes: updNotes
        });
        alert("✓ Collected $" + bal.toFixed(2) + " balance! Order marked as Completed.");
      }
    },
    className:"ml-1 px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[9px] cursor-pointer shadow-2xs",
    children:["Collect $" + Number(j.balanceDue).toFixed(0)]
  })
]}),`;

if (bundle.includes(haTarget)) {
  bundle = bundle.replace(haTarget, haReplacement);
  console.log("Applied Deposit & Balance indicators to ha (Order Card)!");
} else {
  console.warn("Could not find haTarget");
}

// In On (Order Table Row)
const onTarget = `j.status==="Placed"&&t.jsxDEV("span",{className:"inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-1.5 py-0.5 rounded border border-emerald-200 uppercase tracking-wider",children:"New"},void 0,!1,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1260,columnNumber:37},this)`;

const onReplacement = onTarget + `,
(j.isDeposit || j.depositPaid || (j.balanceDue > 0)) && t.jsxDEV("div",{className:"flex items-center gap-1 flex-wrap mt-0.5",children:[
  (j.depositPaid || j.isDeposit) && t.jsxDEV("span",{className:"text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-200 uppercase tracking-wider",children:["Deposit: $", Number(j.depositAmount || 0).toFixed(0)]}),
  j.balanceDue > 0 && t.jsxDEV("span",{className:"text-[9px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 uppercase tracking-wider",children:["Bal: $", Number(j.balanceDue).toFixed(0)]}),
  j.balanceDue > 0 && t.jsxDEV("button",{
    type:"button",
    onClick:()=>{
      const bal = Number(j.balanceDue || 0);
      const tender = prompt("Collect Remaining Balance of $" + bal.toFixed(2) + " for " + j.customerName + "\\n\\nEnter Payment Tender (CASH / SQUARE / CARD):", "SQUARE");
      if (!tender) return;
      const updNotes = ((j.notes || "") + "\\n[BALANCE COLLECTED: $" + bal.toFixed(2) + " via " + tender.toUpperCase() + " on " + new Date().toLocaleDateString() + "]").trim();
      if (window.__updateAppOrder) {
        window.__updateAppOrder(j.id, {
          balanceDue: 0,
          balancePaid: true,
          status: "Completed",
          notes: updNotes
        });
        alert("✓ Collected $" + bal.toFixed(2) + " balance! Order marked as Completed.");
      }
    },
    className:"px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[9px] cursor-pointer shadow-2xs",
    children:["Collect $" + Number(j.balanceDue).toFixed(0)]
  })
]})`;

if (bundle.includes(onTarget)) {
  bundle = bundle.replace(onTarget, onReplacement);
  console.log("Applied Deposit & Balance indicators to On (Order Table Row)!");
} else {
  console.warn("Could not find onTarget");
}

fs.writeFileSync(bundlePath, bundle, "utf8");
console.log("Finished updating Orders in bundle!");
