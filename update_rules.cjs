const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(
  "    match /{document=**} {",
  "    match /settings/{document=**} {\n      allow read: if true;\n      allow write: if isOwner();\n    }\n    match /bagPhotos/{document=**} {\n      allow read: if true;\n      allow write: if isOwner();\n    }\n    match /{document=**} {"
);

fs.writeFileSync('firestore.rules', rules);
console.log("Updated firestore.rules!");
