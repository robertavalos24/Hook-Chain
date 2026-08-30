const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const targetStr = `      } else {
        if (rawImg && typeof rawImg === 'string') {
          cleanImage = cleanImageUrl(rawImg) || undefined;
        }
      }`;

const newStr = `      } else {
        if (rawImg && typeof rawImg === 'string') {
          cleanImage = cleanImageUrl(rawImg) || undefined;
        }
      }
      
      const lowerMNameCheck = String(m.name || m['Material Name'] || '').toLowerCase();
      if ((lowerMNameCheck.includes('leopard') || lowerMNameCheck.includes('cheetah')) && (!cleanImage || cleanImage.includes('placeholder'))) {
        cleanImage = "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Leopard_pattern.svg/200px-Leopard_pattern.svg.png";
      }`;

code = code.replace(targetStr, newStr);

// Also remove the old block I added
code = code.replace(`      // Auto-inject reliable leopard print texture if missing or broken
      const lowerMNameCheck = String(m.name || m['Material Name'] || '').toLowerCase();
      if ((lowerMNameCheck.includes('leopard') || lowerMNameCheck.includes('cheetah')) && (!rawImg || String(rawImg).includes('placeholder'))) {
        cleanImage = "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Leopard_pattern.svg/200px-Leopard_pattern.svg.png";
      }`, '');

fs.writeFileSync('src/store.tsx', code);
