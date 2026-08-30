const fs = require('fs');
let text = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

text = text.replace(/           const isRedBurgundy = lowerYarn.includes\('red'\) \|\| lowerYarn.includes\('burgundy'\);\n/, '');
text = text.replace(/           const isBlueGreen = lowerYarn.includes\('blue green'\) \|\| lowerYarn.includes\('blue\/green'\) \|\| lowerYarn.includes\('teal'\) \|\| lowerYarn.includes\('olive'\) \|\| lowerYarn.includes\('matcha'\) \|\| lowerYarn.includes\('sage'\);\n/, '');
text = text.replace(/           \/\/ We ONLY have the Red\/Burgundy photo for the No-Handle \(Plain\) variation\n/, '');
text = text.replace(/           if \(isRedBurgundy[\s\S]*?\}\n/, '');
text = text.replace(/           \/\/ We ONLY have the Blue\/Green photo for the Top-Handle \(Plain\) variation\n/, '');
text = text.replace(/           if \(isBlueGreen[\s\S]*?\}\n/, '');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', text);
