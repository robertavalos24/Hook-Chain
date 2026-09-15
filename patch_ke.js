import fs from 'fs';
let code = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

// The original filter:
// const Ke=v.useMemo(()=>{let q=X;return q=q.filter(ve=>(ve.stock||0)>0),be!=="all"&&(q=q.filter(ve=>bo(ve,o).displayName.toLowerCase()===be.toLowerCase())),q},[X,N,be,o,ae])
const keRegex = /const Ke=v\.useMemo\(\(\)=>\{let q=X;return q=q\.filter\(ve=>\(ve\.stock\|\|0\)>0\)/;

if (code.match(keRegex)) {
  code = code.replace(keRegex, 'const Ke=v.useMemo(()=>{let q=X;return q=q.filter(ve=>(ve.stock||0)>0&&ve.status!=="sold"&&ve.status!=="donated"&&ve.status!=="Sold"&&ve.status!=="Donated")');
  fs.writeFileSync('assets/index-DvHwwmCa.js', code);
  console.log("Patched Ke filter to exclude sold/donated.");
} else {
  console.log("Could not find Ke regex");
}
