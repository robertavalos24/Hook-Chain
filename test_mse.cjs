const fs = require('fs');
const bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const match = bundle.match(/function mse\(\{materials:n,recipes:e,onSelectMaterial:s,isOpen:a,onClose:i\}\)\{.*?h=C\.useMemo\(\(\)=>p\.reduce\(\(g,B\)=>g\+B\.maxUnits,0\),\[p\]\)/);
console.log(match ? "Found mse" : "Not found mse");
