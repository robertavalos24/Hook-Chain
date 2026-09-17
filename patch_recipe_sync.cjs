const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

const syncCode = `
    // 2. Propagate to AppContext and Firestore backend
    if (updatedRecipe.category === "Handle" || updatedRecipe.category === "Strap") {
      fetch("/api/variations")
        .then(res => res.json())
        .then(data => {
          if (data.success && data.data) {
            const existing = data.data.find((v: any) => v.name.toLowerCase() === updatedRecipe.name.toLowerCase());
            if (existing) {
              fetch(\`/api/variations/\${existing.id}\`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  surcharge: parseFloat(String(updatedRecipe.surcharge || 0)) || 0,
                  imageUrl: updatedRecipe.imageUrl || null
                })
              }).catch(err => console.error("Auto-sync update failed", err));
            } else {
              fetch("/api/variations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: updatedRecipe.name,
                  surcharge: parseFloat(String(updatedRecipe.surcharge || 0)) || 0,
                  isActive: true,
                  imageUrl: updatedRecipe.imageUrl || null
                })
              }).catch(err => console.error("Auto-sync create failed", err));
            }
          }
        }).catch(err => console.error("Auto-sync load failed", err));
    }
`;

code = code.replace(
  '// 2. Propagate to AppContext and Firestore backend',
  syncCode + '\n    // Propagate to AppContext'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched RecipeBuilderMatrix.tsx auto sync");
