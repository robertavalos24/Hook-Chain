const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const targetStr = `                  <button 
                    onClick={() => handleEdit(recipe)}
                    className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-stone-700 shadow-xs transition-colors cursor-pointer"
                    title="Edit Recipe"
                  >
                    <Pencil size={13} />
                  </button>`;

const replacement = `                  <button 
                    onClick={() => handleDuplicate(recipe)}
                    className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-stone-700 shadow-xs transition-colors cursor-pointer"
                    title="Duplicate Recipe"
                  >
                    <Copy size={13} />
                  </button>
                  <button 
                    onClick={() => handleEdit(recipe)}
                    className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-stone-700 shadow-xs transition-colors cursor-pointer"
                    title="Edit Recipe"
                  >
                    <Pencil size={13} />
                  </button>`;

if(code.includes(targetStr)) {
  code = code.replace(targetStr, replacement);
  fs.writeFileSync('src/components/Recipes.tsx', code);
  console.log("Patched duplicate button.");
} else {
  console.log("Could not find target string.");
}
