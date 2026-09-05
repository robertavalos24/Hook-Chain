const fs = require('fs');

let bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

// 1. Fix KP return statement
const kpReturnTarget = 'l?Math.max(0,A-bt):0;return t.jsxDEV("div",{className:`min-h-screen transition-colors duration-200 ${B?';
const kpReturnReplace = 'l?Math.max(0,A-bt):0;return C.createElement(C.Fragment,null,t.jsxDEV("div",{className:`min-h-screen transition-colors duration-200 ${B?';

const kpEndTarget = 'lineNumber:276,columnNumber:5},this),C.createElement(DonationTicketModal,{ticket:activeTaxTicket,onClose:()=>setActiveTaxTicket(null)})}';
const kpEndReplace = 'lineNumber:276,columnNumber:5},this),C.createElement(DonationTicketModal,{ticket:activeTaxTicket,onClose:()=>setActiveTaxTicket(null)}))}';

if (!bundle.includes(kpReturnTarget)) {
  console.error('kpReturnTarget NOT found!');
  process.exit(1);
}
if (!bundle.includes(kpEndTarget)) {
  console.error('kpEndTarget NOT found!');
  process.exit(1);
}

bundle = bundle.replace(kpReturnTarget, kpReturnReplace);
bundle = bundle.replace(kpEndTarget, kpEndReplace);

// 2. Fix Tse return statement
const tseReturnTarget = 'vember","December"];return X==="market-mode"?t.jsxDEV(KP,{onExit:()=>J("list"),onNavigate:n,selectedMarketId:Y},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx"';
const tseReturnReplace = 'vember","December"];return C.createElement(C.Fragment,null,X==="market-mode"?t.jsxDEV(KP,{onExit:()=>J("list"),onNavigate:n,selectedMarketId:Y},void 0,!1,{fileName:"/app/applet/src/components/MarketTracker.tsx"';

const tseEndTarget = 'lineNumber:430,columnNumber:5},this),C.createElement(DonationTicketModal,{ticket:activeTaxTicket,onClose:()=>setActiveTaxTicket(null)})}function _se(';
const tseEndReplace = 'lineNumber:430,columnNumber:5},this),C.createElement(DonationTicketModal,{ticket:activeTaxTicket,onClose:()=>setActiveTaxTicket(null)}))}function _se(';

if (!bundle.includes(tseReturnTarget)) {
  console.error('tseReturnTarget NOT found!');
  process.exit(1);
}
if (!bundle.includes(tseEndTarget)) {
  console.error('tseEndTarget NOT found!');
  process.exit(1);
}

bundle = bundle.replace(tseReturnTarget, tseReturnReplace);
bundle = bundle.replace(tseEndTarget, tseEndReplace);

// 3. In Tse xe function, trigger setActiveTaxTicket when recording a DONATION
const tseXeTarget = 'note:At==="DONATION"?(`[TAX WRITE-OFF DONATION] Event: ${(z==null?void 0:z.name)||"Market"}. Fair Market Value: ${Number($e||65).toFixed(2)}. In-kind business donation ticket. `+(Ss.trim()||"")).trim():(Ss.trim()||void 0)});bt(!1),';
const tseXeReplace = 'note:At==="DONATION"?(`[TAX WRITE-OFF DONATION] Event: ${(z==null?void 0:z.name)||"Market"}. Fair Market Value: ${Number($e||65).toFixed(2)}. In-kind business donation ticket. `+(Ss.trim()||"")).trim():(Ss.trim()||void 0)});bt(!1),At==="DONATION"&&setActiveTaxTicket({ticketId:(Bt&&Bt.orderCreated&&Bt.orderCreated.id)?("DON-"+Bt.orderCreated.id.slice(-6).toUpperCase()):("DON-"+Date.now().toString().slice(-6)),marketName:(z==null?void 0:z.name)||"Market / Event",bagName:Ft.trim(),fairMarketValue:Number($e)||65,quantity:Math.max(1,Number(Wt)||1),purpose:"Convention / Bingo Prize Donation",recipient:ts.trim()||"Event Winner / Organization",date:new Date().toISOString()}),';

if (!bundle.includes(tseXeTarget)) {
  console.error('tseXeTarget NOT found!');
  process.exit(1);
}
bundle = bundle.replace(tseXeTarget, tseXeReplace);

fs.writeFileSync('assets/index-DvHwwmCa.js', bundle, 'utf8');
console.log('Successfully patched assets/index-DvHwwmCa.js!');
