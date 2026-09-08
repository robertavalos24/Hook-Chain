const fs = require('fs');
let bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const brokenQP = `functionQP(n,e){consttotYrn=e.filter(m=>m.category==="Yarn"||m.unit==="skeins"||String(m.name).toLowerCase().includes("yarn")).reduce((s,m)=>s+(m.stock||0),0);returnn.map(s=>{leta=(s.materials||[]).map(p=>{consth=vn(e,p.materialId);constisYrn=h&&(h.category==="Yarn"||h.unit==="skeins"||String(h.name).toLowerCase().includes("yarn"));constb=isYrn?totYrn:(h&&h.stock||0);constN=p.quantity||1;constg=N>0?Math.floor(b/N):999;return{material:h,materialId:p.materialId,requiredQty:N,currentStock:b,canMakeForThisMat:g,isYrn}});if(a.length===0){a=[{material:{name:"AnyYarn(Estimated)",category:"Yarn"},materialId:"generic_yarn",requiredQty:1.5,currentStock:totYrn,canMakeForThisMat:Math.floor(totYrn/1.5),isYrn:true}];}leti=1/0,c=a[0];a.forEach(p=>{p.canMakeForThisMat<i&&(i=p.canMakeForThisMat,c=p)});constu=i===1/0?0:i;return{recipe:s,maxUnits:u,bottleneckMaterial:(c==null?void0:c.material)||void0,bottleneckNeeded:c==null?void0:c.requiredQty,bottleneckStock:c==null?void0:c.currentStock,allRequirementsMet:u>0,materialDetails:a}})};`;

const fixedQP = `function QP(n,e){const totYrn=e.filter(m=>m.category==="Yarn"||m.unit==="skeins"||String(m.name).toLowerCase().includes("yarn")).reduce((s,m)=>s+(m.stock||0),0);return n.map(s=>{let a=(s.materials||[]).map(p=>{const h=vn(e,p.materialId);const isYrn=h&&(h.category==="Yarn"||h.unit==="skeins"||String(h.name).toLowerCase().includes("yarn"));const b=isYrn?totYrn:(h&&h.stock||0);const N=p.quantity||1;const g=N>0?Math.floor(b/N):999;return{material:h,materialId:p.materialId,requiredQty:N,currentStock:b,canMakeForThisMat:g,isYrn}});if(a.length===0){a=[{material:{name:"Any Yarn (Estimated)",category:"Yarn"},materialId:"generic_yarn",requiredQty:1.5,currentStock:totYrn,canMakeForThisMat:Math.floor(totYrn/1.5),isYrn:true}];}let i=1/0,c=a[0];a.forEach(p=>{p.canMakeForThisMat<i&&(i=p.canMakeForThisMat,c=p)});const u=i===1/0?0:i;return{recipe:s,maxUnits:u,bottleneckMaterial:(c==null?void 0:c.material)||void 0,bottleneckNeeded:c==null?void 0:c.requiredQty,bottleneckStock:c==null?void 0:c.currentStock,allRequirementsMet:u>0,materialDetails:a}})};`;

if (bundle.includes(brokenQP.replace(/;$/, ''))) {
  bundle = bundle.replace(brokenQP.replace(/;$/, ''), fixedQP.replace(/;$/, ''));
  console.log("Fixed broken QP");
} else {
  console.log("brokenQP not found");
  // maybe it didn't include the trailing semicolon
}

fs.writeFileSync('assets/index-DvHwwmCa.js', bundle);
