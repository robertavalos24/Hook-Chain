const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const startIdx = code.indexOf('function J9({');
if (startIdx === -1) {
  console.log("J9 not found");
  process.exit(1);
}
let braceCount = 0;
let endIdx = -1;
let inString = false;
let stringChar = '';
for(let i = startIdx; i < code.length; i++) {
  const char = code[i];
  if (inString) {
    if (char === stringChar && code[i-1] !== '\\') {
      inString = false;
    }
  } else {
    if (char === '"' || char === "'" || char === '`') {
      inString = true;
      stringChar = char;
    } else if (char === '{') {
      braceCount++;
    } else if (char === '}') {
      braceCount--;
      if (braceCount === 0 && braceCount !== -1) {
        endIdx = i;
        break;
      }
    }
  }
}
if (endIdx !== -1) {
  fs.writeFileSync('J9_component_full.js', code.substring(startIdx, endIdx + 1));
  console.log("Extracted J9_component_full.js");
}
