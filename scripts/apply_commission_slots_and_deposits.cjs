const fs = require('fs');
const path = require('path');

const bundlePath = path.join(process.cwd(), 'assets/index-DvHwwmCa.js');
let code = fs.readFileSync(bundlePath, 'utf8');

console.log("Read bundle, length:", code.length);

// 1. In BJ (AppProvider), declare commission state
const bjStateTarget = `[Re,ft]=C.useState(()=>{const v=localStorage.getItem("hc_auto_restock_minutes");return v!==null&&!isNaN(Number(v))?Number(v):10}),Ve=v=>{ft(v),localStorage.setItem("hc_auto_restock_minutes",v.toString())}`;

const bjStateReplacement = `[Re,ft]=C.useState(()=>{const v=localStorage.getItem("hc_auto_restock_minutes");return v!==null&&!isNaN(Number(v))?Number(v):10}),Ve=v=>{ft(v),localStorage.setItem("hc_auto_restock_minutes",v.toString())},[maxCommissionSlots,setMaxCommissionSlotsState]=C.useState(()=>{const v=localStorage.getItem("hc_max_commission_slots");return v!==null&&!isNaN(Number(v))?Number(v):10}),setMaxCommissionSlots=v=>{const n=Math.max(1,typeof v==="function"?v(maxCommissionSlots):Number(v)||10);setMaxCommissionSlotsState(n);try{localStorage.setItem("hc_max_commission_slots",n.toString());_n("settings","studioConfig",{maxCommissionSlots:n});_n("appSettings","general",{maxCommissionSlots:n})}catch(e){}},[acceptingCommissions,setAcceptingCommissionsState]=C.useState(()=>localStorage.getItem("hc_accepting_commissions")!=="false"),setAcceptingCommissions=v=>{const b=typeof v==="function"?v(acceptingCommissions):Boolean(v);setAcceptingCommissionsState(b);try{localStorage.setItem("hc_accepting_commissions",b.toString());_n("settings","studioConfig",{acceptingCommissions:b});_n("appSettings","general",{acceptingCommissions:b})}catch(e){}},[commissionDepositPercent,setCommissionDepositPercentState]=C.useState(()=>{const v=localStorage.getItem("hc_commission_deposit_percent");return v!==null&&!isNaN(Number(v))?Number(v):50}),setCommissionDepositPercent=v=>{const n=Math.max(0,Math.min(100,typeof v==="function"?v(commissionDepositPercent):Number(v)||50));setCommissionDepositPercentState(n);try{localStorage.setItem("hc_commission_deposit_percent",n.toString());_n("settings","studioConfig",{commissionDepositPercent:n});_n("appSettings","general",{commissionDepositPercent:n})}catch(e){}}`;

if (!code.includes(bjStateTarget)) {
  console.error("FATAL: bjStateTarget not found!");
  process.exit(1);
}
code = code.replace(bjStateTarget, bjStateReplacement);
console.log("✓ Applied BJ commission state");

// 2. In BJ (AppProvider), pass state into window.__appContext and QR.Provider value
const appContextTarget = `window.__updateAppMarket = Fe;  window.__updateAppOrder = Xo;} catch(e) {}`;
const appContextReplacement = `window.__updateAppMarket = Fe;  window.__updateAppOrder = Xo;  window.__appContext.maxCommissionSlots = maxCommissionSlots;  window.__appContext.setMaxCommissionSlots = setMaxCommissionSlots;  window.__appContext.acceptingCommissions = acceptingCommissions;  window.__appContext.setAcceptingCommissions = setAcceptingCommissions;  window.__appContext.commissionDepositPercent = commissionDepositPercent;  window.__appContext.setCommissionDepositPercent = setCommissionDepositPercent;} catch(e) {}`;

if (!code.includes(appContextTarget)) {
  console.error("FATAL: appContextTarget not found!");
  process.exit(1);
}
code = code.replace(appContextTarget, appContextReplacement);
console.log("✓ Attached to window.__appContext");

const qrProviderTarget = `return t.jsxDEV(QR.Provider,{value:{materials:qt,recipes:Xt,orders:Pt,`;
const qrProviderReplacement = `return t.jsxDEV(QR.Provider,{value:{maxCommissionSlots,setMaxCommissionSlots,acceptingCommissions,setAcceptingCommissions,commissionDepositPercent,setCommissionDepositPercent,materials:qt,recipes:Xt,orders:Pt,`;

if (!code.includes(qrProviderTarget)) {
  console.error("FATAL: qrProviderTarget not found!");
  process.exit(1);
}
code = code.replace(qrProviderTarget, qrProviderReplacement);
console.log("✓ Passed to QR.Provider value");

fs.writeFileSync(bundlePath, code);
console.log("Step 1 written successfully. Bundle length:", code.length);
