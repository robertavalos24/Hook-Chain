const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
    'match /commissionVariations/{document=**} {\n      allow read: if true;\n      allow write: if isOwner();\n    }',
    'match /commissionVariations/{document=**} {\n      allow read: if true;\n      allow write: if true;\n    }'
);

fs.writeFileSync('firestore.rules', rules);
console.log("Patched firestore.rules to allow write to commissionVariations for REST API.");
