const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(
  /<\/button>\n\s*<ModeToggle \/>/,
  `</button>
             <button
              type="button"
              onClick={openAdminModal}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-300 transition-colors cursor-pointer"
              title="Studio Access"
            >
              <Lock size={16} />
            </button>
             <ModeToggle />`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Admin login button added to header.");
