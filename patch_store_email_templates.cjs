const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const target1 = /const body = \`Hi \$\{payload\.customerName \|\| 'there'\},[\\s\\S]*?Hook & Chain\`;/;
const replace1 = `let body = emailTemplatePlaced
            .replace(/\\{\\{customerName\\}\\}/g, payload.customerName || 'there')
            .replace(/\\{\\{recipeName\\}\\}/g, recipeName)
            .replace(/\\{\\{yarnColor\\}\\}/g, payload.yarnColorName || 'Custom Selection')
            .replace(/\\{\\{orderId\\}\\}/g, payload.id.slice(-6).toUpperCase());`;

code = code.replace(target1, replace1);

const target2 = /const defaultBody = \`Hi \$\{order\.customerName \|\| 'there'\},[\\s\\S]*?Thank you so much for your support!\`;/;
const replace2 = `const defaultBody = emailTemplateCrocheting
      .replace(/\\{\\{customerName\\}\\}/g, order.customerName || 'there')
      .replace(/\\{\\{recipeName\\}\\}/g, recipeName)
      .replace(/\\{\\{yarnColor\\}\\}/g, order.yarnColorName || 'Custom Selection')
      .replace(/\\{\\{orderId\\}\\}/g, order.id.slice(-6).toUpperCase());`;

code = code.replace(target2, replace2);
fs.writeFileSync('src/store.tsx', code);
