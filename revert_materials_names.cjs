const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// Revert bulk sync logic
code = code.replace(
  /if \(data\.color\) updates\.name = data\.color;\n\s*else if \(data\.name\) updates\.name = data\.name;/g,
  `if (data.name) updates.name = data.name;`
);

// Revert handleAmazonImport logic
code = code.replace(
  /if \(data\.color\) setName\(data\.color\);\n\s*else if \(data\.name\) setName\(data\.name\);/g,
  `if (data.name) setName(data.name);`
);

fs.writeFileSync('src/components/Materials.tsx', code);
