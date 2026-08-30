import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

const oldPushAll = `  const pushAllToCloud = async () => {
    if (!gasUrl) return;
    setIsLoadingCloud(true);
    try {
      // Smart Sync: try updating first, if fails (not found), then add
      for (const m of materials) {
        const res = await syncToGas('updateMaterial', m);
        if (!res || res.success === false) {
          await syncToGas('addMaterial', m);
        }
        await new Promise(r => setTimeout(r, 100));
      }
      for (const r of recipes) {
        const res = await syncToGas('updateRecipe', r);
        if (!res || res.success === false) {
          await syncToGas('addRecipe', r);
        }
        await new Promise(r => setTimeout(r, 100));
      }
      for (const o of orders) {
        const res = await syncToGas('updateOrder', o);
        if (!res || res.success === false) {
          await syncToGas('addOrder', o);
        }
        await new Promise(r => setTimeout(r, 100));
      }
      alert('All local data successfully pushed to Google Sheets without duplicates!');
    } catch (e) {
      console.error('Failed to push all:', e);
      alert('Failed to push data. Check console.');
    } finally {
      setIsLoadingCloud(false);
    }
  };`;

const newPushAll = `  const pushAllToCloud = async () => {
    if (!gasUrl) return;
    setIsLoadingCloud(true);
    try {
      let cleanUrl = gasUrl.trim();
      if (cleanUrl.startsWith('AKfy')) {
        cleanUrl = \`https://script.google.com/macros/s/\${cleanUrl}/exec\`;
      } else if (cleanUrl.includes('script.google.com') && !cleanUrl.endsWith('/exec')) {
        cleanUrl = cleanUrl + (cleanUrl.endsWith('/') ? 'exec' : '/exec');
      }

      // 1. Fetch existing IDs from Google Sheets so we know what to Add vs Update
      let existingMatIds = new Set();
      let existingRecIds = new Set();
      let existingOrdIds = new Set();
      
      try {
        const [matRes, recRes, ordRes] = await Promise.all([
          fetch(cleanUrl + '?action=getMaterials').then(r => r.json()).catch(() => []),
          fetch(cleanUrl + '?action=getRecipes').then(r => r.json()).catch(() => []),
          fetch(cleanUrl + '?action=getOrders').then(r => r.json()).catch(() => [])
        ]);
        if (Array.isArray(matRes)) matRes.forEach((m: any) => existingMatIds.add(m.id));
        if (Array.isArray(recRes)) recRes.forEach((r: any) => existingRecIds.add(r.id));
        if (Array.isArray(ordRes)) ordRes.forEach((o: any) => existingOrdIds.add(o.id));
      } catch (e) {
        console.warn("Could not fetch existing IDs for smart sync. Falling back to upsert.", e);
      }

      let mAdded = 0, mUpdated = 0, rAdded = 0, rUpdated = 0, oAdded = 0, oUpdated = 0;

      for (const m of materials) {
        if (existingMatIds.has(m.id)) {
          await syncToGas('updateMaterial', m);
          mUpdated++;
        } else {
          await syncToGas('addMaterial', m);
          mAdded++;
        }
        await new Promise(r => setTimeout(r, 100));
      }
      for (const r of recipes) {
        if (existingRecIds.has(r.id)) {
          await syncToGas('updateRecipe', r);
          rUpdated++;
        } else {
          await syncToGas('addRecipe', r);
          rAdded++;
        }
        await new Promise(r => setTimeout(r, 100));
      }
      for (const o of orders) {
        if (existingOrdIds.has(o.id)) {
          await syncToGas('updateOrder', o);
          oUpdated++;
        } else {
          await syncToGas('addOrder', o);
          oAdded++;
        }
        await new Promise(r => setTimeout(r, 100));
      }
      alert(\`Sync Complete!\\n\\nMaterials: \${mAdded} Added, \${mUpdated} Updated\\nRecipes: \${rAdded} Added, \${rUpdated} Updated\\nOrders: \${oAdded} Added, \${oUpdated} Updated\`);
    } catch (e) {
      console.error('Failed to push all:', e);
      alert('Failed to push data. Check console.');
    } finally {
      setIsLoadingCloud(false);
    }
  };`;

code = code.replace(oldPushAll, newPushAll);
fs.writeFileSync('src/store.tsx', code);
