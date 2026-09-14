import fs from 'fs';

const filePath = 'src/AdminRecipePicker.tsx';
let content = fs.readFileSync(filePath, 'utf8');

if (!content.includes('@jsx window.HookAndChainReact.createElement')) {
    content = '/** @jsx window.HookAndChainReact.createElement */\n/** @jsxFrag window.HookAndChainReact.Fragment */\n' + content;
    fs.writeFileSync(filePath, content);
}
