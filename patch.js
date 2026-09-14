import fs from 'fs';
let serverStr = fs.readFileSync('server.ts', 'utf8');

serverStr = serverStr.replace(
  /res\.json\(\{ url: session\.url \}\);/,
  `const qrCode = await QRCode.toDataURL(session.url, { width: 300, margin: 2, color: { dark: '#1c1917', light: '#ffffff' } });
    res.json({ url: session.url, qrCode });`
);
fs.writeFileSync('server.ts', serverStr);
