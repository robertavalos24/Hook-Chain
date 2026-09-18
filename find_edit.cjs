const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('index-') && f.endsWith('.js'));
for (const f of files) {
  const content = fs.readFileSync('dist/assets/' + f, 'utf8');
  const idx = content.indexOf('Edit Ready-Made Item');
  if (idx !== -1) {
    console.log(`Found in ${f}`);
    console.log(content.substring(idx - 500, idx + 500));
  }
}
