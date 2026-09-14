import fs from 'fs';
console.log("Checking for 'alert(' in main bundle...");
const content = fs.readFileSync('dist/assets/' + fs.readdirSync('dist/assets').find(f => f.endsWith('.js')), 'utf8');
if (content.includes('alert(')) {
    console.log("Found alert() calls");
} else {
    console.log("No alert() calls found");
}
