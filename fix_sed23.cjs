const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace("                            setUnitCost((pPrice / pQty).toFixed(5).replace(/\\.?0+$/, ''));\n                                                  }}", "                            setUnitCost((pPrice / pQty).toFixed(5).replace(/\\.?0+$/, ''));\n                          }\n                          }}");

fs.writeFileSync('src/components/Materials.tsx', code);
