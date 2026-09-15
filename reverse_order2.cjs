const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const regex = /(<button[\s\S]*?onClick=\{\(\) => handleSelectBase\("chelsea"\)\}[\s\S]*?<\/button>)\s*(<div[\s\S]*?onClick=\{\(\) => handleSelectBase\("clutch"\)\}[\s\S]*?<\/div>\s*<\/div>\s*<\/div>)/;
const match = code.match(regex);
if (match) {
  const replacement = match[2].replace(/<\/div>\s*<\/div>\s*<\/div>$/, '</div>') + "\n                      " + match[1] + "\n                    </div>\n                  </div>";
  code = code.replace(match[0], replacement);
  fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
  console.log("Regex replacement worked.");
} else {
  console.log("Regex not matched.");
}
