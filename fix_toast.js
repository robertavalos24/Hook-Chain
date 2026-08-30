import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

const importStatement = `import { useState, useMemo } from 'react';`;
const newImportStatement = `import { useState, useMemo, useEffect } from 'react';`;

code = code.replace(importStatement, newImportStatement);

const stateHook = `  const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal, pushAllToCloud, gasUrl, isLoadingCloud } = useAppContext();`;
const newStateHook = `  const { materials, recipes, orders, exportBackup, lastBackupTime, openRestoreModal, pushAllToCloud, gasUrl, isLoadingCloud } = useAppContext();
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    if (syncMessage) {
      const timer = setTimeout(() => setSyncMessage(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [syncMessage]);`;

code = code.replace(stateHook, newStateHook);

const newButton = `<button
              onClick={async () => {
                const res = await pushAllToCloud();
                if (res && res.message) {
                  try {
                    alert(res.message);
                  } catch(e) {
                    console.log(res.message);
                  }
                }
              }}`;
              
const evenNewerButton = `<button
              onClick={async () => {
                setSyncMessage(null);
                const res = await pushAllToCloud();
                if (res && res.message) {
                  setSyncMessage(res.message);
                }
              }}`;

code = code.replace(newButton, evenNewerButton);

const bannerInsertionPoint = `{/* Metrics Row */}`;
const bannerHTML = `
      {syncMessage && (
        <div className="mb-6 p-4 rounded-xl bg-green-50 border border-green-200 text-green-800 flex items-start gap-3 shadow-sm animate-in fade-in slide-in-from-top-4">
          <div className="mt-0.5"><Download size={18} className="text-green-600" /></div>
          <div className="flex-1 whitespace-pre-wrap text-sm font-medium">{syncMessage}</div>
          <button onClick={() => setSyncMessage(null)} className="text-green-600 hover:text-green-800 font-bold px-2">&times;</button>
        </div>
      )}
      {/* Metrics Row */}`;

code = code.replace(bannerInsertionPoint, bannerHTML);

fs.writeFileSync('src/components/Dashboard.tsx', code);
