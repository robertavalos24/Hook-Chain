import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

code = code.replace(
  `        await syncToGas('addMaterial', m);`,
  `        await syncToGas('updateMaterial', m);`
);

code = code.replace(
  `        await syncToGas('addRecipe', r);`,
  `        await syncToGas('updateRecipe', r);`
);

code = code.replace(
  `        await syncToGas('addOrder', o);`,
  `        await syncToGas('updateOrder', o);`
);

fs.writeFileSync('src/store.tsx', code);
