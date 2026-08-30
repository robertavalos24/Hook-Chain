import fs from 'fs';

let code = fs.readFileSync('src/components/ShoppingList.tsx', 'utf8');

const search = `    activeOrders.forEach(order => {
      const recipe = recipes.find(r => r.id === order.recipeId);
      let matsToUse = order.actualMaterials;
      if (!matsToUse || matsToUse.length === 0) {
        matsToUse = recipe?.materials || [];
      }
      
      const recipeNameLower = (recipe?.name || '').toLowerCase();
      const orderYarnNameLower = (order.yarnColorName || '').toLowerCase();
      
      matsToUse.forEach(rm => {
        if (!rm.materialId) return;
        const mat = findMaterial(materials, rm.materialId);
        const matNameLower = (mat?.name || '').toLowerCase();
        
        const isLeopard = matNameLower.includes('leopard') || matNameLower.includes('lepard') || orderYarnNameLower.includes('leopard') || orderYarnNameLower.includes('lepard');
        
        if (isLeopard) {
          // Calculate exact grams for this bag
          let grams = 0;
          if (recipeNameLower.includes('chelsea mini') || recipeNameLower.includes('mini')) {
            grams = 200; // 25% of 800g
          } else if (recipeNameLower.includes('clutch') || recipeNameLower.includes('sam')) {
            grams = 300; // All Clutches use 300 grams
          } else if (recipeNameLower.includes('double')) {
            grams = 800; // Chelsea Double uses 800g
          } else if (recipeNameLower.includes('chelsea')) {
            grams = 600; // Chelsea uses 600g (75% of 800g)
          } else {
            // Default from quantity: if quantity is fraction of 800g or in packs
            const qty = rm.quantity || 1;
            grams = qty <= 1 ? qty * 800 : (qty <= 4 ? qty * 200 : qty);
          }
          
          totalLeopardGramsNeeded += grams;
          leopardOrdersBreakdown.push({
            orderId: order.id,
            bagName: recipe?.name || 'Handcrafted Bag',
            grams
          });
        } else {
          // Non-leopard material
          const currentReq = requiredMap.get(rm.materialId) || 0;
          requiredMap.set(rm.materialId, currentReq + (rm.quantity || 1));
        }
      });
    });`;

const replace = `    activeOrders.forEach(order => {
      const recipe = recipes.find(r => r.id === order.recipeId);
      let matsToUse = order.actualMaterials;
      if (!matsToUse || matsToUse.length === 0) {
        matsToUse = recipe?.materials || [];
      }
      
      const recipeNameLower = (recipe?.name || '').toLowerCase();
      const orderYarnNameLower = (order.yarnColorName || '').toLowerCase();
      const isClutch = recipeNameLower.includes('clutch') || recipeNameLower.includes('sam');
      
      // If it's a clutch, ensure a purse frame is tracked
      if (isClutch) {
        const frameMat = materials.find(m => m.name.toLowerCase().includes('purse frame') || m.name.toLowerCase().includes('clutch frame'));
        if (frameMat) {
           // We dynamically add 1 frame to requirements if not already in matsToUse
           if (!matsToUse.find(rm => rm.materialId === frameMat.id)) {
              matsToUse = [...matsToUse, { materialId: frameMat.id, quantity: 1, roleName: 'Purse Frame' }];
           }
        }
      }
      
      matsToUse.forEach(rm => {
        if (!rm.materialId) return;
        const mat = findMaterial(materials, rm.materialId);
        const matNameLower = (mat?.name || '').toLowerCase();
        
        const isLeopard = matNameLower.includes('leopard') || matNameLower.includes('lepard') || orderYarnNameLower.includes('leopard') || orderYarnNameLower.includes('lepard');
        const isYarn = mat?.category === 'Yarn';
        
        if (isLeopard) {
          // Calculate exact grams for this bag
          let grams = 0;
          if (recipeNameLower.includes('chelsea mini') || recipeNameLower.includes('mini')) {
            grams = 200;
          } else if (isClutch) {
            grams = 300;
          } else if (recipeNameLower.includes('double')) {
            grams = 800;
          } else if (recipeNameLower.includes('chelsea')) {
            grams = 600;
          } else {
            const qty = rm.quantity || 1;
            grams = qty <= 1 ? qty * 800 : (qty <= 4 ? qty * 200 : qty);
          }
          
          totalLeopardGramsNeeded += grams;
          leopardOrdersBreakdown.push({
            orderId: order.id,
            bagName: recipe?.name || 'Handcrafted Bag',
            grams
          });
        } else if (isClutch && isYarn) {
          // All Clutches use 300 grams of Yarn
          const currentReq = requiredMap.get(rm.materialId) || 0;
          requiredMap.set(rm.materialId, currentReq + 300);
        } else if (isClutch && (matNameLower.includes('purse frame') || matNameLower.includes('clutch frame'))) {
          // All Clutches use 1 Purse Frame
          const currentReq = requiredMap.get(rm.materialId) || 0;
          requiredMap.set(rm.materialId, currentReq + 1);
        } else {
          // Non-leopard material
          const currentReq = requiredMap.get(rm.materialId) || 0;
          requiredMap.set(rm.materialId, currentReq + (rm.quantity || 1));
        }
      });
    });`;

code = code.replace(search, replace);
fs.writeFileSync('src/components/ShoppingList.tsx', code);
