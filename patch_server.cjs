const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const target = `const { to, subject, body, text, html, bcc } = req.body;`;
const replacement = `const { to, subject, body, text, html, bcc, orderId, emailType } = req.body;`;
code = code.replace(target, replacement);

const dedupTarget = `    // Deduplication check to prevent spamming customers with identical emails
    const dedupKey = \`\${recipients}|\${subject}\`;`;

const dedupReplacement = `    // Deduplication check to prevent spamming customers with identical emails
    const dedupKey = (orderId && emailType) ? \`\${orderId}|\${emailType}\` : \`\${recipients}|\${subject}\`;`;
code = code.replace(dedupTarget, dedupReplacement);

// Also let's change the duration of deduplication from 12 hours to 24 hours just in case, though 12 is fine.
fs.writeFileSync('server.ts', code);
console.log("Patched server.ts deduplication.");
