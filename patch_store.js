import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

code = code.replace(
  'forceSync: () => Promise<void>;',
  'forceSync: () => Promise<void>;\n  pushAllToCloud: () => Promise<void>;'
);

code = code.replace(
  'const restoreDefaults = () => {',
  `const pushAllToCloud = async () => {
    if (!gasUrl) return;
    setIsLoadingCloud(true);
    try {
      // Small delay between requests to not overwhelm GAS
      for (const m of materials) {
        syncToGas('updateMaterial', m);
        await new Promise(r => setTimeout(r, 100));
      }
      for (const r of recipes) {
        syncToGas('updateRecipe', r);
        await new Promise(r => setTimeout(r, 100));
      }
      for (const o of orders) {
        syncToGas('updateOrder', o);
        await new Promise(r => setTimeout(r, 100));
      }
      alert('All local data successfully pushed to Google Sheets! If there were blank rows left in the sheet, please delete them directly in Google Sheets to avoid duplicates.');
    } catch (e) {
      console.error('Failed to push all:', e);
      alert('Failed to push data. Check console.');
    } finally {
      setIsLoadingCloud(false);
    }
  };

  const restoreDefaults = () => {`
);

code = code.replace(
  'gasUrl, setGasUrl, isLoadingCloud, syncError, forceSync',
  'gasUrl, setGasUrl, isLoadingCloud, syncError, forceSync, pushAllToCloud'
);

fs.writeFileSync('src/store.tsx', code);
