import fs from 'fs';

let content = fs.readFileSync('build-dashboard.js', 'utf8');

content = content.replace(
  /jsxFragment: "window\.HookAndChainReact\.Fragment",/,
  'jsxFragment: "window.HookAndChainReact.Fragment",\n      tsconfigRaw: `{ "compilerOptions": { "jsx": "react" } }`,'
);

fs.writeFileSync('build-dashboard.js', content);
