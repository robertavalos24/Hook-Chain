import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

code = code.replace(
  `alert(\`Sync Complete!\\n\\nMaterials: \${mAdded} Added, \${mUpdated} Updated\\nRecipes: \${rAdded} Added, \${rUpdated} Updated\\nOrders: \${oAdded} Added, \${oUpdated} Updated\`);`,
  `return { success: true, message: \`Sync Complete! Materials: \${mAdded} Added, \${mUpdated} Updated. Recipes: \${rAdded} Added, \${rUpdated} Updated. Orders: \${oAdded} Added, \${oUpdated} Updated.\` };`
);

code = code.replace(
  `alert('Failed to push data. Check console.');`,
  `return { success: false, message: 'Failed to push data. Check console.' };`
);

// We need to change the return type in AppContextType if it's there
code = code.replace(
  `pushAllToCloud: () => Promise<void>;`,
  `pushAllToCloud: () => Promise<{success: boolean, message: string} | void>;`
);

fs.writeFileSync('src/store.tsx', code);
