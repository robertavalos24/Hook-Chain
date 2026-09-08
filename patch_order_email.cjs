const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = 'onChange:j=>Se({...F,customerContact:j.target.value})';
const replacement = 'onChange:j=>{const val = j.target.value; Se({...F, customerContact: val, customerEmail: val.includes("@") ? val : F.customerEmail})}';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully patched OrderEditModal customer contact to also update customerEmail.");
} else {
    console.log("Target not found!");
}
