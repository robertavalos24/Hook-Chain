const fs = require('fs');
let text = fs.readFileSync('src/utils/bagPhotoRegistry.ts', 'utf8');

// We want to remove the objects for leopard, bluegreen, and red from BAG_PHOTO_DEFINITIONS array.
text = text.replace(/,\s*\{\s*id:\s*'chelsea-leopard'[\s\S]*?'https:\/\/i\.imgur\.com\/ud05u6m\.jpg'\s*\}/, '');
text = text.replace(/,\s*\{\s*id:\s*'sam-handle-bluegreen'[\s\S]*?'https:\/\/i\.imgur\.com\/Sj6lzS1\.jpg'\s*\}/, '');
text = text.replace(/,\s*\{\s*id:\s*'sam-no-handle-red'[\s\S]*?'https:\/\/i\.imgur\.com\/8oi1Q75\.jpg'\s*\}/, '');

// Also remove from matchUploadedFileToBagId
text = text.replace(/\/\/\s*Match Leopard[\s\S]*?return 'chelsea-leopard';\s*\}/, '');
text = text.replace(/\/\/\s*Match Blue\/Green Sam[\s\S]*?return 'sam-handle-bluegreen';\s*\}/, '');
text = text.replace(/\/\/\s*Match Red\/Burgundy Sam[\s\S]*?return 'sam-no-handle-red';\s*\}/, '');

fs.writeFileSync('src/utils/bagPhotoRegistry.ts', text);
