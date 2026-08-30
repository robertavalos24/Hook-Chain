const fs = require('fs');
let content = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// We remove the colorHex state
content = content.replace('const [colorHex, setColorHex] = useState(\'\');', '');
content = content.replace('setColorHex(material.colorHex || \'\');', '');
content = content.replace('setColorHex(\'\');', '');
content = content.replace(/colorHex: colorHex,/g, '');

// Now we update the color swatch block to use imageUrl
// We want the color picker to only set imageUrl if it's a valid hex, but wait, input type="color" always returns a hex.
// We can just use `imageUrl` as the value for the color picker if it starts with `#`. Otherwise, default to `#000000` for the picker display.

content = content.replace(
  'value={colorHex || \'#d6d3d1\'}',
  'value={imageUrl?.startsWith(\'#\') ? imageUrl : \'#d6d3d1\'}'
);
content = content.replace(
  'onChange={(e) => setColorHex(e.target.value)}',
  'onChange={(e) => setImageUrl(e.target.value)}'
);
content = content.replace(
  'value={colorHex}',
  'value={imageUrl?.startsWith(\'#\') ? imageUrl : \'\'}'
);
content = content.replace(
  'onChange={(e) => setColorHex(e.target.value)}',
  'onChange={(e) => setImageUrl(e.target.value)}'
);
content = content.replace(
  '{colorHex && (',
  '{(imageUrl?.startsWith(\'#\')) && ('
);
content = content.replace(
  'onClick={() => setColorHex(\'\')}',
  'onClick={() => setImageUrl(\'\')}'
);

// We need to update renderImage to check if imageUrl starts with #
content = content.replace(
  `    if ((material.category === 'Yarn' || material.unit === 'skeins') && material.colorHex) {
      return (
        <div className="w-8 h-8 rounded-full border border-stone-200 overflow-hidden shrink-0 shadow-2xs">
          <div className="w-full h-full" style={{ backgroundColor: material.colorHex }}></div>
        </div>
      );
    }`,
  `    if ((material.category === 'Yarn' || material.unit === 'skeins') && material.imageUrl?.startsWith('#')) {
      return (
        <div className="w-8 h-8 rounded-full border border-stone-200 overflow-hidden shrink-0 shadow-2xs">
          <div className="w-full h-full" style={{ backgroundColor: material.imageUrl }}></div>
        </div>
      );
    }`
);

fs.writeFileSync('src/components/Materials.tsx', content);
