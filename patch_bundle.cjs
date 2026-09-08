const fs = require("fs");
let bundle = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

// We need to replace the old status block with the new one
const oldStatusBlock = `V==="Paid & Complete"&&se.customerContact&&se.customerContact.includes("@")&&fa(v,{isReceipt:!0}).then(he=>{he.success&&Xo(v,{receiptEmailSent:!0,receiptSentAt:new Date().toISOString()})}),V==="Paid & Complete"&&setTimeout(async()=>{try{const un=Xt.find(Ns=>Ns.id===se.recipeId),ys=qt.find(Ns=>Ns.id===se.recipeId||Ns.name===se.recipeId),Ut=d4(se,un,ys,Ft,qt);await fetch("/api/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({to:Ut.to,subject:Ut.subject,body:Ut.text,html:Ut.html})});}catch(e){}},1000)`;
const newStatusBlock = `V==="Paid & Complete"&&!se.receiptEmailSent&&se.customerContact&&se.customerContact.includes("@")&&fa(v,{isReceipt:!0}).then(he=>{he.success&&Xo(v,{receiptEmailSent:!0,receiptSentAt:new Date().toISOString()})}),V==="Paid & Complete"&&!se.ownerEmailSent&&setTimeout(async()=>{try{const un=Xt.find(Ns=>Ns.id===se.recipeId),ys=qt.find(Ns=>Ns.id===se.recipeId||Ns.name===se.recipeId),Ut=d4(se,un,ys,Ft,qt);await fetch("/api/email/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({to:Ut.to,subject:Ut.subject,body:Ut.text,html:Ut.html,orderId:v,emailType:"owner_payment_notification"})}).then(()=>Xo(v,{ownerEmailSent:!0,ownerSentAt:new Date().toISOString()}));}catch(e){}},1000)`;

if (bundle.includes(oldStatusBlock)) {
  bundle = bundle.replace(oldStatusBlock, newStatusBlock);
  console.log("Patched status block in bundle");
} else {
  console.log("oldStatusBlock not found");
}

const oldEmailBlock = `De=Oe.customerEmail||(Oe.customerContact&&Oe.customerContact.includes("@")?Oe.customerContact.trim():"");const isOrderPaid=(Oe.status==="Paid & Complete"||Oe.status==="Completed"||Oe.paymentStatus==="paid"||Oe.isPaid===!0)&&!Oe.isPendingPayment&&!Oe.checkoutHoldStatus&&!Oe.isCheckoutHold&&Oe.status!=="Unpaid"&&Oe.status!=="Pending";return isOrderPaid&&(De&&setTimeout(async()=>{const un=Xt.find(Ut=>Ut.id===Oe.recipeId),ys=qt.find(Ut=>Ut.id===Oe.recipeId||Ut.name===Oe.recipeId);if(Oe.isReservation){const Ut=p4(Oe,un,ys);await tt({to:De,subject:Ut.subject,body:Ut.text,html:Ut.html},"Customer Reservation Email")}else if(Oe.status==="Delayed"){const Ut=(un==null?void 0:un.name)||(ys==null?void 0:ys.name)||"Handcrafted Bag",Ns=\`⚠️ [H&C] Delay Update: Your Handcrafted \${Ut} (#\${Oe.id.slice(-6).toUpperCase()})\`,Mn=k.replace(/\\{\\{customerName\\}\\}/g,Oe.customerName||"there").replace(/\\{\\{recipeName\\}\\}/g,Ut).replace(/\\{\\{yarnColor\\}\\}/g,Oe.yarnColorName||"Custom Selection").replace(/\\{\\{orderId\\}\\}/g,Oe.id.slice(-6).toUpperCase()),Kr=cb(Mn);await tt({to:De,subject:Ns,body:Mn,html:Kr},"Customer Delay Update Email")}else{const Ut=cJ(Oe,un,ys);await tt({to:De,subject:Ut.subject,body:Ut.text,html:Ut.html},"Customer Confirmation Email")}},500),setTimeout(async()=>{const un=Xt.find(Ns=>Ns.id===Oe.recipeId),ys=qt.find(Ns=>Ns.id===Oe.recipeId||Ns.name===Oe.recipeId),Ut=d4(Oe,un,ys,Ft,qt);await tt({to:Ut.to,subject:Ut.subject,body:Ut.text,html:Ut.html},"Owner Notification Email")},1800)),Oe`;
const newEmailBlock = `De=Oe.customerEmail||(Oe.customerContact&&Oe.customerContact.includes("@")?Oe.customerContact.trim():"");const isOrderPaid=(Oe.status==="Paid & Complete"||Oe.status==="Completed"||Oe.paymentStatus==="paid"||Oe.isPaid===!0)&&!Oe.isPendingPayment&&!Oe.checkoutHoldStatus&&!Oe.isCheckoutHold&&Oe.status!=="Unpaid"&&Oe.status!=="Pending";return isOrderPaid&&!Oe.customerConfirmationEmailSent&&(De&&setTimeout(async()=>{const un=Xt.find(Ut=>Ut.id===Oe.recipeId),ys=qt.find(Ut=>Ut.id===Oe.recipeId||Ut.name===Oe.recipeId);if(Oe.isReservation){const Ut=p4(Oe,un,ys);await tt({to:De,subject:Ut.subject,body:Ut.text,html:Ut.html,orderId:Oe.id,emailType:"customer_reservation"},"Customer Reservation Email")}else if(Oe.status==="Delayed"){const Ut=(un==null?void 0:un.name)||(ys==null?void 0:ys.name)||"Handcrafted Bag",Ns=\`⚠️ [H&C] Delay Update: Your Handcrafted \${Ut} (#\${Oe.id.slice(-6).toUpperCase()})\`,Mn=k.replace(/\\{\\{customerName\\}\\}/g,Oe.customerName||"there").replace(/\\{\\{recipeName\\}\\}/g,Ut).replace(/\\{\\{yarnColor\\}\\}/g,Oe.yarnColorName||"Custom Selection").replace(/\\{\\{orderId\\}\\}/g,Oe.id.slice(-6).toUpperCase()),Kr=cb(Mn);await tt({to:De,subject:Ns,body:Mn,html:Kr,orderId:Oe.id,emailType:"customer_delay"},"Customer Delay Update Email")}else{const Ut=cJ(Oe,un,ys);await tt({to:De,subject:Ut.subject,body:Ut.text,html:Ut.html,orderId:Oe.id,emailType:"customer_confirmation"},"Customer Confirmation Email")} _n("orders",Oe.id,{customerConfirmationEmailSent:!0,customerConfirmationSentAt:new Date().toISOString()})},500),!Oe.ownerConfirmationEmailSent&&setTimeout(async()=>{const un=Xt.find(Ns=>Ns.id===Oe.recipeId),ys=qt.find(Ns=>Ns.id===Oe.recipeId||Ns.name===Oe.recipeId),Ut=d4(Oe,un,ys,Ft,qt);await tt({to:Ut.to,subject:Ut.subject,body:Ut.text,html:Ut.html,orderId:Oe.id,emailType:"owner_confirmation"},"Owner Notification Email"); _n("orders",Oe.id,{ownerConfirmationEmailSent:!0,ownerConfirmationSentAt:new Date().toISOString()})},1800)),Oe`;

if (bundle.includes(oldEmailBlock)) {
  bundle = bundle.replace(oldEmailBlock, newEmailBlock);
  console.log("Patched email block in bundle");
} else {
  console.log("oldEmailBlock not found in bundle");
  // The bundle might have been manually patched in the previous turn! 
  // Let me check if the original block without duplicates is there.
}

fs.writeFileSync("assets/index-DvHwwmCa.js", bundle);

const oldDonationButtons = `C.createElement("button",{type:"button",onClick:printTicket,className:"px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"},"🖨️ Print Ticket / PDF")`;

const newDonationButtons = `C.createElement("button",{type:"button",onClick:()=>{
  const email = prompt("Enter bookkeeping email to send donation receipt:");
  if (email) {
    const text=\`HOOK & CHAIN - IN-KIND DONATION & TAX WRITE-OFF TICKET\\nTicket ID: \${n.ticketId||"DON-"+Date.now().toString().slice(-6)}\\nDate: \${new Date(n.date||Date.now()).toLocaleString()}\\nEvent: \${n.marketName||"Market / Convention"}\\nDonated Item: \${n.quantity||1}x \${n.bagName} (\${n.colorway||"N/A"})\\nFair Market Value: $\${Number(n.fairMarketValue||0).toFixed(2)}\\nPurpose: \${n.purpose||"Bingo Prize / Convention"}\\nRecipient: \${n.recipient||"Event Winner / Organization"}\\nDonor: Hook & Chain (Robert Avalos)\\nInventory: Decremented\\n\\nNote: Under IRS guidelines (Schedule C / Section 170), items donated for bingo prizes, convention raffles, or charity may be recorded at Fair Market Value or Cost of Goods Sold.\`;
    fetch("/api/email/send", {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({to:email,subject:"Donation Tax Receipt - "+(n.bagName||"Bag"),body:text})
    }).then(()=>alert("✓ Tax ticket emailed successfully!")).catch(()=>alert("Failed to send email."));
  }
},className:"px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"},"✉️ Email to Bookkeeping"),` + oldDonationButtons;

if (bundle.includes(oldDonationButtons)) {
  bundle = bundle.replace(oldDonationButtons, newDonationButtons);
  console.log("Patched donation buttons");
} else {
  console.log("oldDonationButtons not found");
}

const oldPosBtn = `t.jsxDEV("button",{
              type:"button",
              onClick:()=>O(true),
              className:"px-3.5 py-2 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer",
              children:[
                t.jsxDEV(qr,{size:15}),
                t.jsxDEV("span",{className:"hidden sm:inline",children:"Custom Sale"}),
                t.jsxDEV("span",{className:"sm:hidden",children:"Custom"})
              ]
            })`;

const newPosBtn = `t.jsxDEV("button",{
              type:"button",
              onClick:()=>e(isStudioMode ? "ready-made" : "market-mode"),
              className:"px-3.5 py-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer",
              children:[
                t.jsxDEV(qr,{size:15}),
                t.jsxDEV("span",{className:"hidden sm:inline",children:"Edit Items"}),
                t.jsxDEV("span",{className:"sm:hidden",children:"Edit"})
              ]
            }),` + oldPosBtn;

if (bundle.includes(oldPosBtn)) {
  bundle = bundle.replace(oldPosBtn, newPosBtn);
  console.log("Patched POS Edit buttons");
} else {
  console.log("oldPosBtn not found");
}

fs.writeFileSync("assets/index-DvHwwmCa.js", bundle);
