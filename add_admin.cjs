const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const adminBtn = `
             <button
              type="button"
              onClick={openAdminModal}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-300 transition-colors cursor-pointer"
              title="Studio Access"
             >
               <Lock size={18} />
             </button>`;

code = code.replace(
  /<div className="flex items-center gap-2 sm:gap-3">/,
  `<div className="flex items-center gap-2 sm:gap-3">\n${adminBtn}`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
