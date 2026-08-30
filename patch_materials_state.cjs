const fs = require('fs');
let content = fs.readFileSync('src/components/Materials.tsx', 'utf8');

content = content.replace(
  'const [imageUrl, setImageUrl] = useState(\'\');',
  'const [imageUrl, setImageUrl] = useState(\'\');\n  const [colorHex, setColorHex] = useState(\'\');'
);

content = content.replace(
  'const handleEdit = (material: Material) => {',
  'const handleEdit = (material: Material) => {\n    setColorHex(material.colorHex || \'\');'
);

content = content.replace(
  'const resetForm = () => {',
  'const resetForm = () => {\n    setColorHex(\'\');'
);

// In handleFormSubmit
content = content.replace(
  'imageUrl: cleanImg,',
  'imageUrl: cleanImg,\n        colorHex: colorHex,'
);

content = content.replace(
  'imageUrl: finalImageUrl,',
  'imageUrl: finalImageUrl,\n      colorHex: colorHex,'
);

fs.writeFileSync('src/components/Materials.tsx', content);
