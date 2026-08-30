const fs = require('fs');
const code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const lines = code.split('\n');
let formCount = 0;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('<form')) formCount++;
  if (line.includes('</form>')) formCount--;
  if (formCount < 0) {
    console.log('Negative form count at line', i + 1, 'line content:', line);
    formCount = 0;
  }
}
console.log('Final form count:', formCount);
