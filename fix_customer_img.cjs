const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// 1. Calculate cleaned img
code = code.replace(
  'const swatch = getYarnColorSwatch(cleanName);',
  'const swatch = getYarnColorSwatch(cleanName);\n                        const cleanedImg = yarn.imageUrl ? cleanImageUrl(yarn.imageUrl) : "";'
);

// 2. Replace !yarn.imageUrl with !cleanedImg for style
code = code.replace(
  /style=\{ \!yarn\.imageUrl \? \(swatch\.isPattern \? \{ backgroundImage: swatch\.bg, backgroundSize: 'cover' \} : \{ backgroundColor: swatch\.bg \}\) : undefined \}/g,
  "style={ !cleanedImg ? (swatch.isPattern ? { backgroundImage: swatch.bg, backgroundSize: 'cover' } : { backgroundColor: swatch.bg }) : undefined }"
);

// 3. Replace {yarn.imageUrl && ( ... )} with {cleanedImg && ( ... )}
code = code.replace(
  /\{yarn\.imageUrl && \(\s*<img\s*src=\{cleanImageUrl\(yarn\.imageUrl\)\}/g,
  "{cleanedImg && (\n                                  <img\n                                    src={cleanedImg}"
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched CustomerOrderPortal to use cleanedImg.");
