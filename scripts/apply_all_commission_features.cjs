const fs = require('fs');
const path = require('path');

const bundlePath = path.join(process.cwd(), 'assets/index-DvHwwmCa.js');
let code = fs.readFileSync(bundlePath, 'utf8');
console.log("Original bundle length:", code.length);

function replaceUnique(target, replacement, description) {
  const count = code.split(target).length - 1;
  if (count !== 1) {
    throw new Error(`Replacement failed for [${description}]: expected 1 occurrence, found ${count}`);
  }
  code = code.replace(target, replacement);
  console.log(`✓ Applied: ${description}`);
}

// ----------------------------------------------------------------------
// 1. AppProvider (BJ): Add maxCommissionSlots, acceptingCommissions, commissionDepositPercent
// ----------------------------------------------------------------------
const bjStateTarget = `[Re,ft]=C.useState(()=>{const v=localStorage.getItem("hc_auto_restock_minutes");return v!==null&&!isNaN(Number(v))?Number(v):10}),Ve=v=>{ft(v),localStorage.setItem("hc_auto_restock_minutes",v.toString())}`;

const bjStateReplacement = `[Re,ft]=C.useState(()=>{const v=localStorage.getItem("hc_auto_restock_minutes");return v!==null&&!isNaN(Number(v))?Number(v):10}),Ve=v=>{ft(v),localStorage.setItem("hc_auto_restock_minutes",v.toString())},[maxCommissionSlots,setMaxCommissionSlotsState]=C.useState(()=>{const v=localStorage.getItem("hc_max_commission_slots");return v!==null&&!isNaN(Number(v))?Number(v):10}),setMaxCommissionSlots=v=>{const n=Math.max(1,typeof v==="function"?v(maxCommissionSlots):Number(v)||10);setMaxCommissionSlotsState(n);try{localStorage.setItem("hc_max_commission_slots",n.toString());_n("settings","studioConfig",{maxCommissionSlots:n});_n("appSettings","general",{maxCommissionSlots:n})}catch(e){}},[acceptingCommissions,setAcceptingCommissionsState]=C.useState(()=>localStorage.getItem("hc_accepting_commissions")!=="false"),setAcceptingCommissions=v=>{const b=typeof v==="function"?v(acceptingCommissions):Boolean(v);setAcceptingCommissionsState(b);try{localStorage.setItem("hc_accepting_commissions",b.toString());_n("settings","studioConfig",{acceptingCommissions:b});_n("appSettings","general",{acceptingCommissions:b})}catch(e){}},[commissionDepositPercent,setCommissionDepositPercentState]=C.useState(()=>{const v=localStorage.getItem("hc_commission_deposit_percent");return v!==null&&!isNaN(Number(v))?Number(v):50}),setCommissionDepositPercent=v=>{const n=Math.max(0,Math.min(100,typeof v==="function"?v(commissionDepositPercent):Number(v)||50));setCommissionDepositPercentState(n);try{localStorage.setItem("hc_commission_deposit_percent",n.toString());_n("settings","studioConfig",{commissionDepositPercent:n});_n("appSettings","general",{commissionDepositPercent:n})}catch(e){}}`;

replaceUnique(bjStateTarget, bjStateReplacement, "AppProvider Commission State declarations");

// Pass to window.__appContext and QR.Provider
const appContextTarget = `  window.__updateAppOrder = Xo;\n} catch(e) {}\nreturn t.jsxDEV(QR.Provider,{value:{materials:qt,recipes:Xt,orders:Pt,`;
const appContextReplacement = `  window.__updateAppOrder = Xo;\n  window.__appContext.maxCommissionSlots = maxCommissionSlots;\n  window.__appContext.setMaxCommissionSlots = setMaxCommissionSlots;\n  window.__appContext.acceptingCommissions = acceptingCommissions;\n  window.__appContext.setAcceptingCommissions = setAcceptingCommissions;\n  window.__appContext.commissionDepositPercent = commissionDepositPercent;\n  window.__appContext.setCommissionDepositPercent = setCommissionDepositPercent;\n} catch(e) {}\nreturn t.jsxDEV(QR.Provider,{value:{maxCommissionSlots,setMaxCommissionSlots,acceptingCommissions,setAcceptingCommissions,commissionDepositPercent,setCommissionDepositPercent,materials:qt,recipes:Xt,orders:Pt,`;

replaceUnique(appContextTarget, appContextReplacement, "AppProvider context and QR.Provider exposure");

// ----------------------------------------------------------------------
// 2. Orders.tsx (Bse):
// Destructure commission context & calculate slots
// ----------------------------------------------------------------------
const bseDestructTarget = `function Bse(){var ae,Fe;const{materials:n,recipes:e,orders:s,addOrder:a,updateOrder:i,deleteOrder:c,updateOrderStatus:u`;
const bseDestructReplacement = `function Bse(){var ae,Fe;const{maxCommissionSlots:appMaxSlots=10,setMaxCommissionSlots=window.__appContext?.setMaxCommissionSlots,acceptingCommissions:appAccepting=!0,setAcceptingCommissions=window.__appContext?.setAcceptingCommissions,commissionDepositPercent:appDepositPercent=50,materials:n,recipes:e,orders:s,addOrder:a,updateOrder:i,deleteOrder:c,updateOrderStatus:u`;

replaceUnique(bseDestructTarget, bseDestructReplacement, "Orders.tsx destructure commission settings");

// Add waitlist to Sn memo
const snMemoTarget = `cancelled:s.filter(j=>j.status==="Cancelled"||j.checkoutHoldStatus==="restocked").length,milestones:s.filter(j=>Mp(j.id,s)!==null).length}),[s])`;
const snMemoReplacement = `cancelled:s.filter(j=>j.status==="Cancelled"||j.checkoutHoldStatus==="restocked").length,milestones:s.filter(j=>Mp(j.id,s)!==null).length,waitlist:s.filter(j=>j.status==="Waitlist"||j.isWaitlist===!0).length}),[s])`;

replaceUnique(snMemoTarget, snMemoReplacement, "Orders.tsx Sn memo add waitlist count");

// In cs memo, add filtering for Waitlist
const csFilterTarget = `gt!=="all"&&(j=j.filter(re=>re.status===gt))`;
const csFilterReplacement = `gt==="Waitlist"?j=j.filter(re=>re.status==="Waitlist"||re.isWaitlist===!0):gt!=="all"&&(j=j.filter(re=>re.status===gt))`;

replaceUnique(csFilterTarget, csFilterReplacement, "Orders.tsx cs memo waitlist filter");

// Add Commission Capacity Bar right before orders list/tabs container
const capacityBarTarget = `t.jsxDEV("div",{className:"bg-white rounded-xl border border-stone-200 p-4 mb-4 shadow-xs space-y-3.5",children:[t.jsxDEV("div",{className:"flex flex-col lg:flex-row lg:items-center justify-between gap-3",children:[t.jsxDEV("div",{className:"flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none",children:[t.jsxDEV("button",{onClick:()=>Ss("all")`;

const capacityBarCode = `t.jsxDEV("div",{className:"bg-stone-900 text-stone-100 p-4 rounded-xl mb-4 border border-stone-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3",children:[
  t.jsxDEV("div",{className:"flex items-center gap-3",children:[
    t.jsxDEV("div",{className:"w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-lg border border-amber-500/30",children:"🧶"}),
    t.jsxDEV("div",{children:[
      t.jsxDEV("div",{className:"flex items-center gap-2 flex-wrap",children:[
        t.jsxDEV("span",{className:"font-bold text-sm text-white",children:"Commission Slots:"}),
        t.jsxDEV("span",{className:\`px-2.5 py-0.5 rounded-full text-xs font-extrabold \${(s.filter(o=>!["Completed","Paid & Complete","Cancelled","Waitlist","Refunded"].includes(o.status)&&o.checkoutHoldStatus!=="restocked"&&!o.isReadyMade&&(o.recipeId||o.isCommission||o.yarnColorName)).length)>=(appMaxSlots||10)?"bg-rose-500/20 text-rose-300 border border-rose-500/40":"bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"}\`,children:[
          s.filter(o=>!["Completed","Paid & Complete","Cancelled","Waitlist","Refunded"].includes(o.status)&&o.checkoutHoldStatus!=="restocked"&&!o.isReadyMade&&(o.recipeId||o.isCommission||o.yarnColorName)).length,
          " / ",
          appMaxSlots||10,
          " Active Slots Filled"
        ]}),
        t.jsxDEV("button",{
          type:"button",
          onClick:()=>{
            const nextVal = !appAccepting;
            if (window.__appContext?.setAcceptingCommissions) {
              window.__appContext.setAcceptingCommissions(nextVal);
            } else {
              localStorage.setItem("hc_accepting_commissions", nextVal.toString());
              window.location.reload();
            }
          },
          className:\`px-2.5 py-0.5 rounded-md text-xs font-bold transition-all cursor-pointer \${appAccepting?"bg-emerald-700 hover:bg-emerald-600 text-white":"bg-stone-700 hover:bg-stone-600 text-stone-300"}\`,
          title:"Click to toggle intake status",
          children: appAccepting ? "🟢 Intake Open" : "⏸️ Intake Paused (Waitlist Only)"
        })
      ]}),
      t.jsxDEV("p",{className:"text-xs text-stone-400 mt-1",children:
        (s.filter(o=>!["Completed","Paid & Complete","Cancelled","Waitlist","Refunded"].includes(o.status)&&o.checkoutHoldStatus!=="restocked"&&!o.isReadyMade&&(o.recipeId||o.isCommission||o.yarnColorName)).length)>=(appMaxSlots||10)
        ? "Slots are currently full. Additional custom bag orders will automatically queue on the priority waitlist."
        : \`\${(appMaxSlots||10) - (s.filter(o=>!["Completed","Paid & Complete","Cancelled","Waitlist","Refunded"].includes(o.status)&&o.checkoutHoldStatus!=="restocked"&&!o.isReadyMade&&(o.recipeId||o.isCommission||o.yarnColorName)).length)} slot(s) available before waitlist queueing.\`
      })
    ]})
  ]}),
  t.jsxDEV("div",{className:"flex items-center gap-2 flex-wrap self-end md:self-auto",children:[
    t.jsxDEV("div",{className:"flex items-center bg-stone-800/90 rounded-lg p-1 border border-stone-700",children:[
      t.jsxDEV("span",{className:"text-xs text-stone-400 px-2 font-semibold",children:"Slot Limit:"}),
      t.jsxDEV("button",{
        type:"button",
        onClick:()=>{
          const cur = appMaxSlots || 10;
          const nxt = Math.max(1, cur - 1);
          if (setMaxCommissionSlots) setMaxCommissionSlots(nxt);
          else { localStorage.setItem("hc_max_commission_slots", nxt.toString()); window.location.reload(); }
        },
        className:"w-7 h-7 flex items-center justify-center rounded bg-stone-700 hover:bg-stone-600 text-white font-bold text-sm cursor-pointer active:scale-95 transition-all",
        title:"Decrease slots limit",
        children:"-"
      }),
      t.jsxDEV("span",{className:"w-10 text-center font-extrabold text-sm text-amber-400",children:appMaxSlots||10}),
      t.jsxDEV("button",{
        type:"button",
        onClick:()=>{
          const cur = appMaxSlots || 10;
          const nxt = cur + 1;
          if (setMaxCommissionSlots) setMaxCommissionSlots(nxt);
          else { localStorage.setItem("hc_max_commission_slots", nxt.toString()); window.location.reload(); }
        },
        className:"w-7 h-7 flex items-center justify-center rounded bg-stone-700 hover:bg-stone-600 text-white font-bold text-sm cursor-pointer active:scale-95 transition-all",
        title:"Increase slots limit",
        children:"+"
      })
    ]}),
    (s.filter(j=>j.status==="Waitlist"||j.isWaitlist===!0).length > 0) && t.jsxDEV("button",{
      type:"button",
      onClick:()=>Ss("Waitlist"),
      className:"px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 transition-all",
      children:[
        t.jsxDEV("span",{children:"📋 View Waitlist (" + s.filter(j=>j.status==="Waitlist"||j.isWaitlist===!0).length + ")"})
      ]
    })
  ]})
]}),` + capacityBarTarget;

replaceUnique(capacityBarTarget, capacityBarCode, "Orders.tsx Commission Capacity Bar render");

// Add Waitlist tab button right after milestones tab button
const milestonesTabTarget = code.slice(code.indexOf("onClick:()=>Ss(\"milestones\")") - 30, code.indexOf("this)]},void 0,!0,{fileName:\"/app/applet/src/components/Orders.tsx\",lineNumber:2140,columnNumber:13},this)") + "this)]},void 0,!0,{fileName:\"/app/applet/src/components/Orders.tsx\",lineNumber:2140,columnNumber:13},this)".length);

const waitlistTabButton = milestonesTabTarget + `,t.jsxDEV("button",{onClick:()=>Ss("Waitlist"),className:\`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 \${gt==="Waitlist"?"bg-amber-600 text-white shadow-xs ring-1 ring-amber-500":"bg-amber-100/90 text-amber-950 border border-amber-300 hover:bg-amber-200"}\`,title:"Patrons currently queued on the Commission Waitlist",children:[t.jsxDEV("span",{children:"📋"}),t.jsxDEV("span",{children:["Waitlist (",Sn.waitlist||0,")"]})]},void 0,!0,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:2155,columnNumber:13},this)`;

replaceUnique(milestonesTabTarget, waitlistTabButton, "Orders.tsx Waitlist filter tab button");

// ----------------------------------------------------------------------
// 3. Update Order Cards in Orders.tsx (both card view & table view)
// ----------------------------------------------------------------------
const cardDepositStart = code.indexOf("(j.isDeposit || j.depositPaid || (j.balanceDue > 0)) && t.jsxDEV(\"div\",{className:\"flex items-center gap-1 flex-wrap mt-1\"");
const cardDepositEnd = code.indexOf("\n  })\n]}),Rt&&t.jsxDEV", cardDepositStart) + "\n  })\n]}),".length;
const cardDepositTarget = code.slice(cardDepositStart, cardDepositEnd);

const enhancedDepositLogic = `((j.status==="Waitlist"||j.isWaitlist) ? t.jsxDEV("div",{className:"flex items-center gap-1.5 flex-wrap mt-1.5",children:[
  t.jsxDEV("span",{className:"text-[10px] font-extrabold text-amber-900 bg-amber-200/90 px-2 py-0.5 rounded-full border border-amber-400 uppercase tracking-wider",children:"📋 Priority Waitlist"}),
  t.jsxDEV("button",{
    type:"button",
    onClick:async ()=>{
      if(!confirm("Accept "+(j.customerName||"Customer")+" into an active commission slot?"))return;
      if(window.__updateAppOrder){
        window.__updateAppOrder(j.id,{status:"Placed",isWaitlist:!1,acceptedAt:new Date().toISOString()});
        const takeDep = confirm("✓ Order promoted to Active Commission Slot!\\n\\nWould you like to generate a Square 50% Deposit Payment Link for this patron now?");
        if(takeDep){
          const tot = Number(j.totalPrice||j.customPrice||95);
          const dep = Math.round(tot*0.5*100)/100;
          try {
            const res = await fetch("/api/square/create-checkout-link",{
              method:"POST",
              headers:{"Content-Type":"application/json"},
              body:JSON.stringify({
                items:[{name:\`50% Commission Deposit: Order #\${(j.id||"").slice(-6).toUpperCase()}\`,price:dep,quantity:1}],
                customerName:j.customerName,
                customerEmail:j.customerEmail||j.customerContact,
                successUrl:window.location.origin+"/?mode=track&placed=1",
                cancelUrl:window.location.href
              })
            });
            const d = await res.json();
            if(d&&d.url){
              prompt("Square 50% Deposit Checkout Link (copy and send to customer):", d.url);
              window.__updateAppOrder(j.id,{isDeposit:!0,depositAmount:dep,balanceDue:Math.round((tot-dep)*100)/100,notes:((j.notes||"")+\`\\n[DEPOSIT LINK SENT: $\${dep.toFixed(2)} | Balance Due: $\${(tot-dep).toFixed(2)}]\`).trim()});
            } else {
              alert("Deposit recorded! Total: $"+tot.toFixed(2)+", Deposit: $"+dep.toFixed(2)+", Balance: $"+(tot-dep).toFixed(2));
            }
          } catch(e){
            alert("Error: "+e.message);
          }
        }
      }
    },
    className:"px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[10px] cursor-pointer shadow-xs transition-all",
    children:"✨ Accept into Active Slot"
  })
]}) : ((j.isDeposit || j.depositPaid || (j.balanceDue > 0)) ? t.jsxDEV("div",{className:"flex items-center gap-1.5 flex-wrap mt-1",children:[
  (j.depositPaid || j.isDeposit) && t.jsxDEV("span",{className:"text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-200 uppercase tracking-wider",children:["Deposit: $", Number(j.depositAmount || 0).toFixed(0), " Paid"]}),
  j.balanceDue > 0 && t.jsxDEV("span",{className:"text-[9px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 uppercase tracking-wider",children:["Balance Due: $", Number(j.balanceDue).toFixed(0)]}),
  j.balanceDue > 0 && t.jsxDEV("button",{
    type:"button",
    onClick:async ()=>{
      const bal = Number(j.balanceDue || 0);
      const opt = prompt("Collect Remaining Balance of $" + bal.toFixed(2) + " for " + (j.customerName || "Customer") + ":\\n\\n1 = Generate Square Online Payment Link\\n2 = Mark Paid via Cash / Card / Studio Terminal\\n\\nEnter 1 or 2:", "1");
      if(!opt) return;
      if(opt.trim() === "1"){
        try {
          const res = await fetch("/api/square/create-checkout-link", {
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({
              items:[{name:\`Remaining Balance: Order #\${(j.id||"").slice(-6).toUpperCase()}\`,price:bal,quantity:1}],
              customerName:j.customerName,
              customerEmail:j.customerEmail||j.customerContact,
              successUrl:window.location.origin+"/?mode=track&placed=1",
              cancelUrl:window.location.href
            })
          });
          const d = await res.json();
          if(d&&d.url){
            prompt("Square Balance Checkout Link (copy and send to customer):", d.url);
          } else {
            alert("Could not generate link. Please verify Square config in Settings.");
          }
        } catch(e){ alert("Error: "+e.message); }
      } else {
        const tender = prompt("Payment Method (CASH, CARD, SQUARE TERMINAL, VENMO, ZELLE):", "CASH");
        if (!tender) return;
        const updNotes = ((j.notes || "") + "\\n[BALANCE COLLECTED: $" + bal.toFixed(2) + " via " + tender.toUpperCase() + " on " + new Date().toLocaleDateString() + "]").trim();
        if (window.__updateAppOrder) {
          window.__updateAppOrder(j.id, { balanceDue: 0, depositPaid: true, status: "Paid & Complete", notes: updNotes });
          alert("Collected $" + bal.toFixed(2) + " via " + tender.toUpperCase() + "! Order marked as Paid & Complete.");
        }
      }
    },
    className:"px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-[9px] cursor-pointer shadow-xs transition-all",
    children:["Collect $", Number(j.balanceDue).toFixed(0), " Balance"]
  })
]}) : (!["Completed","Paid & Complete","Cancelled"].includes(j.status) && (j.recipeId || j.yarnColorName || j.isCommission) && t.jsxDEV("button",{
  type:"button",
  onClick:()=>{
    const tot = Number(j.totalPrice || j.customPrice || 95);
    const defDep = Math.round(tot * 0.5 * 100) / 100;
    const inp = prompt("Record Commission Deposit for " + (j.customerName || "Customer") + " (Total: $" + tot.toFixed(2) + "):\\n\\nEnter Deposit Amount ($):", defDep.toString());
    if(!inp || isNaN(Number(inp))) return;
    const dep = Math.max(0, Number(inp));
    const bal = Math.max(0, Math.round((tot - dep)*100)/100);
    if(window.__updateAppOrder){
      window.__updateAppOrder(j.id, {
        isDeposit: true,
        depositAmount: dep,
        balanceDue: bal,
        depositPaid: true,
        notes: ((j.notes || "") + "\\n[DEPOSIT RECORDED: $" + dep.toFixed(2) + " Paid | Balance Due: $" + bal.toFixed(2) + "]").trim()
      });
      alert("Recorded $" + dep.toFixed(2) + " deposit! Balance due: $" + bal.toFixed(2));
    }
  },
  className:"px-1.5 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-[9px] border border-stone-300 cursor-pointer mt-1",
  children:"+ Record Deposit"
})))),`;

replaceUnique(cardDepositTarget, enhancedDepositLogic, "Orders.tsx Card Deposit and Waitlist actions");

// Table Deposit target at 2206655
const tableDepositStart = code.indexOf("(j.isDeposit || j.depositPaid || (j.balanceDue > 0)) && t.jsxDEV(\"div\",{className:\"flex items-center gap-1 flex-wrap mt-0.5\"");
const tableDepositEnd = code.indexOf("\n  })\n]}),", tableDepositStart) + "\n  })\n]}),".length;
const tableDepositTarget = code.slice(tableDepositStart, tableDepositEnd);

replaceUnique(tableDepositTarget, enhancedDepositLogic, "Orders.tsx Table Deposit and Waitlist actions");

// ----------------------------------------------------------------------
// 4. Settings.tsx (Cse): Add Commission Slots & Capacity Card
// ----------------------------------------------------------------------
const settingsCardTarget = `t.jsxDEV("div",{className:"pt-4 border-t border-stone-800/80 space-y-3",children:[t.jsxDEV("div",{className:"flex items-center justify-between gap-2",children:t.jsxDEV("div",{children:[t.jsxDEV("h4",{className:"text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5",children:[t.jsxDEV(Us,{size:14}`;

const commissionSettingsCard = `t.jsxDEV("div",{className:"pt-4 border-t border-stone-800/80 space-y-3",children:[
  t.jsxDEV("div",{className:"flex items-center justify-between gap-2",children:[
    t.jsxDEV("div",{children:[
      t.jsxDEV("h4",{className:"text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5",children:[
        t.jsxDEV("span",{children:"🧶"}),
        t.jsxDEV("span",{children:"Commission Slots & Studio Intake Capacity"})
      ]}),
      t.jsxDEV("p",{className:"text-xs text-stone-400 mt-0.5",children:"Limit how many active custom commission orders you take at once. When slots are full, additional orders are automatically routed to the priority waitlist."})
    ]})
  ]}),
  t.jsxDEV("div",{className:"grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1",children:[
    t.jsxDEV("div",{className:"p-3.5 rounded-xl bg-stone-950/80 border border-stone-800 flex flex-col justify-between",children:[
      t.jsxDEV("div",{children:[
        t.jsxDEV("span",{className:"text-[11px] font-bold text-stone-400 uppercase",children:"Active Commission Slots"}),
        t.jsxDEV("p",{className:"text-xs text-stone-300 font-medium mt-1",children:"Maximum custom orders you can craft at once."})
      ]}),
      t.jsxDEV("div",{className:"flex items-center gap-2 mt-3",children:[
        t.jsxDEV("button",{
          type:"button",
          onClick:()=>{
            const cur = parseInt(localStorage.getItem("hc_max_commission_slots")||"10", 10);
            const nxt = Math.max(1, cur - 1);
            localStorage.setItem("hc_max_commission_slots", nxt.toString());
            if(window.__appContext?.setMaxCommissionSlots) window.__appContext.setMaxCommissionSlots(nxt);
            else window.location.reload();
          },
          className:"w-8 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 text-white font-bold text-base cursor-pointer flex items-center justify-center active:scale-95 transition-all",
          children:"-"
        }),
        t.jsxDEV("input",{
          type:"number",
          min:1,
          max:99,
          defaultValue:parseInt(localStorage.getItem("hc_max_commission_slots")||"10", 10),
          key:localStorage.getItem("hc_max_commission_slots")||"10",
          onBlur:(e)=>{
            const v = Math.max(1, parseInt(e.target.value, 10)||10);
            localStorage.setItem("hc_max_commission_slots", v.toString());
            if(window.__appContext?.setMaxCommissionSlots) window.__appContext.setMaxCommissionSlots(v);
          },
          className:"w-16 text-center py-1.5 px-2 bg-stone-900 border border-stone-700 rounded-lg text-amber-400 font-extrabold text-sm focus:outline-none focus:ring-1 focus:ring-amber-500"
        }),
        t.jsxDEV("button",{
          type:"button",
          onClick:()=>{
            const cur = parseInt(localStorage.getItem("hc_max_commission_slots")||"10", 10);
            const nxt = cur + 1;
            localStorage.setItem("hc_max_commission_slots", nxt.toString());
            if(window.__appContext?.setMaxCommissionSlots) window.__appContext.setMaxCommissionSlots(nxt);
            else window.location.reload();
          },
          className:"w-8 h-8 rounded-lg bg-stone-800 hover:bg-stone-700 text-white font-bold text-base cursor-pointer flex items-center justify-center active:scale-95 transition-all",
          children:"+"
        })
      ]})
    ]}),
    t.jsxDEV("div",{className:"p-3.5 rounded-xl bg-stone-950/80 border border-stone-800 flex flex-col justify-between",children:[
      t.jsxDEV("div",{children:[
        t.jsxDEV("span",{className:"text-[11px] font-bold text-stone-400 uppercase",children:"Intake Status"}),
        t.jsxDEV("p",{className:"text-xs text-stone-300 font-medium mt-1",children:"Toggle whether to accept active orders or queue all to waitlist."})
      ]}),
      t.jsxDEV("div",{className:"mt-3",children:[
        t.jsxDEV("button",{
          type:"button",
          onClick:()=>{
            const cur = localStorage.getItem("hc_accepting_commissions") !== "false";
            const nxt = !cur;
            localStorage.setItem("hc_accepting_commissions", nxt.toString());
            if(window.__appContext?.setAcceptingCommissions) window.__appContext.setAcceptingCommissions(nxt);
            else window.location.reload();
          },
          className:\`w-full py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer \${(localStorage.getItem("hc_accepting_commissions")!=="false")?"bg-emerald-800 hover:bg-emerald-700 text-emerald-100 border border-emerald-600":"bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700"}\`,
          children:(localStorage.getItem("hc_accepting_commissions")!=="false") ? "🟢 Open for Commissions" : "⏸️ Waitlist Only"
        })
      ]})
    ]}),
    t.jsxDEV("div",{className:"p-3.5 rounded-xl bg-stone-950/80 border border-stone-800 flex flex-col justify-between",children:[
      t.jsxDEV("div",{children:[
        t.jsxDEV("span",{className:"text-[11px] font-bold text-stone-400 uppercase",children:"Commission Deposit Rate"}),
        t.jsxDEV("p",{className:"text-xs text-stone-300 font-medium mt-1",children:"Standard deposit charged to lock in a slot."})
      ]}),
      t.jsxDEV("div",{className:"flex items-center gap-1.5 mt-3",children:[
        [30, 50, 100].map(pct => t.jsxDEV("button",{
          key: pct,
          type:"button",
          onClick:()=>{
            localStorage.setItem("hc_commission_deposit_percent", pct.toString());
            if(window.__appContext?.setCommissionDepositPercent) window.__appContext.setCommissionDepositPercent(pct);
            else window.location.reload();
          },
          className:\`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer \${(parseInt(localStorage.getItem("hc_commission_deposit_percent")||"50",10)===pct)?"bg-amber-600 text-white shadow-xs":"bg-stone-800 text-stone-400 hover:text-white"}\`,
          children: pct === 100 ? "100%" : pct + "%"
        }))
      ]})
    ]})
  ]})
]}),` + settingsCardTarget;

replaceUnique(settingsCardTarget, commissionSettingsCard, "Settings.tsx Commission Slots & Capacity Card");

// ----------------------------------------------------------------------
// 5. CustomerOrderPortal.tsx (J9):
// Handle Waitlist submission and Deposit selection
// ----------------------------------------------------------------------
const haStart = code.indexOf(",rs=c({recipeId:As.id,status:\"Placed\"");
const haEnd = code.indexOf(",window.scrollTo({top:0,behavior:\"smooth\"}))", haStart) + ",window.scrollTo({top:0,behavior:\"smooth\"}))".length;
const haTarget = code.slice(haStart, haEnd);

const haReplacement = `;
const maxSlots = parseInt(localStorage.getItem("hc_max_commission_slots")||"10", 10)||10;
const isAccepting = localStorage.getItem("hc_accepting_commissions") !== "false";
const activeCommissionsCount = (i||[]).filter(o=>!["Completed","Paid & Complete","Cancelled","Waitlist","Refunded"].includes(o.status)&&o.checkoutHoldStatus!=="restocked"&&!o.isReadyMade&&(o.recipeId||o.isCommission||o.yarnColorName)).length;
const waitlistCount = (i||[]).filter(o=>o.status==="Waitlist"||o.isWaitlist===!0).length;
const isAtCap = activeCommissionsCount >= maxSlots || !isAccepting;

if (isAtCap) {
  const waitlistOrder = c({
    recipeId: As.id,
    status: "Waitlist",
    isWaitlist: true,
    waitlistPosition: waitlistCount + 1,
    customerName: Yt.trim() || "Anonymous Customer",
    customerContact: Et,
    customerEmail: gt.trim() || (Z.includes("@") ? Z.trim() : void 0),
    shippingAddress: ye === "shipping" ? ge.trim() : void 0,
    yarnColorName: Fe,
    actualMaterials: ct,
    notes: _t + \` | [STATUS: PRIORITY WAITLIST #\${waitlistCount + 1} - All \${maxSlots} slots filled]\`,
    customPrice: br,
    totalPrice: br + H,
    appliedPremium: ar,
    yarnType: fn == null ? void 0 : fn.yarnType,
    source: "online",
    deliveryMethod: ye,
    shippingFee: H
  });
  Sn({
    orderId: waitlistOrder.id,
    recipeName: Jn,
    basePrice: or,
    yarnPremium: ar,
    yarnTier: fr ? "Premium" : "Basic",
    price: br + H,
    yarnColor: Fe,
    customerName: Yt.trim(),
    customerContact: Et,
    customerEmail: gt.trim(),
    shippingAddress: ye === "shipping" ? ge.trim() : void 0,
    imageUrl: Dn,
    addons: Ds,
    deliveryMethod: ye,
    shippingFee: H,
    status: "Waitlist",
    isWaitlist: true,
    waitlistPosition: waitlistCount + 1
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
  return;
}

const commissionTotal = br + H;
const depRate = parseInt(localStorage.getItem("hc_commission_deposit_percent")||"50", 10)||50;
const depAmount = Math.round(commissionTotal * (depRate / 100) * 100) / 100;
const balDue = Math.round((commissionTotal - depAmount) * 100) / 100;
const wantsDeposit = window.__hcCustomerDepositPref !== "full";

const rs = c({
  recipeId: As.id,
  status: "Placed",
  isWaitlist: false,
  isDeposit: wantsDeposit,
  depositAmount: wantsDeposit ? depAmount : 0,
  balanceDue: wantsDeposit ? balDue : 0,
  depositPaid: false,
  totalPrice: commissionTotal,
  customerName: Yt.trim() || "Anonymous Customer",
  customerContact: Et,
  customerEmail: gt.trim() || (Z.includes("@") ? Z.trim() : void 0),
  shippingAddress: ye === "shipping" ? ge.trim() : void 0,
  yarnColorName: Fe,
  actualMaterials: ct,
  notes: _t + (wantsDeposit ? \` | [\${depRate}% DEPOSIT: $\${depAmount.toFixed(2)} | BALANCE DUE: $\${balDue.toFixed(2)}]\` : \` | [PAID IN FULL: $\${commissionTotal.toFixed(2)}]\`),
  customPrice: br,
  appliedPremium: ar,
  yarnType: fn == null ? void 0 : fn.yarnType,
  source: "online",
  deliveryMethod: ye,
  shippingFee: H
});

const chargeAmt = wantsDeposit ? depAmount : commissionTotal;
const chargeLabel = wantsDeposit ? \`\${Jn} (\${depRate}% Commission Deposit)\` : \`\${Jn} (Commission)\`;

p && await ho(chargeLabel, chargeAmt, Dn) || (
  Sn({
    orderId: rs.id,
    recipeName: Jn,
    basePrice: or,
    yarnPremium: ar,
    yarnTier: fr ? "Premium" : "Basic",
    price: commissionTotal,
    isDeposit: wantsDeposit,
    depositAmount: depAmount,
    balanceDue: balDue,
    depositPercent: depRate,
    yarnColor: Fe,
    customerName: Yt.trim(),
    customerContact: Et,
    customerEmail: gt.trim(),
    shippingAddress: ye === "shipping" ? ge.trim() : void 0,
    imageUrl: Dn,
    addons: Ds,
    deliveryMethod: ye,
    shippingFee: H,
    status: "Placed"
  }),
  window.scrollTo({ top: 0, behavior: "smooth" })
);
`;

replaceUnique(haTarget, haReplacement, "CustomerOrderPortal ha submission waitlist and deposit logic");

// In CustomerOrderPortal: Render deposit selector and waitlist capacity banners
const desktopButtonTarget = `t.jsxDEV("button",{type:"submit",className:"w-full bg-stone-900 text-white rounded-xl py-4 font-bold shadow-md hover:bg-stone-800 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-lg cursor-pointer",children:[t.jsxDEV($s,{size:20},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2762,columnNumber:19},this),t.jsxDEV("span",{children:p?"Place Order":"Request Commission Order"}`;

const desktopButtonReplacement = `((()=>{
  const maxSlots = parseInt(localStorage.getItem("hc_max_commission_slots")||"10", 10)||10;
  const isAccepting = localStorage.getItem("hc_accepting_commissions") !== "false";
  const activeCommissionsCount = (i||[]).filter(o=>!["Completed","Paid & Complete","Cancelled","Waitlist","Refunded"].includes(o.status)&&o.checkoutHoldStatus!=="restocked"&&!o.isReadyMade&&(o.recipeId||o.isCommission||o.yarnColorName)).length;
  const waitlistCount = (i||[]).filter(o=>o.status==="Waitlist"||o.isWaitlist===!0).length;
  const isAtCap = activeCommissionsCount >= maxSlots || !isAccepting;
  const depRate = parseInt(localStorage.getItem("hc_commission_deposit_percent")||"50", 10)||50;
  const tot = br + H;
  const dep = Math.round(tot * (depRate / 100) * 100) / 100;
  const bal = Math.round((tot - dep) * 100) / 100;

  return isAtCap ? t.jsxDEV("div",{className:"mb-4 p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-950 text-left",children:[
    t.jsxDEV("div",{className:"font-extrabold text-sm flex items-center gap-1.5 text-amber-900",children:[
      t.jsxDEV("span",{children:"⏳"}),
      t.jsxDEV("span",{children:!isAccepting ? "Commission Intake Temporarily Paused" : \`Commission Slots Full (\${activeCommissionsCount}/\${maxSlots} Active)\`})
    ]}),
    t.jsxDEV("p",{className:"text-xs text-stone-600 mt-1",children:\`Submit your custom bag below to join our Priority Waitlist (\${waitlistCount} ahead). No deposit or payment is taken today — Robert will review your specifications and contact you as soon as a slot opens!\`})
  ]}) : t.jsxDEV("div",{className:"mb-4 p-3 rounded-xl bg-stone-100 border border-stone-200 text-left space-y-2",children:[
    t.jsxDEV("div",{className:"flex items-center justify-between",children:[
      t.jsxDEV("span",{className:"text-[11px] font-bold uppercase tracking-wider text-stone-700",children:"Payment Option:"}),
      t.jsxDEV("span",{className:"text-[11px] text-emerald-700 font-extrabold",children:\`🎨 \${maxSlots - activeCommissionsCount} of \${maxSlots} Slots Open\`})
    ]}),
    t.jsxDEV("div",{className:"grid grid-cols-2 gap-2",children:[
      t.jsxDEV("button",{
        type:"button",
        onClick:()=>{ window.__hcCustomerDepositPref = "deposit"; const btn = document.getElementById("commission-form-portal-update"); if(btn) btn.click(); },
        className:\`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between \${window.__hcCustomerDepositPref!=="full"?"bg-white border-emerald-600 ring-1 ring-emerald-600 shadow-xs":"bg-stone-50 border-stone-200 opacity-70"}\`,
        children:[
          t.jsxDEV("div",{className:"flex items-center justify-between",children:[
            t.jsxDEV("span",{className:"text-xs font-bold text-stone-900",children:\`Pay \${depRate}% Deposit\`}),
            t.jsxDEV("span",{className:"text-xs font-extrabold text-emerald-700",children:\`$\${dep.toFixed(2)}\`})
          ]}),
          t.jsxDEV("span",{className:"text-[10px] text-stone-500 mt-1",children:\`Bal: $\${bal.toFixed(2)} due upon finish\`})
        ]
      }),
      t.jsxDEV("button",{
        type:"button",
        onClick:()=>{ window.__hcCustomerDepositPref = "full"; const btn = document.getElementById("commission-form-portal-update"); if(btn) btn.click(); },
        className:\`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between \${window.__hcCustomerDepositPref==="full"?"bg-white border-emerald-600 ring-1 ring-emerald-600 shadow-xs":"bg-stone-50 border-stone-200 opacity-70"}\`,
        children:[
          t.jsxDEV("div",{className:"flex items-center justify-between",children:[
            t.jsxDEV("span",{className:"text-xs font-bold text-stone-900",children:"Pay in Full"}),
            t.jsxDEV("span",{className:"text-xs font-extrabold text-stone-900",children:\`$\${tot.toFixed(2)}\`})
          ]}),
          t.jsxDEV("span",{className:"text-[10px] text-stone-500 mt-1",children:"100% upfront payment"})
        ]
      })
    ]})
  ]});
})()),` + `t.jsxDEV("button",{type:"submit",className:"w-full bg-stone-900 text-white rounded-xl py-4 font-bold shadow-md hover:bg-stone-800 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-lg cursor-pointer",children:[t.jsxDEV($s,{size:20},void 0,!1,{fileName:"/app/applet/src/components/CustomerOrderPortal.tsx",lineNumber:2762,columnNumber:19},this),t.jsxDEV("span",{children:((()=>{
  const maxSlots = parseInt(localStorage.getItem("hc_max_commission_slots")||"10", 10)||10;
  const isAccepting = localStorage.getItem("hc_accepting_commissions") !== "false";
  const activeCommissionsCount = (i||[]).filter(o=>!["Completed","Paid & Complete","Cancelled","Waitlist","Refunded"].includes(o.status)&&o.checkoutHoldStatus!=="restocked"&&!o.isReadyMade&&(o.recipeId||o.isCommission||o.yarnColorName)).length;
  const isAtCap = activeCommissionsCount >= maxSlots || !isAccepting;
  const waitlistCount = (i||[]).filter(o=>o.status==="Waitlist"||o.isWaitlist===!0).length;
  if(isAtCap) return \`📋 Join Priority Waitlist (#\${waitlistCount + 1})\`;
  const depRate = parseInt(localStorage.getItem("hc_commission_deposit_percent")||"50", 10)||50;
  const tot = br + H;
  const dep = Math.round(tot * (depRate / 100) * 100) / 100;
  if (window.__hcCustomerDepositPref !== "full") return p ? \`Pay \${depRate}% Deposit ($\${dep.toFixed(2)})\` : "Submit Commission Request";
  return p ? \`Pay Full Amount ($\${tot.toFixed(2)})\` : "Submit Commission Request";
})())}`;

replaceUnique(desktopButtonTarget, desktopButtonReplacement, "CustomerOrderPortal desktop submit button with deposit/waitlist selector");

// In CustomerOrderPortal Confirmation Screen:
const confirmationTitleTarget = `St.isReservation?"Bag Reserved for 48 Hours!":"Order Received!"`;
const confirmationTitleReplacement = `St.isWaitlist ? "You're on the Commission Waitlist!" : (St.isReservation ? "Bag Reserved for 48 Hours!" : (St.isDeposit ? "50% Commission Deposit Received!" : "Order Received!"))`;

replaceUnique(confirmationTitleTarget, confirmationTitleReplacement, "CustomerOrderPortal confirmation modal title");

const confirmationBodyTarget = `St.isReservation?\`Thank you, \${St.customerName||\"friend\"}! We have set aside your \${St.recipeName} on exclusive hold.\`:\`Thank you, \${St.customerName||\"friend\"}. We have received your request for a \${St.recipeName}.\``;

const confirmationBodyReplacement = `St.isWaitlist ? \`Thank you, \${St.customerName||"friend"}! You hold Priority Position #\${St.waitlistPosition || 1} on our Commission Waitlist for your bespoke \${St.recipeName||"bag"}. All active slots are currently crafting, and we will contact you at \${St.customerEmail || St.customerContact || "your contact method"} as soon as a slot opens!\` : (St.isReservation ? \`Thank you, \${St.customerName||"friend"}! We have set aside your \${St.recipeName||"bag"} for 48 hours. Please check your contact method for instructions on how to finalize pickup and payment.\` : (St.isDeposit ? \`Thank you, \${St.customerName||"friend"}! Your \${St.depositPercent || 50}% deposit for the \${St.recipeName||"bag"} is confirmed. The remaining balance of $\${Number(St.balanceDue || 0).toFixed(2)} will be due upon completion.\` : \`Thank you, \${St.customerName||"friend"}! Your order has been placed. We'll start crafting it soon and keep you updated on progress.\`))`;

replaceUnique(confirmationBodyTarget, confirmationBodyReplacement, "CustomerOrderPortal confirmation modal body");

// Write updated code
fs.writeFileSync(bundlePath, code);
console.log("Successfully wrote patched bundle to assets/index-DvHwwmCa.js. New length:", code.length);

// Also sync to dist if dist exists
const distBundlePath = path.join(process.cwd(), 'dist/assets/index-DvHwwmCa.js');
if (fs.existsSync(distBundlePath)) {
  fs.writeFileSync(distBundlePath, code);
  console.log("✓ Synced to dist/assets/index-DvHwwmCa.js");
}
