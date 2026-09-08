const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 't.jsxDEV("div",{className:"flex items-center gap-2 self-start sm:self-auto",children:[';

// Adding a prominent test sandbox toggle button right in the Settings top bar next to Expand All
const replacement = 't.jsxDEV("div",{className:"flex flex-wrap items-center gap-2 self-start sm:self-auto",children:[t.jsxDEV("button",{type:"button",onClick:()=>window.__showEnvironmentModal&&window.__showEnvironmentModal(),className:"inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 border border-amber-700 rounded-lg shadow-2xs transition-colors cursor-pointer",title:"Toggle Testing Sandbox & Environment",children:t.jsxDEV("span",{children:"\uD83E\uDDEA Environment & Test Mode"},void 0,!1,{},this)},void 0,!1,{},this),';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully added Environment button to settings header.");
} else {
    console.log("Target not found!");
}
