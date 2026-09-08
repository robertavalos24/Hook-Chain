const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 'De&&!Fs.email&&(yn.email=De,un=!0)';
const replacement = 'De&&Fs.email!==De&&(yn.email=De,un=!0)';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully patched Xo to allow overwriting customer email.");
} else {
    console.log("Target not found!");
}
