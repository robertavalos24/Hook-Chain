const fs = require('fs');
const code = fs.readFileSync('index.html', 'utf8');

const lines = code.split('\n');
let newLines = [];
let skip = false;

for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('// FLOATING CORNER BADGE (Admin Only)')) {
        skip = true;
    }
    
    if (skip && lines[i].includes('// Check admin status every second')) {
        skip = false;
        // The closing bracket '      }' before this line was for 'if (adminAuth) {' or similar? 
        // Wait, looking at index.html...
    }
    
    if (!skip) {
        newLines.push(lines[i]);
    }
}

// Let's do it via targeted replace
let finalCode = fs.readFileSync('index.html', 'utf8');
const startIdx = finalCode.indexOf('// FLOATING CORNER BADGE (Admin Only)');
const endIdx = finalCode.indexOf('// Check admin status every second');

if (startIdx !== -1 && endIdx !== -1) {
    // Need to preserve the closing bracket if there is one. 
    // Let's look exactly at the lines before 'Check admin status every second'.
    const section = finalCode.substring(startIdx, endIdx);
    
    // There is a '}      // Check admin status every second'
    // Actually the '}' belongs to the `if (isTest) {...}` from above, or `if (adminAuth)`?
    
    finalCode = finalCode.substring(0, startIdx) + finalCode.substring(finalCode.lastIndexOf('}', endIdx));
    fs.writeFileSync('index.html', finalCode);
    console.log("Successfully removed floating badge!");
}
