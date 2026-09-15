const fs = require('fs');
const code = fs.readFileSync('script_5.js', 'utf8');

let stack = [];
for (let i = 0; i < code.length; i++) {
  if (code[i] === '{' || code[i] === '(' || code[i] === '[') {
    stack.push({ char: code[i], line: code.substring(0, i).split('\n').length });
  } else if (code[i] === '}' || code[i] === ')' || code[i] === ']') {
    const last = stack.pop();
    if (!last) {
      console.log(`Unmatched closing ${code[i]} at line ${code.substring(0, i).split('\n').length}`);
    } else {
      const match = { '}': '{', ')': '(', ']': '[' }[code[i]];
      if (last.char !== match) {
        console.log(`Mismatched ${code[i]} at line ${code.substring(0, i).split('\n').length}, expected closing for ${last.char} from line ${last.line}`);
      }
    }
  }
}
if (stack.length > 0) {
  console.log(`Unmatched opening ${stack[0].char} at line ${stack[0].line}`);
}
