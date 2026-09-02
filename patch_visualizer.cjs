const fs = require('fs');
let code = fs.readFileSync('src/components/InteractiveBagVisualizer.tsx', 'utf-8');

code = code.replace(
  /className="relative w-full h-64 sm:h-72 lg:h-64/g,
  'className="relative w-full h-48 sm:h-72 lg:h-64'
);

fs.writeFileSync('src/components/InteractiveBagVisualizer.tsx', code);
