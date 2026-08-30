const fs = require('fs');
let content = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

const badStr = "Fringe',\n  {\n    id: 'chelsea-leopard',";
const goodStr = "Fringe'\n  },\n  {\n    id: 'chelsea-leopard',";

content = content.split("Fringe',\n  {\n    id: 'chelsea-leopard',").join(goodStr);

// In case there are windows new lines \r\n
content = content.split("Fringe',\r\n  {\r\n    id: 'chelsea-leopard',").join(goodStr);

// Or if it's spaces...
const pieces = content.split("id: 'chelsea-leopard',");
if(pieces.length === 2) {
  let before = pieces[0];
  if(before.endsWith("Fringe',\n  {\n    ")) {
    before = before.replace("Fringe',\n  {\n    ", "Fringe'\n  },\n  {\n    ");
  } else if (before.endsWith("Fringe',\r\n  {\r\n    ")) {
    before = before.replace("Fringe',\r\n  {\r\n    ", "Fringe'\n  },\n  {\n    ");
  } else {
    // just forcibly fix the last 20 chars of before
    const idx = before.lastIndexOf("Fringe',");
    if(idx > -1) {
      before = before.substring(0, idx) + "Fringe'\n  },\n  {\n    ";
    }
  }
  content = before + "id: 'chelsea-leopard'," + pieces[1];
}

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', content);
console.log('fixed registry 7');
