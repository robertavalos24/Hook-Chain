const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Insert AnimatePresence mode="wait" before step 1
content = content.replace(
  /<div className=\{activeStep === 1 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/,
  '<AnimatePresence mode="wait" initial={false}>\n          {activeStep === 1 && (\n          <motion.div\n            key="step1"\n            initial={{ opacity: 0, y: 15 }}\n            animate={{ opacity: 1, y: 0 }}\n            exit={{ opacity: 0, y: -15 }}\n            transition={{ duration: 0.3, ease: "easeOut" }}\n            className="w-full"\n          >'
);

// End step 1
content = content.replace(
  /Continue to Variations \&rarr;<\/motion\.button>\n              <\/div>\n          <\/div>/,
  'Continue to Variations &rarr;</motion.button>\n              </div>\n          </motion.div>\n          )}'
);

// Step 2
content = content.replace(
  /<div className=\{activeStep === 2 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/,
  '{activeStep === 2 && (\n          <motion.div\n            key="step2"\n            initial={{ opacity: 0, y: 15 }}\n            animate={{ opacity: 1, y: 0 }}\n            exit={{ opacity: 0, y: -15 }}\n            transition={{ duration: 0.3, ease: "easeOut" }}\n            className="w-full"\n          >'
);

// End step 2
content = content.replace(
  /Continue to Color \&rarr;<\/motion\.button>\n              <\/div>\n          <\/div>/,
  'Continue to Color &rarr;</motion.button>\n              </div>\n          </motion.div>\n          )}'
);

// Step 3
content = content.replace(
  /<div className=\{activeStep === 3 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/,
  '{activeStep === 3 && (\n          <motion.div\n            key="step3"\n            initial={{ opacity: 0, y: 15 }}\n            animate={{ opacity: 1, y: 0 }}\n            exit={{ opacity: 0, y: -15 }}\n            transition={{ duration: 0.3, ease: "easeOut" }}\n            className="w-full"\n          >'
);

// End step 3
content = content.replace(
  /Continue to Details \&rarr;<\/button>\n              <\/div>\n          <\/div>/,
  'Continue to Details &rarr;</button>\n              </div>\n          </motion.div>\n          )}'
);

// Step 4
content = content.replace(
  /<div className=\{activeStep === 4 \? 'block animate-in fade-in duration-300' : 'hidden'\}>/,
  '{activeStep === 4 && (\n          <motion.div\n            key="step4"\n            initial={{ opacity: 0, y: 15 }}\n            animate={{ opacity: 1, y: 0 }}\n            exit={{ opacity: 0, y: -15 }}\n            transition={{ duration: 0.3, ease: "easeOut" }}\n            className="w-full"\n          >'
);

// End step 4
content = content.replace(
  /Back to Color<\/button>\n              <\/div>\n            <\/div>/,
  'Back to Color</button>\n              </div>\n          </motion.div>\n          )}\n          </AnimatePresence>'
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
