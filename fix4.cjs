const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

// Find the function definition for Hn. It might be const Hn = async (e) => { ... }
const regex = /const Hn\s*=\s*(async\s*)?\([^)]*\)\s*=>\s*\{.{0,2000}/i;
let match = regex.exec(code);
if (match) {
    console.log("MATCH:", match[0]);
} else {
    // If we can't find it easily by name because it might be minified differently (wait, Hn is the minified name)
    const regex2 = /Hn\s*=\s*(async\s*)?\([^)]*\)\s*=>\s*\{.{0,2000}/i;
    let match2 = regex2.exec(code);
    if (match2) {
        console.log("MATCH2:", match2[0]);
    }
}
