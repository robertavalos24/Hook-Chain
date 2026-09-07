const fs = require("fs");

let js = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");
const htmlPath = "index.html";
let html = fs.readFileSync(htmlPath, "utf8");

// 1. Touch Feedback CSS in index.html
if (!html.includes("@media (hover: none)")) {
  const css = `
      @media (hover: none) {
        button:active, a:active, .cursor-pointer:active, [role="button"]:active {
          opacity: 0.7;
          transform: scale(0.98);
          transition: all 0.1s ease-in-out;
        }
      }
    </style>
  `;
  html = html.replace("</style>", css);
  fs.writeFileSync(htmlPath, html);
  console.log("Added touch feedback CSS to index.html");
}

// 2. Google Sheets definitions for Markets and Expenses
let hmMatch = js.match(/hm=\{(.*?)\}/);
if (hmMatch && !hmMatch[0].includes("Expenses")) {
  let newHm = hmMatch[0].slice(0, -1) + `,Expenses:["id","amount","date","description","category"],Markets:["id","name","startDate","endDate","location","status","boothFee","expectedAttendance","notes","salesTargets","bagTargets","customProductTargets"]}`;
  js = js.replace(hmMatch[0], newHm);
  console.log("Updated hm object");
}

// 3. Update Tg function to sync Expenses and Markets
let tgMatch = js.match(/async function Tg\([^)]*\)\{.*?\}/);
if (tgMatch && !tgMatch[0].includes("Markets!A1")) {
  let oldTg = tgMatch[0];
  let newTg = oldTg.replace(/h=\[\{range:"Materials!A1",values:a\},\{range:"Recipes!A1",values:i\},\{range:"Orders!A1",values:c\},\{range:"MailingList!A1",values:u\},\{range:"SocialFeed!A1",values:p\}\],b=\["Materials","Recipes","Orders","MailingList","SocialFeed"\]/,
  `mk=[hm.Markets,...(s.markets||[]).map(M=>[M.id,M.name||"",M.startDate||"",M.endDate||"",M.location||"",M.status||"",M.boothFee||0,M.expectedAttendance||0,M.notes||"",JSON.stringify(M.salesTargets||[]),JSON.stringify(M.bagTargets||[]),JSON.stringify(M.customProductTargets||[])])],ex=[hm.Expenses,...(s.expenses||[]).map(E=>[E.id,E.amount||0,E.date||"",E.description||"",E.category||""])],h=[{range:"Materials!A1",values:a},{range:"Recipes!A1",values:i},{range:"Orders!A1",values:c},{range:"MailingList!A1",values:u},{range:"SocialFeed!A1",values:p},{range:"Markets!A1",values:mk},{range:"Expenses!A1",values:ex}],b=["Materials","Recipes","Orders","MailingList","SocialFeed","Markets","Expenses"]`);
  
  if (oldTg !== newTg) {
    js = js.replace(oldTg, newTg);
    console.log("Updated Tg function definition");
  }
}

// 4. Update Tg calls
let tgCallCount = 0;
js = js.replace(/Tg\(([^,]+),([^,]+),\{materials:qt,recipes:Xt,orders:Pt,vipSubscribers:as,socialPosts:hn\}\)/g, (match, p1, p2) => {
  tgCallCount++;
  return `Tg(${p1},${p2},{materials:qt,recipes:Xt,orders:Pt,vipSubscribers:as,socialPosts:hn,markets:Fn,expenses:R})`;
});
if (tgCallCount > 0) console.log("Updated", tgCallCount, "Tg calls");

// 5. Add CSV Backup Button
let backupSectionMatch = js.indexOf(`Save Backup (Download JSON)`);
if (backupSectionMatch !== -1) {
  let start = js.lastIndexOf(`t.jsxDEV("button"`, backupSectionMatch);
  // Find the comma after the end of this button
  let end = js.indexOf(`t.jsxDEV("button",{onClick:rl`, start);
  
  if (start !== -1 && end !== -1 && !js.includes("Download CSV Backup")) {
    let buttonCode = js.slice(start, end);
    let csvButton = `t.jsxDEV("button",{onClick:()=>{const tc=a=>a.map(x=>\`"\${(x||'').toString().replace(/"/g,'""')}"\`).join(',');const cm=["=== MATERIALS ===","ID,Name,Category,Brand,Cost,Stock,Unit,Link",...n.map(x=>tc([x.id,x.name,x.category,x.brand,x.unitCost,x.stock,x.unit,x.link])),"","=== RECIPES ===","ID,Name,Retail Price,Materials,Notes,Hidden",...e.map(x=>tc([x.id,x.name,x.retailPrice,typeof x.materials==='string'?x.materials:JSON.stringify(x.materials||[]),x.notes,x.isHidden])),"","=== ORDERS ===","ID,Status,Date,Customer Name,Customer Contact,Bag Name,Actual Materials,Notes,Shipping Fee",...a.map(x=>tc([x.id,x.status,x.date,x.customerName,x.customerContact,x.yarnColorName||'',typeof x.actualMaterials==='string'?x.actualMaterials:JSON.stringify(x.actualMaterials||[]),x.notes,x.shippingFee]))].join("\\n");const bl=new Blob([cm],{type:"text/csv;charset=utf-8;"});const ur=URL.createObjectURL(bl);const ln=document.createElement("a");ln.setAttribute("href",ur);ln.setAttribute("download",\`hook_and_chain_backup_\${new Date().toISOString().split("T")[0]}.csv\`);document.body.appendChild(ln);ln.click();document.body.removeChild(ln);},className:"flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs transition-all duration-200 cursor-pointer shadow-sm bg-blue-600 hover:bg-blue-500 text-white",children:[t.jsxDEV(Qi,{size:16},void 0,!1,{fileName:"custom",lineNumber:0,columnNumber:0},this),t.jsxDEV("span",{children:"Download CSV Backup"},void 0,!1,{fileName:"custom",lineNumber:0,columnNumber:0},this)]},void 0,!0,{fileName:"custom",lineNumber:0,columnNumber:0},this),`;
    js = js.slice(0, end) + csvButton + js.slice(end);
    console.log("Injected CSV Backup Button");
  }
}

fs.writeFileSync("assets/index-DvHwwmCa.js", js);
console.log("Done updating bundle.");
