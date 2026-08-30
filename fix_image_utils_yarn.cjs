const fs = require('fs');
let content = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

const startStr = "// 5. If no recipe-specific colorway image found, check the global default colorway photo catalog!";
const endStr = "// Fallback to Recipe's primary cover image";

const startIndex = content.indexOf(startStr);
const endIndex = content.indexOf(endStr);

if (startIndex !== -1 && endIndex !== -1) {
    content = content.substring(0, startIndex) + endStr + content.substring(endIndex + endStr.length);
    fs.writeFileSync('src/utils/imageUtils.ts', content);
    console.log("Removed yarn fallback from getBagColorwayPhoto");
} else {
    console.log("Could not find boundaries");
}
