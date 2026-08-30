const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const targetRegex = /setOrders\(prev => \[payload, \.\.\.prev\]\);\s+syncToGas\('addOrder', payload\);\s+return payload;/g;

const replaceStr = `setOrders(prev => [payload, ...prev]);
    syncToGas('addOrder', payload);
    
    // Auto-send placement email
    if (payload.customerContact && payload.customerContact.includes('@')) {
      setTimeout(async () => {
        try {
          const recipeName = recipes.find(r => r.id === payload.recipeId)?.name || 'Custom Bag';
          const subject = \`🧶 Order Received: Your Handcrafted \${recipeName}!\`;
          const body = \`Hi \${payload.customerName || 'there'},\n\nWe have received your order for the handcrafted \${recipeName} (Color/Yarn: \${payload.yarnColorName || 'Custom Selection'})!\n\nOrder ID: #\${payload.id.slice(-6).toUpperCase()}\n\nWe will reach out with another update as soon as we start crocheting your bag. Thank you so much for your support!\n\nBest,\nHook & Chain\`;
          
          await fetch('/api/email/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ to: payload.customerContact.trim(), subject, body })
          });
        } catch(e) { console.error('Failed to send placement email', e); }
      }, 1000);
    }
    
    return payload;`;

code = code.replace(targetRegex, replaceStr);
fs.writeFileSync('src/store.tsx', code);
