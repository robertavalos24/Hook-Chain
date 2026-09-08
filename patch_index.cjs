const fs = require('fs');
let code = fs.readFileSync('index.html', 'utf8');

const target1 = 'var badge = document.createElement("div");';
const replacement1 = 'var badge = document.createElement("div");\n        var bottomPos = window.innerWidth < 768 ? "120px" : "18px";';

const target2 = 'badge.style.cssText = `position: fixed; bottom: 18px; right: 18px;';
const replacement2 = 'badge.style.cssText = `position: fixed; bottom: ${bottomPos}; right: 18px;';

const target3 = 'badge.style.borderColor = isTest ? \'#fde047\' : \'#10b981\';';
const replacement3 = 'badge.style.borderColor = isTest ? \'#fde047\' : \'#10b981\';\n        badge.style.bottom = window.innerWidth < 768 ? "120px" : "18px";';

if (code.includes(target1) && code.includes(target2) && code.includes(target3)) {
    code = code.replace(target1, replacement1);
    code = code.replace(target2, replacement2);
    code = code.replace(target3, replacement3);
    fs.writeFileSync('index.html', code);
    console.log("Successfully patched index.html for responsive badge positioning.");
} else {
    console.log("Target not found!");
}
