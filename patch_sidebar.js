import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const lockBtnRegex = /t\.jsxDEV\("button",\{onClick:\(\)=>\{Q\(!1\),h\(\)\},className:"w-full flex items-center justify-center gap-2 px-3 py-1\.5 rounded-lg text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-rose-300 border border-rose-900\/40 transition-colors cursor-pointer",children:\[t\.jsxDEV\(Kp,\{size:13\},void 0,!1,\{fileName:"[^"]+",lineNumber:\d+,columnNumber:\d+\},this\),t\.jsxDEV\("span",\{children:"Lock Dashboard"\},void 0,!1,\{fileName:"[^"]+",lineNumber:\d+,columnNumber:\d+\},this\)\]\},void 0,!0,\{fileName:"[^"]+",lineNumber:\d+,columnNumber:\d+\},this\)/g;

let count = 0;
code = code.replace(lockBtnRegex, (match) => {
  count++;
  return `t.jsxDEV("div",{className:"w-full text-center mt-2 mb-2 text-[10px] text-stone-500/70 font-mono tracking-wider",children:"v1.1 (Updated: Sept 14)"},void 0,!1,{fileName:"version.tsx",lineNumber:1,columnNumber:1},this),` + match;
});

console.log('Patched Sidebar version number (above lock button). Replacements:', count);
fs.writeFileSync('assets/index-DvHwwmCa.js', code);
