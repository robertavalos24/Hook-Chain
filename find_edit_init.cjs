const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('index-') && f.endsWith('.js'));
for (const f of files) {
  const content = fs.readFileSync('dist/assets/' + f, 'utf8');
  const idx = content.indexOf('imageUrl:Ne,galleryImages:F');
  if (idx !== -1) {
    console.log(`Found in ${f}`);
    // Let's find the function that contains this
    const startIdx = content.lastIndexOf('function', idx);
    console.log(content.substring(startIdx, idx + 200));
  }
}
