const fs = require('fs');
const lines = fs.readFileSync('J9_raw.js', 'utf8').split('\n');

for (let start of [1503, 7314, 7817]) {
  for (let i = start - 40; i < start + 5; i++) {
     if (lines[i] && lines[i].includes('.map(')) {
        console.log(`\nMap at line ${start}: ${lines[i].trim()}`);
     }
  }
}
