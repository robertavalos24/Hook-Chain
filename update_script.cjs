const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const regex = /let cleanImage: string \| undefined = undefined;[\s\S]*?saveReadyMadeBagPhoto\(matId, matName, cleanImage\);\s*\}\s*\}\s*\}/;

const replacement = `let cleanImage: string | undefined = undefined;
      const rawImg = m.imageUrl || m['Image URL'] || m['imageUrl'] || m.image || m.photo || existing?.imageUrl || undefined;
      const matId = String(m.id || '');
      const matName = String(m.name || m['Material Name'] || '');
      const isReadyMade = cat === 'Ready-Made Bags' || m.unit === 'bags';
      
      if (isReadyMade) {
        const storedUserPhoto = getReadyMadeBagPhoto(matId, matName);
        if (storedUserPhoto) {
          cleanImage = cleanImageUrl(storedUserPhoto) || undefined;
        } else if (rawImg && typeof rawImg === 'string') {
          cleanImage = cleanImageUrl(rawImg) || undefined;
          if (cleanImage) {
            saveReadyMadeBagPhoto(matId, matName, cleanImage);
          }
        }
      } else {
        if (rawImg && typeof rawImg === 'string') {
          cleanImage = cleanImageUrl(rawImg) || undefined;
        }
      }`;

if (regex.test(code)) {
    code = code.replace(regex, replacement);
    fs.writeFileSync('src/store.tsx', code, 'utf8');
    console.log("Success");
} else {
    console.log("Target not found");
}
