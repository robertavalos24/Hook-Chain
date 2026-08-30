const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

// I can see the extra closing div in my replacement:
// </form>\n        </div>\n      </div>\n      )}
// Wait, no. isAdding is rendered inside a div:
/*
      {isAdding && (
        <div className="...">
          ...
          <form ...>
          ...
          </form>
        </div>
      )}
*/
// It should be 1 div inside the {isAdding && ( block. I put two!
code = code.replace(/<\/form>\n\s+<\/div>\n\s+<\/div>\n\s+\)\}/, `</form>
        </div>
      )}`);

fs.writeFileSync('src/components/Recipes.tsx', code);
