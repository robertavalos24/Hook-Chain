const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const target1 = "const body = `Hi ${payload.customerName || 'there'},\\n\\nWe have received your order for the handcrafted ${recipeName} (Color/Yarn: ${payload.yarnColorName || 'Custom Selection'})!\\n\\nOrder ID: #${payload.id.slice(-6).toUpperCase()}\\n\\nWe will reach out with another update as soon as we start crocheting your bag. Thank you so much for your support!\\n\\nBest,\\nHook & Chain`;";
const replace1 = `const body = emailTemplatePlaced
            .replace(/\\{\\{customerName\\}\\}/g, payload.customerName || 'there')
            .replace(/\\{\\{recipeName\\}\\}/g, recipeName)
            .replace(/\\{\\{yarnColor\\}\\}/g, payload.yarnColorName || 'Custom Selection')
            .replace(/\\{\\{orderId\\}\\}/g, payload.id.slice(-6).toUpperCase());`;

const target2 = "const defaultBody = `Hi ${order.customerName || 'there'},\\n\\nGreat news! We have officially started crocheting your custom handcrafted bag:\\n• Bag Model: ${recipeName}\\n• Color / Yarn: ${order.yarnColorName || 'Custom Selection'}\\n• Order ID: #${order.id.slice(-6).toUpperCase()}\\n\\nWe take great care in handcrafting every stitch to perfection. We will notify you as soon as your order is completed and ready!\\n\\nThank you so much for your support!`;";
const replace2 = `const defaultBody = emailTemplateCrocheting
      .replace(/\\{\\{customerName\\}\\}/g, order.customerName || 'there')
      .replace(/\\{\\{recipeName\\}\\}/g, recipeName)
      .replace(/\\{\\{yarnColor\\}\\}/g, order.yarnColorName || 'Custom Selection')
      .replace(/\\{\\{orderId\\}\\}/g, order.id.slice(-6).toUpperCase());`;

code = code.replace(target1, replace1);
code = code.replace(target2, replace2);

fs.writeFileSync('src/store.tsx', code);
