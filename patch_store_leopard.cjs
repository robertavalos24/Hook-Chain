const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

code = code.replace(
  /cleanImage = "https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/c\/c5\/Leopard_pattern\.svg\/200px-Leopard_pattern\.svg\.png";/g,
  'cleanImage = "/leopard.jpg";'
);

fs.writeFileSync('src/store.tsx', code);
