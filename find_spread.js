const fs = require('fs');
const glob = require('glob');
const files = glob.sync('src/**/*.tsx');
files.forEach(file => {
  const content = fs.readFileSync(file, 'utf-8');
  if (content.match(/<[A-Za-z0-9_.]+\s+[^>]*\{\.\.\.[^>]*>/)) {
    console.log("Found in", file);
  }
});
