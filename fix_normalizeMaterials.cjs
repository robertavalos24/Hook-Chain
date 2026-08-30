const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const targetStr = `      const isReadyMade = cat === 'Ready-Made Bags' || m.unit === 'bags';
      
      if (isReadyMade) {`;

const newStr = `      const isReadyMade = cat === 'Ready-Made Bags' || m.unit === 'bags';
      
      // Auto-inject reliable leopard print texture if missing or broken
      const lowerMNameCheck = String(m.name || m['Material Name'] || '').toLowerCase();
      if ((lowerMNameCheck.includes('leopard') || lowerMNameCheck.includes('cheetah')) && (!rawImg || String(rawImg).includes('placeholder'))) {
        cleanImage = "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Leopard_pattern.svg/200px-Leopard_pattern.svg.png";
      }

      if (isReadyMade) {`;

code = code.replace(targetStr, newStr);
fs.writeFileSync('src/store.tsx', code);
