import https from 'https';
import fs from 'fs';

const url = 'https://www.toptal.com/designers/subtlepatterns/uploads/leopard.png'; // TopTal subtle patterns

https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
  const chunks = [];
  res.on('data', c => chunks.push(c));
  res.on('end', () => {
    const buf = Buffer.concat(chunks);
    const b64 = 'data:image/png;base64,' + buf.toString('base64');
    fs.writeFileSync('leopard2_b64.txt', b64);
    console.log("Downloaded valid leopard 2 size: ", b64.length);
  });
}).on('error', err => console.log(err));
