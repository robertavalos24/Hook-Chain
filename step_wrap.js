const fs = require('fs');

const path = 'src/components/CustomerOrderPortal.tsx';
let content = fs.readFileSync(path, 'utf8');

// Replace activeStep divs with AnimatePresence
content = content.replace(
  /<div className=\{activeStep === 1 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 1 && (\n            <motion.div\n              key="step1"\n              initial={{ opacity: 0, y: 15 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -15, position: "absolute" }}\n              transition={{ duration: 0.3, ease: "easeOut" }}\n            >'
);

content = content.replace(
  /<div className=\{activeStep === 2 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 2 && (\n            <motion.div\n              key="step2"\n              initial={{ opacity: 0, y: 15 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -15, position: "absolute" }}\n              transition={{ duration: 0.3, ease: "easeOut" }}\n            >'
);

content = content.replace(
  /<div className=\{activeStep === 3 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 3 && (\n            <motion.div\n              key="step3"\n              initial={{ opacity: 0, y: 15 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -15, position: "absolute" }}\n              transition={{ duration: 0.3, ease: "easeOut" }}\n            >'
);

content = content.replace(
  /<div className=\{activeStep === 4 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 4 && (\n            <motion.div\n              key="step4"\n              initial={{ opacity: 0, y: 15 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -15, position: "absolute" }}\n              transition={{ duration: 0.3, ease: "easeOut" }}\n            >'
);

// We need to also wrap these 4 conditional blocks in <AnimatePresence mode="wait">
// The structure is currently:
// <div className={activeStep === 1 ...
// ...
// </div>
// <div className={activeStep === 2 ...
// ...
// </div>
// etc.
// Instead of matching the closing tags by regex, we can do it by index counting braces/tags or simpler regex if we assume no inner `<div className={activeStep === X...`

// Wait, since I replaced `<div className={activeStep === X ? 'block...' : 'hidden'}>` with `{activeStep === X && ( <motion.div...`, I need to replace the closing `</div>` with `</motion.div>)}`.
// In Step 1, the text right before is `</motion.button>\n              </div>\n          </div>`
// In Step 2, the text right before is `</motion.button>\n              </div>\n          </div>`
// In Step 3, the text right before is `</button>\n              </div>\n          </div>`
// In Step 4, we have to find where Step 4 ends. Step 4 ends at the end of the left column.
