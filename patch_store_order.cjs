const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

const targetStr = `      if ((action === 'addOrder' || action === 'updateOrder') && Array.isArray(payload.actualMaterials)) {
        // Just enrich the JSON with the human-readable material names so it's readable in the sheet!
        payload.actualMaterials = payload.actualMaterials.map((rm: any) => {
          const mat = materials.find(m => m.id === rm.materialId);
          return {
            ...rm,
            name: mat ? mat.name : 'Unknown'
          };
        });
      }`;

const replaceStr = `      if (action === 'addOrder' || action === 'updateOrder') {
        payload['Customer Contact'] = payload.customerContact || '';
        payload['Contact'] = payload.customerContact || '';
        
        if (Array.isArray(payload.actualMaterials)) {
          // Just enrich the JSON with the human-readable material names so it's readable in the sheet!
          payload.actualMaterials = payload.actualMaterials.map((rm: any) => {
            const mat = materials.find(m => m.id === rm.materialId);
            return {
              ...rm,
              name: mat ? mat.name : 'Unknown'
            };
          });
        }
      }`;

code = code.replace(targetStr, replaceStr);
fs.writeFileSync('src/store.tsx', code);
