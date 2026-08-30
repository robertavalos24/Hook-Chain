const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace the admin button in the header (w-10 h-10 ...)
code = code.replace(/<button[^>]*onClick=\{openAdminModal\}[^>]*>[\s\S]*?<\/button>/g, '');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
