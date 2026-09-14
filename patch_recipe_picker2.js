import fs from 'fs';

const filePath = 'assets/index-DvHwwmCa.js';
let content = fs.readFileSync(filePath, 'utf8');

const startIdx = content.indexOf('t.jsxDEV("select",{value:ys,onChange:Ys');
if (startIdx !== -1) {
  const endMarker = 'void 0,!0,{fileName:"/app/applet/src/components/Orders.tsx",lineNumber:1722,columnNumber:17},this)';
  const endIdx = content.indexOf(endMarker, startIdx);
  if (endIdx !== -1) {
    const fullEndIdx = endIdx + endMarker.length;
    const targetStr = content.substring(startIdx, fullEndIdx);
    
    if (!targetStr.includes('HookAndChainAdminRecipePicker')) {
        const replacement = `(window.HookAndChainAdminRecipePicker ? t.jsxDEV(window.HookAndChainAdminRecipePicker, {value:ys, onChange:Ys, recipes:o}, void 0, !1, {}, this) : ` + targetStr + `)`;
        content = content.replace(targetStr, replacement);
        fs.writeFileSync(filePath, content);
        console.log("Patched successfully!");
    } else {
        console.log("Already patched.");
    }
  } else {
    console.log("End marker not found.");
  }
} else {
  console.log("Start marker not found.");
}
