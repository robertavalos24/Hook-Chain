const fs = require('fs');

let content = fs.readFileSync('src/utils/orderNotifications.ts', 'utf-8');

// The host base
const logoUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/LOGO.jpg";
const iconUrl = "https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/ICON.jpg";

// Make sure we use the logoUrl in headers
content = content.replace(/const logoUrl = [^;]+;/g, `const logoUrl = "${logoUrl}";\n  const iconUrl = "${iconUrl}";`);

// Update the headers to have fallback for logo just in case
content = content.replace(/<img src="\$\{logoUrl\}" alt="Hook &amp; Chain"/g, `<img src="\${logoUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/logo.svg'" alt="Hook &amp; Chain"`);

// Find the footer blocks and add the icon image to them
const footerHtml = `
              <div style="margin-bottom: 12px;">
                <img src="\${iconUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/icon.svg'" alt="H&C" style="display: inline-block; height: 32px; width: 32px; border-radius: 50%;" />
              </div>
              <p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #44403c;">`;

// We have multiple footers
content = content.replace(/<p style="margin: 0 0 4px 0; font-size: 13px; font-weight: 600; color: #44403c;">/g, footerHtml);

// One of them is slightly different:
const footerHtml2 = `
              <div style="margin-bottom: 12px;">
                <img src="\${iconUrl}" onerror="this.src='https://ais-dev-bbr3tiojen6w2sctdfavxa-154756525770.us-west2.run.app/icon.svg'" alt="H&C" style="display: inline-block; height: 32px; width: 32px; border-radius: 50%;" />
              </div>
              <p style="margin: 0 0 12px 0; font-size: 13px; color: #78716c; font-weight: 600;">`;
content = content.replace(/<p style="margin: 0 0 12px 0; font-size: 13px; color: #78716c; font-weight: 600;">/g, footerHtml2);

fs.writeFileSync('src/utils/orderNotifications.ts', content);
