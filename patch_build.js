import fs from 'fs';

let content = fs.readFileSync('build-dashboard.js', 'utf8');

// Add AdminRecipePicker to esbuild
if (!content.includes('AdminRecipePicker.tsx')) {
  content = content.replace(
    /entryPoints: \["src\/OrderStatusDashboard\.tsx"\],/,
    'entryPoints: ["src/OrderStatusDashboard.tsx"],\n    });\n    await esbuild.build({\n      ...commonOpts,\n      entryPoints: ["src/AdminRecipePicker.tsx"],\n      outfile: "public/admin-recipe-picker.js",'
  );
  
  content = content.replace(
    /fs\.copyFileSync\("public\/order-status-dashboard\.js", "dist\/order-status-dashboard\.js"\);/,
    'fs.copyFileSync("public/order-status-dashboard.js", "dist/order-status-dashboard.js");\n      fs.copyFileSync("public/admin-recipe-picker.js", "dist/admin-recipe-picker.js");'
  );
  
  fs.writeFileSync('build-dashboard.js', content);
}
