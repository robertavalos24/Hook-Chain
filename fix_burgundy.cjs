const fs = require('fs');

let content = fs.readFileSync('src/utils/colorwayCatalog.ts', 'utf8');

// Replace burgandyYarn gradient
content = content.replace(/<linearGradient id="burgandyYarn" x1="0%" y1="0%" x2="100%" y2="100%">\s*<stop offset="0%" stop-color="#9a1d35"\/>\s*<stop offset="35%" stop-color="#7a1428"\/>\s*<stop offset="70%" stop-color="#5a0d1c"\/>\s*<stop offset="100%" stop-color="#3d0711"\/>\s*<\/linearGradient>/g,
  `<linearGradient id="burgandyYarn" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#721B29"/>
      <stop offset="35%" stop-color="#59111D"/>
      <stop offset="70%" stop-color="#420A14"/>
      <stop offset="100%" stop-color="#2D050B"/>
    </linearGradient>`);

// Replace strokes
content = content.replace(/stroke="#b82d49"/g, 'stroke="#832130"');
content = content.replace(/stroke="#520b18"/g, 'stroke="#3C0911"');

// Fix the ID since we changed spelling
content = content.replace(/id="burgandyYarn"/g, 'id="burgundyYarn"');
content = content.replace(/fill="url\(#burgandyYarn\)"/g, 'fill="url(#burgundyYarn)"');

fs.writeFileSync('src/utils/colorwayCatalog.ts', content);
