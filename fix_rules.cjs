const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

// We need to allow update on orders if they only update specific email fields
// Actually, it's easier to just allow update if it's the admin, OR if the request only modifies email confirmation fields.

// Wait, the customer app shouldn't be sending emails! The backend should do it or the admin!
// But the app is a purely frontend app, so the client sends it via /api/email/send.

// Let's modify firestore.rules to allow anyone to update orders, BUT only for email confirmation fields if they aren't owner.
// A simpler approach: Just allow anyone to update `customerConfirmationEmailSent`.

const newOrdersRule = `
    match /orders/{document=**} {
      allow create: if true;
      allow read, delete: if isOwner();
      allow update: if isOwner() || (
        request.resource.data.diff(resource.data).affectedKeys().hasOnly(['customerConfirmationEmailSent', 'customerConfirmationSentAt', 'ownerConfirmationEmailSent', 'ownerConfirmationSentAt'])
      );
    }
`;

rules = rules.replace(/match \/orders\/\{document=\*\*\} \{\s*allow create: if true;\s*allow read, update, delete: if isOwner\(\);\s*\}/, newOrdersRule);
fs.writeFileSync('firestore.rules', rules);
console.log("Updated firestore.rules");
