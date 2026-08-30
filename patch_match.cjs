const fs = require('fs');
let content = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

const newMatch = `  // Match Leopard
  if (lower.includes('leopard') && lower.includes('chelsea')) {
    return 'chelsea-leopard';
  }
  
  // Match Blue/Green Sam
  if ((lower.includes('blue') || lower.includes('green') || lower.includes('teal')) && (lower.includes('sam') || lower.includes('clutch'))) {
    return 'sam-handle-bluegreen';
  }

  // Match Red/Burgundy Sam
  if ((lower.includes('red') || lower.includes('burgundy')) && (lower.includes('sam') || lower.includes('clutch'))) {
    return 'sam-no-handle-red';
  }

  // Match Double Chelsea`;

content = content.replace("  // Match Double Chelsea", newMatch);

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', content);
console.log('patched matches');
