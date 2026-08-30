const fs = require('fs');
let code = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

code = code.replace(
  /if \(n\.includes\('denim'\) \|\| n\.includes\('navy'\) \|\| n\.includes\('royal blue'\) \|\| n\.includes\('blue'\)\) return { bg: '#2C5282', border: '#1A365D' };/,
  `if (n.includes('navy') || n.includes('midnight') || n.includes('dark blue')) return { bg: '#000080', border: '#000050' };
  if (n.includes('denim') || n.includes('royal blue') || n.includes('blue')) return { bg: '#1560BD', border: '#0F488F' };`
);

code = code.replace(
  /if \(n\.includes\('burgundy'\) \|\| n\.includes\('burgandy'\) \|\| n\.includes\('wine'\) \|\| n\.includes\('maroon'\)\) return { bg: '#800020', border: '#5a0016' };/,
  `if (n.includes('burgundy') || n.includes('burgandy') || n.includes('wine') || n.includes('maroon')) return { bg: '#800020', border: '#5a0016' };`
); // Burgundy is already #800020, let's verify.

code = code.replace(
  /if \(n\.includes\('sequin'\)\) return { bg: '#E5D4BA', border: '#D4AF37' };/,
  `if (n.includes('sequin')) return { bg: '#E5D4BA', border: '#D4AF37' };
  if (n.includes('leopard') || n.includes('cheetah')) return { bg: 'url("https://www.transparenttextures.com/patterns/leopard-pattern.png"), #D8C3A5', border: '#8B4513' };`
);

fs.writeFileSync('src/utils/imageUtils.ts', code, 'utf8');
console.log("Colors patched");
