const fs = require('fs');
let code = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

code = code.replace(
  /export function getYarnColorSwatch\(name: string\): { bg: string; border\?: string } {/,
  `export function getYarnColorSwatch(name: string): { bg: string; border?: string; isPattern?: boolean } {`
);

fs.writeFileSync('src/utils/imageUtils.ts', code, 'utf8');
console.log("Types patched");
