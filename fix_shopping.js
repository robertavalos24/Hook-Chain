import fs from 'fs';
let code = fs.readFileSync('src/components/ShoppingList.tsx', 'utf8');

const s = `  const isEverythingStocked = !hasLeopardDeficit && shoppingData.toBuy.length === 0;

  return (
    <div className="bg-white rounded-xl shadow-xs border border-stone-200 overflow-hidden">`;

const r = `  const isEverythingStocked = !hasLeopardDeficit && shoppingData.toBuy.length === 0;

  if (isEverythingStocked) return null;

  return (
    <div className="bg-white rounded-xl shadow-xs border border-stone-200 overflow-hidden">`;

code = code.replace(s, r);
fs.writeFileSync('src/components/ShoppingList.tsx', code);
