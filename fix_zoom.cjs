const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Fix submitted order top image
code = code.replace(/className="w-full h-full object-contain p-2 object-center"/g, 'className="w-full h-full object-contain object-center"');

// Fix sticky left side preview
code = code.replace(/className="absolute inset-0 w-full h-full object-contain p-6 lg:p-12 object-center transition-transform duration-700 group-hover:scale-105"/g, 'className="absolute inset-0 w-full h-full object-contain object-center transition-transform duration-700 group-hover:scale-105"');

// Fix Ready-Made bag preview
code = code.replace(/className={\`w-full h-full object-contain p-6 transition-transform duration-500 group-hover:scale-105 \$\{resolved\.filterClass\}\`}/g, 'className={`w-full h-full object-contain transition-transform duration-500 group-hover:scale-105 ${resolved.filterClass}`}');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Zoom fixed.");
