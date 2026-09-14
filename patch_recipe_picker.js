import fs from 'fs';

const assetsDir = 'assets';
const file = 'index-DvHwwmCa.js';
const filePath = assetsDir + '/' + file;

let content = fs.readFileSync(filePath, 'utf8');

const targetStr = `t.jsxDEV("select",{value:ys,onChange:Ys,className:"w-full border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border bg-white text-sm",required:!0,children:[t.jsxDEV("option",{value:"",children:"Select an item model..."},void 0,!1,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1728,columnNumber:19},this),t.jsxDEV("optgroup",{label:"Active Recipes",children:o.filter(V=>!V.isHidden).sort((V,Z)=>(V.name||"").localeCompare(Z.name||"",void 0,{sensitivity:"base"})).map((V,Z)=>t.jsxDEV("option",{value:V.id,children:[V.name," — $",(V.retailPrice||0).toFixed(2)]},"map73_"+Z,!0,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1734,columnNumber:25},this))},void 0,!1,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1730,columnNumber:19},this),t.jsxDEV("optgroup",{label:"Hidden / Archived Recipes",children:o.filter(V=>V.isHidden).sort((V,Z)=>(V.name||"").localeCompare(Z.name||"",void 0,{sensitivity:"base"})).map((V,Z)=>t.jsxDEV("option",{value:V.id,children:[V.name," (Hidden) — $",(V.retailPrice||0).toFixed(2)]},"map74_"+Z,!0,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1742,columnNumber:25},this))},void 0,!1,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1738,columnNumber:19},this)]},void 0,!0,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1722,columnNumber:17},this)`;

if (content.includes(targetStr)) {
  const replacement = `(window.HookAndChainAdminRecipePicker ? t.jsxDEV(window.HookAndChainAdminRecipePicker, {value:ys, onChange:Ys, recipes:o}, void 0, !1, {}, this) : ` + targetStr + `)`;
  content = content.replace(targetStr, replacement);
  fs.writeFileSync(filePath, content);
  console.log("Patched " + filePath + " successfully.");
} else {
  console.log("Target string not found in " + filePath);
}
