const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');
code = code.replace(/<\/form>\n\s+<\/div>\n\s+\)\}\;/g, `</form>
        </div>
      )}
      
      {/* Recipes Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {displayedRecipes.map(recipe => {
          const retailPrice = typeof recipe.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe.retailPrice)) || 0);
          const cogs = calculateCogs(recipe.materials, recipe.name);
          const profit = retailPrice - cogs;
          const margin = retailPrice > 0 ? (profit / retailPrice) * 100 : 0;
          
          // Extract yarn usage summary
          const yarnComponents = (recipe.materials || []).filter(rm => {
            const mat = findMaterial(materials, rm.materialId);
            return mat ? (mat.category === 'Yarn' || mat.unit === 'skeins') : (rm.roleName?.toLowerCase().includes('yarn') ?? true);
          });
`);
fs.writeFileSync('src/components/Recipes.tsx', code);
