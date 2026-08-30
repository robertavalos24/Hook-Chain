const fs = require('fs');
let code = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

code = code.replace(/if \(n\.includes\('leopard'\) \|\| n\.includes\('cheetah'\)\) return \{ bg: 'url\("https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/c\/c5\/Leopard_pattern\.svg\/200px-Leopard_pattern\.svg\.png"\)', border: '#8B4513', isPattern: true \};/g, 
  "if (n.includes('leopard') || n.includes('cheetah')) return { bg: 'url(\"/leopard.jpg\")', border: '#8B4513', isPattern: true };");

fs.writeFileSync('src/utils/imageUtils.ts', code);
