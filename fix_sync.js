import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

code = code.replace(
`    try {
      await fetch(cleanUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action, payload })
      });
    } catch (e) {
      console.error(e);
    }`,
`    try {
      const res = await fetch(cleanUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action, payload })
      });
      return await res.json();
    } catch (e) {
      console.error(e);
      return { success: false, error: String(e) };
    }`
);

code = code.replace(
`  const pushAllToCloud = async () => {
    if (!gasUrl) return;
    setIsLoadingCloud(true);
    try {
      // Small delay between requests to not overwhelm GAS
      for (const m of materials) {
        await syncToGas('addMaterial', m);
        await new Promise(r => setTimeout(r, 100));
      }
      for (const r of recipes) {
        await syncToGas('addRecipe', r);
        await new Promise(r => setTimeout(r, 100));
      }
      for (const o of orders) {
        await syncToGas('addOrder', o);
        await new Promise(r => setTimeout(r, 100));
      }
      alert('All local data successfully pushed to Google Sheets! If there were blank rows left in the sheet, please delete them directly in Google Sheets to avoid duplicates.');
    } catch (e) {
      console.error('Failed to push all:', e);
      alert('Failed to push data. Check console.');
    } finally {
      setIsLoadingCloud(false);
    }
  };`,
`  const pushAllToCloud = async () => {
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
  };`
);

fs.writeFileSync('src/store.tsx', code);
