import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

code = code.replace(
  `const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal, pushAllToCloud, gasUrl } = useAppContext();`,
  `const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal, pushAllToCloud, gasUrl, isLoadingCloud } = useAppContext();`
);
fs.writeFileSync('src/components/Dashboard.tsx', code);
