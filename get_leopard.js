import https from 'https';
import fs from 'fs';

const url = 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Leopard_pattern.svg/128px-Leopard_pattern.svg.png';

https.get(url, (res) => {
  const chunks = [];
  res.on('data', c => chunks.push(c));
  res.on('end', () => {
    const buf = Buffer.concat(chunks);
    const b64 = 'data:image/png;base64,' + buf.toString('base64');
    fs.writeFileSync('leopard_b64.txt', b64);
    console.log("Downloaded valid leopard");
  });
}).on('error', err => console.log(err));
