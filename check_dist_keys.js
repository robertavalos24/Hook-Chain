import fs from 'fs';
if (fs.existsSync('dist/assets/index-UkmFDwx1.js')) {
  const code = fs.readFileSync('dist/assets/index-UkmFDwx1.js', 'utf8');
  console.log('dist has key:\"step-\":', code.includes('key:"step-'));
  console.log('dist has key:\"model-\":', code.includes('key:"model-'));
  console.log('dist has key:\"strap-\":', code.includes('key:"strap-'));
  console.log('dist has key:\"hardware-\":', code.includes('key:"hardware-'));
  console.log('dist has key:\"yarn-\":', code.includes('key:"yarn-'));
}
