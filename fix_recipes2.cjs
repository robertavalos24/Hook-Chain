const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

// I replaced `return (` through to `})()}` with `return null;\n              })()}` which meant it matched exactly the advanced pricing block, but maybe it messed up the div structure because it left an unbalanced `{(() => {` block without an opening or closing div in the right spot?
// Let me look at the code context around 550
// Actually, earlier I messed up the `return (` that returned the div. Let me just replace the entire IIFE.

code = code.replace(/\{\(\(\) => \{[\s\S]*?return null;\n\s+\}\)\(\)\}/, '');

code = code.replace(/<\/form>\n\s+<\/div>\n\s+\)\}/, `</form>
        </div>
      </div>
      )}`);

// At the end
code += '\n</div>\n';

fs.writeFileSync('src/components/Recipes.tsx', code);
