import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const searchGrid = 'className:"grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-8"';
const replaceGrid = 'className:"grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-8"';
if (code.includes(searchGrid)) {
  code = code.replace(searchGrid, replaceGrid);
  console.log("Updated grid layout to 5 columns.");
} else {
  // It might already be updated by the previous script execution!
  console.log("Grid already updated or not found.");
}

// Find the Market POS button closing tags.
// t.jsxDEV("button",{onClick:()=>r==null?void 0:r("market-mode") ... children:"Market POS"} ... ]},void 0,!0,{fileName:"/app/applet/src/components/Dashboard.tsx",lineNumber:291,columnNumber:9},this)
const marketPosRegex = /r\("market-mode"\),className:"flex flex-col items-center justify-center p-4 sm:p-5 bg-white border border-stone-200 rounded-2xl hover:border-blue-300 hover:shadow-md hover:-translate-y-0\.5 transition-all group cursor-pointer".+?children:"Market POS"\},void 0,!1,\{fileName:"[^"]+",lineNumber:\d+,columnNumber:\d+\},this\)\]\},void 0,!0,\{fileName:"[^"]+",lineNumber:\d+,columnNumber:\d+\},this\)/;

const newButton = `,t.jsxDEV("button",{onClick:()=>r==null?void 0:r("ready-made"),className:"flex flex-col items-center justify-center p-4 sm:p-5 bg-white border border-stone-200 rounded-2xl hover:border-rose-300 hover:shadow-md hover:-translate-y-0.5 transition-all group cursor-pointer",children:[t.jsxDEV("div",{className:"w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-2.5 group-hover:scale-110 group-hover:bg-rose-100 transition-all",children:t.jsxDEV("span",{className:"text-xl sm:text-2xl"},void 0,!1,{fileName:"custom.tsx",lineNumber:1,columnNumber:1},this)},void 0,!1,{fileName:"custom.tsx",lineNumber:2,columnNumber:1},this),t.jsxDEV("span",{className:"text-xs sm:text-sm font-bold text-stone-700 group-hover:text-rose-800",children:"Add Inventory"},void 0,!1,{fileName:"custom.tsx",lineNumber:3,columnNumber:1},this)]},void 0,!0,{fileName:"custom.tsx",lineNumber:4,columnNumber:1},this)`;

if (code.match(marketPosRegex)) {
  code = code.replace(marketPosRegex, (match) => {
    // Instead of rendering a Lucide icon which I don't have the reference for easily, I'll just put an emoji in the span!
    const updatedNewButton = newButton.replace('children:t.jsxDEV("span",{className:"text-xl sm:text-2xl"}', 'children:t.jsxDEV("span",{className:"text-xl sm:text-2xl",children:"🛍️"}');
    return match + updatedNewButton;
  });
  console.log("Injected Add Inventory button.");
} else {
  console.log("Could not find Market POS button.");
}

fs.writeFileSync('assets/index-DvHwwmCa.js', code);
