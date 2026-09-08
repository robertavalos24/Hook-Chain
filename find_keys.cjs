const fs = require('fs');
const code = fs.readFileSync('J9_raw.js', 'utf8');
const lines = code.split('\n');

for(let i=0; i<lines.length; i++) {
  if (lines[i].includes('fileName:')) {
    let filePath = lines[i];
    let lineNo = lines[i+1];
    let colNo = lines[i+2];
    
    // go up to find the key
    // the structure is: type, props, key, isStatic, source, self
    // fileName is in the source object (5th arg).
    // key is the 3rd arg.
    let keyLineIdx = i - 4; // assuming each arg is on a separate line roughly
    // this is a bit too fragile.
  }
}
