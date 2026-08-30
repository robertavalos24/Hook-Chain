const fs = require('fs');
let code = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

// Add isPattern: true to leopard/cheetah
code = code.replace(
  /if \(n\.includes\('leopard'\) \|\| n\.includes\('cheetah'\)\) return \{ bg: 'url\("https:\/\/www\.transparenttextures\.com\/patterns\/leopard-pattern\.png"\), #D8C3A5', border: '#8B4513' \};/g,
  'if (n.includes(\'leopard\') || n.includes(\'cheetah\')) return { bg: \'url("https://www.transparenttextures.com/patterns/leopard-pattern.png"), #D8C3A5\', border: \'#8B4513\', isPattern: true };'
);

// Make tryCompress guarantee under 45000
const tryCompressOld = `          if (dataUrl.length > 45000 && currentQuality > 0.1) {
            currentQuality -= 0.15;
            currentWidth = Math.max(1, Math.round(currentWidth * 0.8));
            currentHeight = Math.max(1, Math.round(currentHeight * 0.8));
            canvas.width = currentWidth;
            canvas.height = currentHeight;
            ctx.drawImage(img, 0, 0, currentWidth, currentHeight);
            return tryCompress();
          }
          return dataUrl;`;

const tryCompressNew = `          if (dataUrl.length > 45000) {
            if (currentQuality > 0.1) currentQuality -= 0.15;
            currentWidth = Math.max(10, Math.round(currentWidth * 0.6));
            currentHeight = Math.max(10, Math.round(currentHeight * 0.6));
            canvas.width = currentWidth;
            canvas.height = currentHeight;
            ctx.drawImage(img, 0, 0, currentWidth, currentHeight);
            return tryCompress();
          }
          return dataUrl;`;

code = code.replace(tryCompressOld, tryCompressNew);

fs.writeFileSync('src/utils/imageUtils.ts', code);
console.log("Patched imageUtils");
