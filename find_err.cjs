const fs = require('fs');
const parser = require('@babel/parser');
const code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

try {
  parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  console.log("No syntax error found by Babel!");
} catch (e) {
  console.log("Babel parse error:", e.message);
  console.log("Location:", e.loc);
  
  if (e.loc) {
      const lines = code.split('\n');
      const line = lines[e.loc.line - 1];
      console.log(line.substring(Math.max(0, e.loc.column - 50), e.loc.column + 50));
  }
}
