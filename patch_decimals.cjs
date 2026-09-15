const fs = require('fs');

// 1. RecipeBuilderMatrix.tsx
let rbm = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

rbm = rbm.replace(
  /step="0\.1"/g,
  'step="any"'
);
rbm = rbm.replace(
  /min="0\.5"/g,
  'min="0"'
);
rbm = rbm.replace(
  /step="1"/g,
  'step="any"'
);
rbm = rbm.replace(
  /onChange=\{\(e\) => setNewHardwareQty\(parseInt\(e\.target\.value\) \|\| 1\)\}/g,
  'onChange={(e) => setNewHardwareQty(e.target.value === "" ? "" : (parseFloat(e.target.value) || 0))}'
);
rbm = rbm.replace(
  /const val = parseFloat\(e\.target\.value\) \|\| 1;/g,
  'const val = e.target.value === "" ? "" : (parseFloat(e.target.value) || 0);'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', rbm);

// 2. MarketsRegisterManager.tsx
let mrm = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

mrm = mrm.replace(
  /step="1"/g,
  'step="any"'
);

fs.writeFileSync('src/MarketsRegisterManager.tsx', mrm);

// 3. ReadyMadeBuilderModal.tsx
let rmb = fs.readFileSync('src/ReadyMadeBuilderModal.tsx', 'utf8');

rmb = rmb.replace(
  /<input type="number" value=\{stockQty\} onChange=\{\(e\) => setStockQty\(Number\(e\.target\.value\)\)\} className="/g,
  '<input type="number" step="any" value={stockQty} onChange={(e) => setStockQty(e.target.value === "" ? "" : Number(e.target.value))} className="'
);

fs.writeFileSync('src/ReadyMadeBuilderModal.tsx', rmb);

// 4. StudioSettingsHub.tsx - maybe check if there's any step="1" for stock/quantity?
let ssh = fs.readFileSync('src/StudioSettingsHub.tsx', 'utf8');
// replace `type="number"` without step, or with step=1, for material quantities, wait, materials are managed in MarketsRegisterManager.tsx mostly. Let's see if StudioSettingsHub has any.
ssh = ssh.replace(
  /type="number" value=\{newMaterial\.quantity\} onChange=\{\(e\) => setNewMaterial\(\{ \.\.\.newMaterial, quantity: Number\(e\.target\.value\) \}\)\}/g,
  'type="number" step="any" value={newMaterial.quantity} onChange={(e) => setNewMaterial({ ...newMaterial, quantity: e.target.value === "" ? "" : Number(e.target.value) })}'
);
fs.writeFileSync('src/StudioSettingsHub.tsx', ssh);


console.log("Patched decimals.");
