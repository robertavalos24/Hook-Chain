import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

code = code.replace(/children:window\.HC_APP_VERSION\|\|"v1\.0\.4"/g, 'children:window.HC_APP_VERSION||"v1.0.5"');
code = code.replace(/children:"v1\.1 \(Updated: Sept 14\)"/g, 'children:window.HC_APP_VERSION||"v1.0.5"');

fs.writeFileSync('assets/index-DvHwwmCa.js', code);

let html = fs.readFileSync('index.html', 'utf8');
html = html.replace('window.HC_APP_VERSION = "v1.0.4";', 'window.HC_APP_VERSION = "v1.0.5";');
if (!html.includes('HC_APP_VERSION')) {
  html = html.replace('</title>', '</title>\n    <script>window.HC_APP_VERSION = "v1.0.5";</script>');
}
fs.writeFileSync('index.html', html);
