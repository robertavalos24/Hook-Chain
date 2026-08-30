import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

const oldSyncToGas = `  const formatPayloadForSheets = (action: string, originalPayload: any) => {
    let payload = { ...originalPayload };
    try {
      if ((action === 'addOrder' || action === 'updateOrder') && Array.isArray(payload.actualMaterials)) {
        const readableStr = payload.actualMaterials.map((rm: any) => {
          const mat = materials.find(m => m.id === rm.materialId);
          const name = mat ? mat.name : 'Unknown';
          const qty = Number.isInteger(rm.quantity) ? rm.quantity : Number(rm.quantity).toFixed(2);
          return \`\${name} (\${qty})\`;
        }).join(' + ');
        payload.actualMaterials = \`\${readableStr} |JSON| \${JSON.stringify(payload.actualMaterials)}\`;
      }

      if ((action === 'addRecipe' || action === 'updateRecipe') && Array.isArray(payload.materials)) {
        const readableStr = payload.materials.map((rm: any) => {
          const mat = materials.find(m => m.id === rm.materialId);
          const name = mat ? mat.name : 'Unknown';
          const qty = Number.isInteger(rm.quantity) ? rm.quantity : Number(rm.quantity).toFixed(2);
          return \`\${name} (\${qty})\`;
        }).join(' + ');
        payload.materials = \`\${readableStr} |JSON| \${JSON.stringify(payload.materials)}\`;
      }
    } catch(e) {
      console.warn("Could not format payload", e);
    }
    return payload;
  };`;

const newSyncToGas = `  const formatPayloadForSheets = (action: string, originalPayload: any) => {
    let payload = { ...originalPayload };
    try {
      if ((action === 'addOrder' || action === 'updateOrder') && Array.isArray(payload.actualMaterials)) {
        // Just enrich the JSON with the human-readable material names so it's readable in the sheet!
        payload.actualMaterials = payload.actualMaterials.map((rm: any) => {
          const mat = materials.find(m => m.id === rm.materialId);
          return {
            ...rm,
            name: mat ? mat.name : 'Unknown'
          };
        });
      }
      // We CANNOT format recipes because the Google Apps Script explicitly expects an array of {materialId, quantity} and crashes if it's a string!
    } catch(e) {
      console.warn("Could not format payload", e);
    }
    return payload;
  };`;

code = code.replace(oldSyncToGas, newSyncToGas);

fs.writeFileSync('src/store.tsx', code);
