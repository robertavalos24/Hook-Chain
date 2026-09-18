const fs = require('fs');
let code = fs.readFileSync('src/ReadyMadeBuilderModal.tsx', 'utf8');

// Fix 1: Fallback image URL when saving
code = code.replace(
  'imageUrl: photoUrl || undefined,',
  'imageUrl: photoUrl || (galleryUrls.length > 0 ? galleryUrls[0] : undefined),'
);

// Fix 2: Fallback in the live preview window
code = code.replace(
  '{photoUrl ? (',
  '{(photoUrl || galleryUrls[0]) ? ('
);
code = code.replace(
  '<img src={photoUrl} alt="Preview" className="w-full h-full object-cover" />',
  '<img src={photoUrl || galleryUrls[0]} alt="Preview" className="w-full h-full object-cover" />'
);

fs.writeFileSync('src/ReadyMadeBuilderModal.tsx', code);
console.log("Patched ReadyMadeBuilderModal");
