const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  'const { name, surcharge, isActive } = req.body;',
  'const { name, surcharge, isActive, imageUrl } = req.body;'
);

code = code.replace(
  '      isActive: Boolean(isActive),',
  '      isActive: Boolean(isActive),\n      imageUrl: imageUrl ? String(imageUrl) : null,'
);

code = code.replace(
  'const { name, surcharge, isActive } = req.body;',
  'const { name, surcharge, isActive, imageUrl } = req.body;'
); // Replace the second occurrence in PUT

code = code.replace(
  '    if (isActive !== undefined) updateData.isActive = Boolean(isActive);',
  '    if (isActive !== undefined) updateData.isActive = Boolean(isActive);\n    if (imageUrl !== undefined) updateData.imageUrl = imageUrl ? String(imageUrl) : null;'
);

fs.writeFileSync('server.ts', code);
console.log("Patched server.ts with imageUrl support.");
