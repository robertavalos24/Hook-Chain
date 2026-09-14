import fs from 'fs';

let content = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');
const search = 'const ze=le.category.toLowerCase().replace(/[^a-z]/g,"");return ze==="readymadebags"||ze==="readymadebag"||ze==="readymade"||ze==="bags"&&le.unit==="bags"';
const replace = 'const ze=le.category.toLowerCase().replace(/[^a-z]/g,"");return ze==="readymadeitems"||ze==="readymadebags"||ze==="readymadebag"||ze==="readymade"||(ze==="bags"&&le.unit==="bags")||["bag","strap","handle"].includes(le.retailType||"")||(le.name&&le.name.toLowerCase().includes("ready-made"))';

if (content.includes(search)) {
    content = content.replace(search, replace);
    fs.writeFileSync('assets/index-DvHwwmCa.js', content);
    console.log("Successfully patched CustomerPortal filtering in bundle!");
} else {
    console.log("Could not find the target string.");
}
