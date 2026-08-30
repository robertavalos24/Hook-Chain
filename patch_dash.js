import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

code = code.replace(
  'const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal } = useAppContext();',
  'const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal, pushAllToCloud, gasUrl } = useAppContext();'
);

code = code.replace(
  '<RotateCcw size={16} />\n            <span>Restore</span>\n          </button>',
  `<RotateCcw size={16} />\n            <span>Restore</span>\n          </button>\n          {gasUrl && (\n            <button\n              onClick={() => { if(confirm('Are you sure? Make sure you have deleted the corrupted rows in Google Sheets first!')) pushAllToCloud() }}\n              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 cursor-pointer shadow-xs"\n              title="Push all local data back to Google Sheets"\n            >\n              <Download size={16} className="rotate-180" />\n              <span>Push to Sheets</span>\n            </button>\n          )}`
);

fs.writeFileSync('src/components/Dashboard.tsx', code);
