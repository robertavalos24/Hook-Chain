import fs from 'fs';

let content = fs.readFileSync('build-dashboard.js', 'utf8');

content = content.replace(
  /await esbuild\.build\({\n      \.\.\.commonOpts,\n      entryPoints: \["src\/AdminRecipePicker\.tsx"\],\n      outfile: "public\/admin-recipe-picker\.js",\n    }\);/,
  `await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/AdminRecipePicker.tsx"],
      outfile: "public/admin-recipe-picker.js",
      external: ["react", "react-dom"],
      jsx: "transform",
      jsxFactory: "window.HookAndChainReact.createElement",
      jsxFragment: "window.HookAndChainReact.Fragment",
    });`
);

fs.writeFileSync('build-dashboard.js', content);
