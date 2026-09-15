import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const f6DestructRegex = /function f6\(\{isOpen:r,onClose:e,onSaveSuccess:s,editingMaterial:o\}\)\{const\{recipes:i,materials:c,addMaterial:u,updateMaterial:p\}=qn\(\)/;
code = code.replace(f6DestructRegex, 'function f6({isOpen:r,onClose:e,onSaveSuccess:s,editingMaterial:o}){const{recipes:i,materials:c,addMaterial:u,updateMaterial:p,addExpense:addExp}=qn()');

const f6StateRegex = /const\{recipes:i,materials:c,addMaterial:u,updateMaterial:p,addExpense:addExp\}=qn\(\),\[h,b\]=v\.useState\("bag"\),/;
code = code.replace(f6StateRegex, 'const{recipes:i,materials:c,addMaterial:u,updateMaterial:p,addExpense:addExp}=qn(),[h,b]=v.useState("bag");const handleMarkDonation=()=>{if(o&&window.confirm("Mark as Donation?\\n\\nThis will remove it from inventory (set stock to 0) and log it in Bookkeeping.")){p({...o,stock:0});addExp({date:new Date().toISOString().split("T")[0],description:"Donated Bag: "+(o.name||""),amount:o.unitCost||o.retailPrice||0,totalBill:o.unitCost||o.retailPrice||0,expensePercentage:100,category:"donation",vendor:"Donation",receiptUrl:"",isRecurring:!1,recurringInterval:"monthly"});window.alert("Successfully marked as donation.");e()}};');

// Button injection
const findStr = 'o?"Save Changes":"Add to Inventory"]}';
if (code.includes(findStr)) {
  const replacement = 'o?t.jsxDEV("button",{type:"button",onClick:handleMarkDonation,className:"px-5 py-2.5 rounded-xl font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer flex items-center gap-2",children:"🎁 Mark as Donation"},void 0,!1,{fileName:"d.tsx",lineNumber:1,columnNumber:1},this):null,';
  
  // We need to inject this right before the submit button starts.
  // Let's find the start of the button.
  const btnStartMatch = code.match(/t\.jsxDEV\("button",\{type:"submit"[^}]*\},this\),o\?"Save Changes":"Add to Inventory"\]\}/);
  if (btnStartMatch) {
    code = code.replace(btnStartMatch[0], replacement + btnStartMatch[0]);
    console.log("Injected Mark as Donation button in f6 footer.");
  } else {
    // Try simpler replace
    const submitBtnStart = code.lastIndexOf('t.jsxDEV("button",{type:"submit"', code.indexOf(findStr));
    if (submitBtnStart !== -1) {
       const part1 = code.substring(0, submitBtnStart);
       const part2 = code.substring(submitBtnStart);
       code = part1 + replacement + part2;
       console.log("Injected Mark as Donation button in f6 footer (fallback).");
    }
  }
}

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
