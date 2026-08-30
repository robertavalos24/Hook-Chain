const materials = [{id: 'm1', name: 'Yarn A'}];
const action = 'updateRecipe';
let payload = { id: 'r1', name: 'Recipe A', materials: [{ materialId: 'm1', quantity: 2 }] };

if ((action === 'addRecipe' || action === 'updateRecipe') && Array.isArray(payload.materials)) {
  const readableStr = payload.materials.map((rm) => {
    const mat = materials.find(m => m.id === rm.materialId);
    const name = mat ? mat.name : 'Unknown';
    const qty = Number.isInteger(rm.quantity) ? rm.quantity : Number(rm.quantity).toFixed(2);
    return `${name} (${qty})`;
  }).join(' + ');
  payload.materials = `${readableStr} |JSON| ${JSON.stringify(payload.materials)}`;
}
console.log(payload);
