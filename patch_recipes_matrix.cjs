const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

// Remove showFormYarnMatrix block
const formMatrixTarget = /\{\/\* Toggle Yarn Matrix in Form \*\/\}[\s\S]*?\{\/\* END Toggle Yarn Matrix in Form \*\/\}/;
// Actually I don't see an END comment. Let's do it using exact regex replacement.
// Instead of complex regex, I can use a simpler approach. I'll search for the div that starts with pt-3 and contains the toggle.
code = code.replace(/\{\/\* Toggle Yarn Matrix in Form \*\/\}[\s\S]*?<\/div>\n\s+<\/div>\n\s+\)\}\n\s+<\/div>/, '');

const interactiveMatrixTarget = /\{\/\* Interactive Yarn Types & 70% Margin Protection Matrix \*\/\}[\s\S]*?<\/div>\n\s+<\/div>\n\s+\)\}\n\s+<\/div>/;
code = code.replace(interactiveMatrixTarget, '');

fs.writeFileSync('src/components/Recipes.tsx', code);
