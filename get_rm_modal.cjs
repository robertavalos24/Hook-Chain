const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const search = 'function Gse({onSelectCustomerForOrder';
const prevFuncIdx = content.lastIndexOf('function', search ? content.indexOf(search) - 10 : -1);
if (prevFuncIdx !== -1) {
  console.log(content.substring(prevFuncIdx, prevFuncIdx + 3000));
}
