const fs = require('fs');
let code = fs.readFileSync('src/components/Settings.tsx', 'utf8');

code = code.replace(/<code className="bg-stone-900 px-1 rounded text-stone-300">\{\{customerName\}\}<\/code>/g, '<code className="bg-stone-900 px-1 rounded text-stone-300">{"{{customerName}}"}</code>');
code = code.replace(/<code className="bg-stone-900 px-1 rounded text-stone-300">\{\{recipeName\}\}<\/code>/g, '<code className="bg-stone-900 px-1 rounded text-stone-300">{"{{recipeName}}"}</code>');
code = code.replace(/<code className="bg-stone-900 px-1 rounded text-stone-300">\{\{yarnColor\}\}<\/code>/g, '<code className="bg-stone-900 px-1 rounded text-stone-300">{"{{yarnColor}}"}</code>');
code = code.replace(/<code className="bg-stone-900 px-1 rounded text-stone-300">\{\{orderId\}\}<\/code>/g, '<code className="bg-stone-900 px-1 rounded text-stone-300">{"{{orderId}}"}</code>');

fs.writeFileSync('src/components/Settings.tsx', code);
