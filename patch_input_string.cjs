const fs = require('fs');

let rbm = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

rbm = rbm.replace(
  /const val = e\.target\.value === "" \? "" : \(parseFloat\(e\.target\.value\) \|\| 0\);/g,
  'const val = e.target.value;'
);
rbm = rbm.replace(
  /onChange=\{\(e\) => setNewHardwareQty\(e\.target\.value === "" \? "" : \(parseFloat\(e\.target\.value\) \|\| 0\)\)\}/g,
  'onChange={(e) => setNewHardwareQty(e.target.value)}'
);
rbm = rbm.replace(
  /const \[newHardwareQty, setNewHardwareQty\] = useState\(1\);/g,
  'const [newHardwareQty, setNewHardwareQty] = useState<number | string>(1);'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', rbm);
console.log("Patched RecipeBuilderMatrix for string inputs.");

let mrm = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');
mrm = mrm.replace(
  /onChange=\{e => setEditingItem\(\{ \.\.\.editingItem, stock: Number\(e\.target\.value\) \|\| 0 \}\)\}/g,
  'onChange={e => setEditingItem({ ...editingItem, stock: e.target.value })}'
);
fs.writeFileSync('src/MarketsRegisterManager.tsx', mrm);
console.log("Patched MarketsRegisterManager.");

let rmb = fs.readFileSync('src/ReadyMadeBuilderModal.tsx', 'utf8');
rmb = rmb.replace(
  /const \[stockQty, setStockQty\] = useState\(1\);/g,
  'const [stockQty, setStockQty] = useState<number | string>(1);'
);
rmb = rmb.replace(
  /onChange=\{\(e\) => setStockQty\(e\.target\.value === "" \? "" : Number\(e\.target\.value\)\)\}/g,
  'onChange={(e) => setStockQty(e.target.value)}'
);
fs.writeFileSync('src/ReadyMadeBuilderModal.tsx', rmb);
console.log("Patched ReadyMadeBuilderModal.");

let ssh = fs.readFileSync('src/StudioSettingsHub.tsx', 'utf8');
ssh = ssh.replace(
  /quantity: e\.target\.value === "" \? "" : Number\(e\.target\.value\)/g,
  'quantity: e.target.value'
);
fs.writeFileSync('src/StudioSettingsHub.tsx', ssh);
console.log("Patched StudioSettingsHub.");

