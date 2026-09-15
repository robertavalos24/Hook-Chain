import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

code = code.replace(/children:"v1\.1 \(Updated: Sept 14\)"/g, 'children:window.HC_APP_VERSION||"v1.0.4"');

fs.writeFileSync('assets/index-DvHwwmCa.js', code);

let html = fs.readFileSync('index.html', 'utf8');
if (!html.includes('HC_APP_VERSION')) {
  html = html.replace('</title>', '</title>\n    <script>window.HC_APP_VERSION = "v1.0.4";</script>');
  fs.writeFileSync('index.html', html);
}
