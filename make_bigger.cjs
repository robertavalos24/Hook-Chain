const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Scale up the sticky preview
code = code.replace(
  /className="absolute inset-0 w-full h-full object-contain object-center transition-transform duration-700 group-hover:scale-105"/g,
  'className="absolute inset-0 w-full h-full object-contain object-center transition-transform duration-700 scale-[1.15] group-hover:scale-[1.20]"'
);

// Scale up Ready-Made preview
code = code.replace(
  /className=\{`w-full h-full object-contain transition-transform duration-500 group-hover:scale-105 \$\{resolved\.filterClass\}`\}/g,
  'className={`w-full h-full object-contain transition-transform duration-500 scale-[1.15] group-hover:scale-[1.20] ${resolved.filterClass}`}'
);

// Scale up all other variations and thumbnails using object-contain object-center
code = code.replace(
  /className="w-full h-full object-contain object-center"/g,
  'className="w-full h-full object-contain object-center scale-[1.15]"'
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Made slightly bigger.");
