import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

const s = `  const actualRevenue = completedOrders.filter(o => o.status !== 'Unpaid & Complete').reduce((sum, order) => {
    const recipe = recipes.find(r => r.id === order.recipeId);
    const price = typeof recipe?.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe?.retailPrice)) || 0);
    return sum + price;
  }, 0);`;

const r = `  const actualRevenue = completedOrders.filter(o => o.status !== 'Unpaid & Complete').reduce((sum, order) => {
    const recipe = recipes.find(r => r.id === order.recipeId);
    const price = typeof order.customPrice === 'number' ? order.customPrice : (typeof recipe?.retailPrice === 'number' ? recipe.retailPrice : (parseFloat(String(recipe?.retailPrice)) || 0));
    return sum + price;
  }, 0);`;

code = code.replace(s, r);
fs.writeFileSync('src/components/Dashboard.tsx', code);
