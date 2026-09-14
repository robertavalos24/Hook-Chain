import fs from 'fs';

let content = fs.readFileSync('index.html', 'utf8');

if (!content.includes('/admin-recipe-picker.js')) {
  content = content.replace(
    /"\/order-status-dashboard\.js\?v=4",/,
    '"/order-status-dashboard.js?v=4",\n          "/admin-recipe-picker.js?v=4",'
  );
  fs.writeFileSync('index.html', content);
}
