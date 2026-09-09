const fs = require('fs');
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const target = '{adminPin:a,isAdminAuthenticated:i,setIsAdminAuthenticated:c,isAdminModalOpen:u,openAdminModal:p,closeAdminModal:h}=_r();C.useEffect(()=>{window.__triggerAdminLogin=p;return()=>{window.__triggerAdminLogin=null;}},[p]),';
const replacement = '{adminPin:a,isAdminAuthenticated:i,setIsAdminAuthenticated:c,isAdminModalOpen:u,openAdminModal:p,closeAdminModal:h}=_r(),_dummy=(C.useEffect(()=>{window.__triggerAdminLogin=p;return()=>{window.__triggerAdminLogin=null;}},[p]),0),';

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('assets/index-DvHwwmCa.js', code);
    console.log("Successfully fixed comma declaration issue.");
} else {
    console.log("Target not found!");
}
