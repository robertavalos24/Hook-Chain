const fs = require('fs');
const bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
const match = bundle.match(/xs=C\.useMemo\(\(\)=>QP\(e,n\)\.reduce\(\(_e,it\)=>_e\+it\.maxUnits,0\),\[e,n\]\)/);
console.log(match ? "Found xs" : "Not found");
