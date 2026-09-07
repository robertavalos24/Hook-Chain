const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

// 1. Check for email suppression on unpaid/unfinalized orders in addOrder (Ka)
const emailTarget = 'De=Oe.customerEmail||(Oe.customerContact&&Oe.customerContact.includes("@")?Oe.customerContact.trim():"");return De&&setTimeout';
const emailIdx = bundle.indexOf(emailTarget);
if (emailIdx !== -1) {
  console.log("Found email dispatch in addOrder at index:", emailIdx);
  // Find where the owner notification ends: "Owner Notification Email")},1800),Oe"
  const endPattern = '"Owner Notification Email")},1800),Oe';
  const endIdx = bundle.indexOf(endPattern, emailIdx);
  if (endIdx !== -1) {
    const fullEndIdx = endIdx + endPattern.length;
    const originalEmailBlock = bundle.substring(emailIdx, fullEndIdx);
    console.log("Original email block length:", originalEmailBlock.length);

    // Replacement that checks if order is paid before sending emails:
    // If not paid, do NOT schedule customer confirmation or owner notification!
    const updatedEmailBlock = `De=Oe.customerEmail||(Oe.customerContact&&Oe.customerContact.includes("@")?Oe.customerContact.trim():"");const isOrderPaid=(Oe.status==="Paid & Complete"||Oe.status==="Completed"||Oe.paymentStatus==="paid"||Oe.isPaid===!0)&&!Oe.isPendingPayment&&!Oe.checkoutHoldStatus&&!Oe.isCheckoutHold&&Oe.status!=="Unpaid"&&Oe.status!=="Pending";return isOrderPaid&&(De&&setTimeout(async()=>{const un=Xt.find(Ut=>Ut.id===Oe.recipeId),ys=qt.find(Ut=>Ut.id===Oe.recipeId||Ut.name===Oe.recipeId);if(Oe.isReservation){const Ut=p4(Oe,un,ys);await tt({to:De,subject:Ut.subject,body:Ut.text,html:Ut.html},"Customer Reservation Email")}else if(Oe.status==="Delayed"){const Ut=(un==null?void 0:un.name)||(ys==null?void 0:ys.name)||"Handcrafted Bag",Ns=\`⚠️ [H&C] Delay Update: Your Handcrafted \${Ut} (#\${Oe.id.slice(-6).toUpperCase()})\`,Mn=k.replace(/\\{\\{customerName\\}\\}/g,Oe.customerName||"there").replace(/\\{\\{recipeName\\}\\}/g,Ut).replace(/\\{\\{yarnColor\\}\\}/g,Oe.yarnColorName||"Custom Selection").replace(/\\{\\{orderId\\}\\}/g,Oe.id.slice(-6).toUpperCase()),Kr=cb(Mn);await tt({to:De,subject:Ns,body:Mn,html:Kr},"Customer Delay Update Email")}else{const Ut=cJ(Oe,un,ys);await tt({to:De,subject:Ut.subject,body:Ut.text,html:Ut.html},"Customer Confirmation Email")}},500),setTimeout(async()=>{const un=Xt.find(Ns=>Ns.id===Oe.recipeId),ys=qt.find(Ns=>Ns.id===Oe.recipeId||Ns.name===Oe.recipeId),Ut=d4(Oe,un,ys,Ft,qt);await tt({to:Ut.to,subject:Ut.subject,body:Ut.text,html:Ut.html},"Owner Notification Email")},1800)),Oe`;

    bundle = bundle.substring(0, emailIdx) + updatedEmailBlock + bundle.substring(fullEndIdx);
    console.log("Successfully patched addOrder email suppression!");
  }
} else {
  console.log("Email dispatch target already patched or not found.");
}

// 2. Also ensure that in updateOrderStatus (Bc), when status moves to "Paid & Complete",
// the owner gets notified if they haven't yet received payment notification:
const statusTarget = 'V==="Paid & Complete"&&se.customerContact&&se.customerContact.includes("@")&&fa(v,{isReceipt:!0}).then(he=>{he.success&&Xo(v,{receiptEmailSent:!0,receiptSentAt:new Date().toISOString()})})';
const statusIdx = bundle.indexOf(statusTarget);
if (statusIdx !== -1) {
  console.log("Found updateOrderStatus receipt trigger at index:", statusIdx);
  const updatedStatusBlock = `V==="Paid & Complete"&&!se.receiptEmailSent&&se.customerContact&&se.customerContact.includes("@")&&fa(v,{isReceipt:!0}).then(he=>{he.success&&Xo(v,{receiptEmailSent:!0,receiptSentAt:new Date().toISOString()})}),V==="Paid & Complete"&&!se.ownerEmailSent&&setTimeout(async()=>{try{const un=Xt.find(Ns=>Ns.id===se.recipeId),ys=qt.find(Ns=>Ns.id===se.recipeId||Ns.name===se.recipeId),Ut=d4(se,un,ys,Ft,qt);await fetch("/api/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({to:Ut.to,subject:Ut.subject,body:Ut.text,html:Ut.html,orderId:v,emailType:"owner_payment_notification"})}).then(()=>Xo(v,{ownerEmailSent:!0,ownerSentAt:new Date().toISOString()}));}catch(e){}},1000)`;
  bundle = bundle.substring(0, statusIdx) + updatedStatusBlock + bundle.substring(statusIdx + statusTarget.length);
  console.log("Successfully patched updateOrderStatus owner notification on payment completion!");
}

// 3. Inject Camera Scanner, Square Modal, and Modern KP into bundle
const camCode = fs.readFileSync(path.join(__dirname, "camera_scanner.js"), "utf8");
const sqCode = fs.readFileSync(path.join(__dirname, "square_modal.js"), "utf8");
const kpCode = fs.readFileSync(path.join(__dirname, "modern_kp.js"), "utf8");

const camIdx = bundle.indexOf("function CameraQRScannerModal(");
if (camIdx === -1) {
  console.error("CameraQRScannerModal not found in bundle!");
  process.exit(1);
}

const tseIdx = bundle.indexOf("function Tse(");
if (tseIdx === -1) {
  console.error("function Tse( not found in bundle!");
  process.exit(1);
}

console.log(`Replacing from ${camIdx} to ${tseIdx}...`);
const newBundle = bundle.substring(0, camIdx) + camCode + "\n" + sqCode + "\n" + kpCode + "\n" + bundle.substring(tseIdx);
fs.writeFileSync(bundlePath, newBundle, "utf8");
console.log("Successfully injected camera scanner, square modal, and modern KP into bundle!");
