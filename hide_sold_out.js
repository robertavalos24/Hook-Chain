import fs from 'fs';
let content = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

// The original logic: return N&&(le=le.filter(ze=>(ze.stock||0)>0)),xe!=="all"&&(le=le.filter(ze=>co(ze,o).displayName.toLowerCase()===xe.toLowerCase())),le
// Let's replace it with: return le=le.filter(ze=>(ze.stock||0)>0),xe!=="all"&&(le=le.filter(ze=>co(ze,o).displayName.toLowerCase()===xe.toLowerCase())),le
// so it ALWAYS filters stock > 0 in the customer portal.

const search = 'return N&&(le=le.filter(ze=>(ze.stock||0)>0)),xe!=="all"&&(le=le.filter(ze=>co(ze,o).displayName.toLowerCase()===xe.toLowerCase())),le';
const replace = 'return le=le.filter(ze=>(ze.stock||0)>0),xe!=="all"&&(le=le.filter(ze=>co(ze,o).displayName.toLowerCase()===xe.toLowerCase())),le';

if (content.includes(search)) {
    content = content.replace(search, replace);
    fs.writeFileSync('assets/index-DvHwwmCa.js', content);
    console.log("Successfully patched CustomerPortal to ALWAYS hide sold out ready made bags.");
} else {
    console.log("Search string not found!");
}
