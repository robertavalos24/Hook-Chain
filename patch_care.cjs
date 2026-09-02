const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

const careGuideRegex = /({\/\* Expandable Fiber & Care Guide Card \*\/}\s*)(<BagCareGuideCard[\s\S]*?defaultExpanded={false}\s*\/>)/g;
code = code.replace(
  careGuideRegex,
  `$1<div className={activeStep === 4 ? 'block' : 'hidden lg:block'}>\n                $2\n              </div>`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
