import fs from 'fs';
import path from 'path';

const assetsDir = 'assets';
const files = fs.readdirSync(assetsDir);
for (const file of files) {
  if (file.endsWith('.js')) {
    const filePath = path.join(assetsDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    content = content.replace(/\balert\(/g, 'console.warn(');
    fs.writeFileSync(filePath, content);
    console.log('Patched ' + filePath);
  }
}

// Also patch the copies in dist/assets just in case
const distAssetsDir = 'dist/assets';
if (fs.existsSync(distAssetsDir)) {
    const distFiles = fs.readdirSync(distAssetsDir);
    for (const file of distFiles) {
    if (file.endsWith('.js')) {
        const filePath = path.join(distAssetsDir, file);
        let content = fs.readFileSync(filePath, 'utf8');
        content = content.replace(/\balert\(/g, 'console.warn(');
        fs.writeFileSync(filePath, content);
        console.log('Patched ' + filePath);
    }
    }
}
