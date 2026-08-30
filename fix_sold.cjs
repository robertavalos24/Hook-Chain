const fs = require('fs');
let code = fs.readFileSync('src/components/ReadyMadeInventory.tsx', 'utf8');

code = code.replace(
/    const handleMarkAsSold = \(bag\) => \{[\s\S]*?    \}\);\n  \};/,
`    const handleMarkAsSold = (bag) => {
    if ((bag.stock || 0) <= 0) return;
    
    // Deduct stock
    handleAdjustStock(bag, -1);
    
    // Create an order
    const retailPrice = bag.retailSurcharge || 0;
    
    const descLines = bag.description ? bag.description.split('\\n') : [];
    let bagModel = bag.name;
    let color = '';
    
    for (const line of descLines) {
       if (line.startsWith('Base Bag: ')) bagModel = line.replace('Base Bag: ', '');
       if (line.startsWith('Color/Yarn: ')) color = line.replace('Color/Yarn: ', '');
    }
    
    addOrder({
      customerName: 'In-Person Sale',
      recipeId: bag.id,
      status: 'Paid & Complete',
      customPrice: retailPrice,
      yarnColorName: color,
      notes: \`Ready-Made Bag Sale\\nModel: \${bagModel}\\nColor: \${color || 'N/A'}\\nRetail Value: $\${retailPrice.toFixed(2)}\`,
      deliveryMethod: 'pickup',
      source: 'manual'
    });
  };`
);

fs.writeFileSync('src/components/ReadyMadeInventory.tsx', code);
