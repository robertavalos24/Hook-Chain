const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(
  /<\/button>\n\s*<p className="text-center text-xs text-stone-400 mt-4 font-medium">\n\s*\{paymentLink[^\n]+\n\s*<\/p>\n\s*<\/div>\n\s*<\/div>\n\s*<\/section>/,
  `$&
             <div className="mt-8 flex justify-between">
                <button type="button" onClick={() => setActiveStep(3)} className="px-6 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100">&larr; Back to Color</button>
                <div />
              </div>
            </div>`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
