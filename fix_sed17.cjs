const fs = require('fs');
let lines = fs.readFileSync('src/components/Materials.tsx', 'utf8').split('\n');

for (let i = 1465; i < 1475; i++) {
  if (lines[i].includes("setPremiumSurcharge(preset.suggestedPremium.toString());")) {
    lines[i] = "                              setPremiumSurcharge(preset.suggestedPremium.toString());\n                            }\n                          }}";
    lines[i+1] = ""; // remove the old broken brace
  }
}

fs.writeFileSync('src/components/Materials.tsx', lines.join('\n'));
