import fs from 'fs';
let code = fs.readFileSync('src/components/ShoppingList.tsx', 'utf8');

code = code.replace(`import { findMaterial } from '../utils/pricing';`, `import { findMaterial } from '../store';`);

fs.writeFileSync('src/components/ShoppingList.tsx', code);
