const fs = require('fs');
let content = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

content = content.replace("colorwayMap = { ...CLUTCH_OPTION_IMAGES, ...colorwayMap };", "colorwayMap = { ...colorwayMap, ...CLUTCH_OPTION_IMAGES };");
content = content.replace("colorwayMap = { ...CHELSEA_OPTION_IMAGES, ...colorwayMap };", "colorwayMap = { ...colorwayMap, ...CHELSEA_OPTION_IMAGES };");

fs.writeFileSync('src/utils/imageUtils.ts', content);
console.log('Fixed image utils override');
