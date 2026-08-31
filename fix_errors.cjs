const fs = require('fs');

let types = fs.readFileSync('src/types.ts', 'utf-8');
let typesLines = types.split('\n');
typesLines.splice(38, 1);
fs.writeFileSync('src/types.ts', typesLines.join('\n'));

let modal = fs.readFileSync('src/components/ReadyMadeBagModal.tsx', 'utf-8');
modal = modal.replace('const executeSave = (shouldDeduct: boolean) => {\n    e.preventDefault();', 'const executeSave = (shouldDeduct: boolean) => {');
fs.writeFileSync('src/components/ReadyMadeBagModal.tsx', modal);

