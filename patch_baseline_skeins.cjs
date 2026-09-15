const fs = require('fs');

let rbm = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

rbm = rbm.replace(
  /const \[editBaselineSkeins, setEditBaselineSkeins\] = useState<number>\(2\.0\);/g,
  'const [editBaselineSkeins, setEditBaselineSkeins] = useState<number | string>(2.0);'
);
rbm = rbm.replace(
  /onChange=\{\(e\) => setEditBaselineSkeins\(parseFloat\(e\.target\.value\) \|\| 2\.0\)\}/g,
  'onChange={(e) => setEditBaselineSkeins(e.target.value)}'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', rbm);
console.log("Patched setEditBaselineSkeins.");
