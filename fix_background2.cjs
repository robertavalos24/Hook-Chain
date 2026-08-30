const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace style={{ background: activeColorSwatch.bg }} for patterns and solid colors

code = code.replace(/style=\{\{ background: activeColorSwatch\.bg \}\}/g, 
  "style={ activeColorSwatch.isPattern ? { backgroundImage: activeColorSwatch.bg, backgroundSize: '150px' } : { backgroundColor: activeColorSwatch.bg } }");

code = code.replace(/style=\{\{ background: !yarn\.imageUrl \? swatch\.bg : undefined \}\}/g, 
  "style={ !yarn.imageUrl ? (swatch.isPattern ? { backgroundImage: swatch.bg, backgroundSize: 'cover' } : { backgroundColor: swatch.bg }) : undefined }");

code = code.replace(/style=\{\{ background: colorMode === 'preset' \? activeColorSwatch\.bg \|\| '#d6d3d1' : '#d6d3d1' \}\}/g, 
  "style={ (colorMode === 'preset' && activeColorSwatch.isPattern) ? { backgroundImage: activeColorSwatch.bg, backgroundSize: 'cover' } : { backgroundColor: colorMode === 'preset' ? (activeColorSwatch.bg || '#d6d3d1') : '#d6d3d1' } }");

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched background specific properties.");
