import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

code = code.replace(
  `        await syncToGas('updateMaterial', m);`,
  `        await syncToGas('addMaterial', m);`
);

code = code.replace(
  `        await syncToGas('updateRecipe', r);`,
  `        await syncToGas('addRecipe', r);`
);

code = code.replace(
  `        await syncToGas('updateOrder', o);`,
  `        await syncToGas('addOrder', o);`
);

fs.writeFileSync('src/store.tsx', code);
