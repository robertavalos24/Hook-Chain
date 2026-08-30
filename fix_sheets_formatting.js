import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

const oldNormalizeRecipesStr = `      // Parse materials if stored as JSON string or raw array
      let rawMats: any[] = [];
      if (typeof r.materials === 'string') {
        try {
          rawMats = JSON.parse(r.materials);
        } catch (e) {
          rawMats = [];
        }
      } else if (Array.isArray(r.materials)) {
        rawMats = r.materials;
      }`;

const newNormalizeRecipesStr = `      // Parse materials if stored as JSON string or raw array
      let rawMats: any[] = [];
      if (typeof r.materials === 'string') {
        try {
          const jsonPart = r.materials.includes(' |JSON| ') ? r.materials.split(' |JSON| ')[1] : r.materials;
          rawMats = JSON.parse(jsonPart);
        } catch (e) {
          rawMats = [];
        }
      } else if (Array.isArray(r.materials)) {
        rawMats = r.materials;
      }`;
code = code.replace(oldNormalizeRecipesStr, newNormalizeRecipesStr);


const oldNormalizeOrdersStr = `      let actualMats: RecipeMaterial[] = [];
      if (typeof o.actualMaterials === 'string') {
        try {
          actualMats = JSON.parse(o.actualMaterials);
        } catch (e) {
          actualMats = [];
        }
      } else if (Array.isArray(o.actualMaterials)) {
        actualMats = o.actualMaterials;
      }`;
      
const newNormalizeOrdersStr = `      let actualMats: RecipeMaterial[] = [];
      if (typeof o.actualMaterials === 'string') {
        try {
          const jsonPart = o.actualMaterials.includes(' |JSON| ') ? o.actualMaterials.split(' |JSON| ')[1] : o.actualMaterials;
          actualMats = JSON.parse(jsonPart);
        } catch (e) {
          actualMats = [];
        }
      } else if (Array.isArray(o.actualMaterials)) {
        actualMats = o.actualMaterials;
      }`;
code = code.replace(oldNormalizeOrdersStr, newNormalizeOrdersStr);

const oldSyncToGas = `  const syncToGas = async (action: string, payload: any) => {
    if (!gasUrl) return;
    
    let cleanUrl = gasUrl.trim();
    if (cleanUrl.startsWith('AKfy')) {
      cleanUrl = \`https://script.google.com/macros/s/\${cleanUrl}/exec\`;
    } else if (cleanUrl.includes('script.google.com') && !cleanUrl.endsWith('/exec')) {
      cleanUrl = cleanUrl + (cleanUrl.endsWith('/') ? 'exec' : '/exec');
    }
    
    try {
      const res = await fetch(cleanUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action, payload })
      });
      return await res.json();
    } catch (e) {
      console.error(e);
      return { success: false, error: String(e) };
    }
  };`;
  
const newSyncToGas = `  const formatPayloadForSheets = (action: string, originalPayload: any) => {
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
  };

  const syncToGas = async (action: string, payload: any) => {
    if (!gasUrl) return;
    
    let cleanUrl = gasUrl.trim();
    if (cleanUrl.startsWith('AKfy')) {
      cleanUrl = \`https://script.google.com/macros/s/\${cleanUrl}/exec\`;
    } else if (cleanUrl.includes('script.google.com') && !cleanUrl.endsWith('/exec')) {
      cleanUrl = cleanUrl + (cleanUrl.endsWith('/') ? 'exec' : '/exec');
    }
    
    const formattedPayload = formatPayloadForSheets(action, payload);
    
    try {
      const res = await fetch(cleanUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action, payload: formattedPayload })
      });
      return await res.json();
    } catch (e) {
      console.error(e);
      return { success: false, error: String(e) };
    }
  };`;
code = code.replace(oldSyncToGas, newSyncToGas);

fs.writeFileSync('src/store.tsx', code);
