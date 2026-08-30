const fs = require('fs');
let text = fs.readFileSync('src/utils/colorFilters.ts', 'utf8');

text = text.replace(/, CHELSEA_PHOTO_LEOPARD/, '');
text = text.replace(/  if \(colorStr\.includes\('leopard'\)\) \{\n    return \{ src: CHELSEA_PHOTO_LEOPARD, filterClass: '' \};\n  \}\n/g, '');

fs.writeFileSync('src/utils/colorFilters.ts', text);
