const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const target = /<\/form>\n\s+<\/div>\n\s+<\/div>\n\s+<\/div>\n\s+\)\}/;
const replace = `</form>
        </div>
      )}`;
code = code.replace(target, replace);
fs.writeFileSync('src/components/Recipes.tsx', code);
