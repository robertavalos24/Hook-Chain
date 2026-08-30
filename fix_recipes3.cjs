const fs = require('fs');
let content = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const target = `{recipe.notes && recipe.notes.trim() !== '' && recipe.notes.trim() !== '[]' && recipe.notes.trim() !== '{}' && (`;
const replacement = `{recipe.yarnLengthYards && recipe.yarnLengthYards > 0 && (
                    <div className="mt-3 text-[11px] text-stone-600 bg-blue-50/80 border border-blue-200/60 p-2 rounded-lg">
                      <span className="font-bold text-stone-700">Required Yarn: </span>{recipe.yarnLengthYards} yards
                    </div>
                  )}

                  {recipe.notes && recipe.notes.trim() !== '' && recipe.notes.trim() !== '[]' && recipe.notes.trim() !== '{}' && (`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/Recipes.tsx', content);
