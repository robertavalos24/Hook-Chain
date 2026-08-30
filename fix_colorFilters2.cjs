const fs = require('fs');
let text = fs.readFileSync('src/utils/colorFilters.ts', 'utf8');

text += `\nexport function getColorFilterClass(colorStr: string): string {
  if (!colorStr) return '';
  const key = Object.keys(COLOR_FILTERS).find(k => colorStr.toLowerCase().includes(k.toLowerCase()));
  return key ? COLOR_FILTERS[key] : '';
}\n`;

fs.writeFileSync('src/utils/colorFilters.ts', text);
