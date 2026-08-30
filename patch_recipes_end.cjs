const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const target = /\s*\)\;\s*\}\s*$/;
const replace = `
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
`;
code = code.replace(target, replace);
fs.writeFileSync('src/components/Recipes.tsx', code);
