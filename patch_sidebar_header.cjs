const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 'this),t.jsxDEV(Rw,{compact:!0,isAdmin:!0},void 0,!1,{fileName:"/app/applet/src/components/Sidebar.tsx",lineNumber:196,columnNumber:11},this),t.jsxDEV("button",{onClick:F,className:"p-2 rounded-lg bg-stone-800 border border-stone-700 text-purple-300 hover:text-white transition-colors cursor-pointer",title:"Copy Storefront Link",children:k?t.jsxDEV(us,{size:16,className:"text-emerald-400"},void 0,!1,{fileName:"/app/applet/src/components/Sidebar.tsx",lineNumber:202,columnNumber:32},this):t.jsxDEV(hu,{size:16},void 0,!1,{fileName:"/app/applet/src/components/Sidebar.tsx",lineNumber:202,columnNumber:83},this)},void 0,!1,{fileName:"/app/applet/src/components/Sidebar.tsx",lineNumber:197,columnNumber:11},this)';

const replacement = 'this)';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully removed duplicate icons from Sidebar mobile header.");
} else {
    console.log("Target not found!");
}
