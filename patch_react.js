import fs from 'fs';

const filePath = 'assets/index-DvHwwmCa.js';
let content = fs.readFileSync(filePath, 'utf8');

// Inject window.React = B at the end of the file before the final render
if (!content.includes('window.HookAndChainReact = B;')) {
    content = content.replace(
        /M_\.createRoot\(document\.getElementById\("root"\)\)/,
        'window.HookAndChainReact = B; M_.createRoot(document.getElementById("root"))'
    );
    fs.writeFileSync(filePath, content);
    console.log("Patched React into window!");
} else {
    console.log("React already in window.");
}
