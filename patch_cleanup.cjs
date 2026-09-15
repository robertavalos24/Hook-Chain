const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

const cleanupEffect = `  useEffect(() => {
    // ONE-TIME CLEANUP: Purge legacy base64 image cache to free up localStorage quota
    try {
      if (localStorage.getItem("hc_recipe_photos")) {
        localStorage.removeItem("hc_recipe_photos");
        console.log("Cleared bloated hc_recipe_photos from localStorage");
      }
    } catch (e) {
      console.error("Failed to clear localStorage", e);
    }
  }, []);`;

code = code.replace(
  '  const [editTags, setEditTags] = useState<string[]>([]);',
  cleanupEffect + '\n\n  const [editTags, setEditTags] = useState<string[]>([]);'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched cleanup effect");
