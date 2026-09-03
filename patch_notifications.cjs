const fs = require('fs');

let content = fs.readFileSync('src/utils/orderNotifications.ts', 'utf-8');

// Replace logoUrl and add iconUrl
content = content.replace(
  'const logoUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/logo.svg";',
  'const logoUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/LOGO.jpg";\n  const iconUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/ICON.jpg";'
);

// We should replace the img src for the footer icon if there is one.
// Let's see the footer of the email in orderNotifications.ts.
fs.writeFileSync('src/utils/orderNotifications.ts', content);
