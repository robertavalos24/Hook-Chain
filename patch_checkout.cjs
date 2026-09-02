const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

// The checkout button wrapper in the sidebar starts at around line 1312
// {/* Checkout / Purchase Action Button on Sidebar */}
// <div className="pt-1">
// We want to change this to <div className="pt-1 hidden lg:block">

code = code.replace(
  /{\/\* Checkout \/ Purchase Action Button on Sidebar \*\/}\s*<div className="pt-1">/g,
  '{/* Checkout / Purchase Action Button on Sidebar */}\n                <div className="pt-1 hidden lg:block">'
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
