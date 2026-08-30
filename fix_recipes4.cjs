const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

// I am just going to write a very simple regex search and replace for the `</form>` block.
// Wait, parse tags says:
// Mismatched closing tag at line 681 : </div> Expected closing for: form from line 464
// Mismatched closing tag at line 754 : </form> Expected closing for: div from line 463

const formTarget = /<\/form>[\s\S]*?\}\)/;
const formReplace = `</form>
        </div>
      )}`
code = code.replace(formTarget, formReplace);
fs.writeFileSync('src/components/Recipes.tsx', code);
