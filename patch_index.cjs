const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf-8');

if (!html.includes('originalSetItem')) {
  html = html.replace(
    'window.addEventListener("hc_materials_updated", function() { if (isAdmin()) pushToServer(); });',
    `window.addEventListener("hc_materials_updated", function() { if (isAdmin()) pushToServer(); });
        var originalSetItem = localStorage.setItem;
        localStorage.setItem = function(key, value) {
          originalSetItem.apply(this, arguments);
          if (key === 'hc_materials' && isAdmin()) {
            clearTimeout(window._pushTimeout);
            window._pushTimeout = setTimeout(pushToServer, 1000);
          }
        };`
  );
  fs.writeFileSync('index.html', html);
  console.log("Patched index.html");
} else {
  console.log("Already patched");
}
