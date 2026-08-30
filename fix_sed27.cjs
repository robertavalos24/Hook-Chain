const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

const target = "setUnitCost((pPrice / pQty).toFixed(5).replace(/\\.?0+$/, ''));                                                  }}";
const replacement = "setUnitCost((pPrice / pQty).toFixed(5).replace(/\\.?0+$/, ''));\n                          }\n                        }}";

code = code.split(target).join(replacement);
fs.writeFileSync('src/components/Materials.tsx', code);
