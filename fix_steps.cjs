const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace activeStep divs with AnimatePresence
content = content.replace(/<div className=\{activeStep === 1 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 1 && (\n            <motion.div\n              key="step1"\n              initial={{ opacity: 0, y: 20 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -20 }}\n              transition={{ duration: 0.3 }}\n            >');

content = content.replace(/<div className=\{activeStep === 2 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 2 && (\n            <motion.div\n              key="step2"\n              initial={{ opacity: 0, y: 20 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -20 }}\n              transition={{ duration: 0.3 }}\n            >');

content = content.replace(/<div className=\{activeStep === 3 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 3 && (\n            <motion.div\n              key="step3"\n              initial={{ opacity: 0, y: 20 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -20 }}\n              transition={{ duration: 0.3 }}\n            >');

content = content.replace(/<div className=\{activeStep === 4 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/g, 
  '{activeStep === 4 && (\n            <motion.div\n              key="step4"\n              initial={{ opacity: 0, y: 20 }}\n              animate={{ opacity: 1, y: 0 }}\n              exit={{ opacity: 0, y: -20 }}\n              transition={{ duration: 0.3 }}\n            >');

// Wait, the end of each step is a `</div>`. I need to replace those `</div>` with `</motion.div>)}`.
// Since the steps are quite large, I should find them accurately.
