import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const dashboardTitleStr = 'className:"text-2xl sm:text-3xl font-serif font-bold text-stone-900 tracking-tight",children:"Studio Dashboard"';

if (code.includes(dashboardTitleStr)) {
  code = code.replace(dashboardTitleStr, dashboardTitleStr + '},void 0,!1,{fileName:"D",lineNumber:1,columnNumber:1},this),t.jsxDEV("span",{className:"inline-block ml-3 px-2 py-0.5 rounded-full bg-stone-200 text-stone-600 text-[10px] font-bold tracking-wider align-middle",children:"v1.1 (Updated: Sept 14)"');
  console.log("Injected version number in Dashboard header.");
}

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
