const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const target = `    const recipients = Array.isArray(to) ? to.filter(Boolean).join(", ") : to;
    const contentText = body || text || "";`;

const replacement = `    const recipients = Array.isArray(to) ? to.filter(Boolean).join(", ") : to;
    
    // Deduplication check to prevent spamming customers with identical emails
    const dedupKey = \`\${recipients}|\${subject}\`;
    const now = Date.now();
    const lastSent = emailSentCache.get(dedupKey);
    // Block duplicate emails to the same recipient with the same subject within 12 hours
    if (lastSent && (now - lastSent) < 12 * 60 * 60 * 1000) {
      console.log(\`[Email Deduplication] Blocked duplicate email to \${recipients} with subject: "\${subject}"\`);
      return res.json({ success: true, message: "Email suppressed by deduplication cache.", deduplicated: true });
    }
    emailSentCache.set(dedupKey, now);

    const contentText = body || text || "";`;

const globalTarget = `app.post("/api/email/send"`;
const globalReplacement = `const emailSentCache = new Map<string, number>();\n\napp.post("/api/email/send"`;

if (code.includes(target)) {
  code = code.replace(target, replacement);
  code = code.replace(globalTarget, globalReplacement);
  fs.writeFileSync('server.ts', code);
  console.log('Successfully patched server.ts email deduplication.');
} else {
  console.log('Target not found in server.ts');
}
