import fs from 'fs';

let code = fs.readFileSync('src/components/Settings.tsx', 'utf8');

const searchMat = `    if (action === 'addMaterial' || action === 'updateMaterial') {
      upsertRow(ss, 'Materials', payload.id, [
        payload.id,
        payload.name || '',
        payload.category || 'Other',
        Number(payload.unitCost) || 0,
        Number(payload.stock) || 0,
        payload.unit || 'skeins',
        Number(payload.lowStockThreshold) || 5
      ], ['id', 'name', 'category', 'unitCost', 'stock', 'unit', 'lowStockThreshold']);
      return responseJSON({ success: true });
    }`;

const replaceMat = `    if (action === 'addMaterial' || action === 'updateMaterial') {
      upsertRow(ss, 'Materials', payload.id, [
        payload.id,
        payload.name || '',
        payload.category || 'Other',
        Number(payload.unitCost) || 0,
        Number(payload.stock) || 0,
        payload.unit || 'skeins',
        Number(payload.lowStockThreshold) || 5,
        payload.link || ''
      ], ['id', 'name', 'category', 'unitCost', 'stock', 'unit', 'lowStockThreshold', 'link']);
      return responseJSON({ success: true });
    }`;

code = code.replace(searchMat, replaceMat);
fs.writeFileSync('src/components/Settings.tsx', code);
