const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Sticky left side preview
code = code.replace(
  /className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"/g,
  'className="absolute inset-0 w-full h-full object-contain p-6 lg:p-12 object-center transition-transform duration-700 group-hover:scale-105"'
);

// Family base model preview
code = code.replace(
  /className="w-full h-full object-cover object-center" \n                        referrerPolicy="no-referrer"/g,
  'className="w-full h-full object-contain p-2 object-center"\n                        referrerPolicy="no-referrer"'
);

// Recipe variation preview
code = code.replace(
  /className="w-full h-full object-cover object-center"\n                              referrerPolicy="no-referrer"/g,
  'className="w-full h-full object-contain p-2 object-center"\n                              referrerPolicy="no-referrer"'
);

// Submitted order top image
code = code.replace(
  /className="w-full h-full object-cover object-center" \n                    referrerPolicy="no-referrer"/g,
  'className="w-full h-full object-contain p-2 object-center"\n                    referrerPolicy="no-referrer"'
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched zoom.");
