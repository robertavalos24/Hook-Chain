const fs = require('fs');
let bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const oldQP = `function QP(n,e){return n.map(s=>{const a=(s.materials||[]).map(p=>{const h=vn(e,p.materialId),b=h&&h.stock||0,N=p.quantity||1,g=N>0?Math.floor(b/N):999;return{material:h,materialId:p.materialId,requiredQty:N,currentStock:b,canMakeForThisMat:g}});if(a.length===0)return{recipe:s,maxUnits:0,allRequirementsMet:!1,materialDetails:[]};let i=1/0,c=a[0];a.forEach(p=>{p.canMakeForThisMat<i&&(i=p.canMakeForThisMat,c=p)});const u=i===1/0?0:i;return{recipe:s,maxUnits:u,bottleneckMaterial:(c==null?void 0:c.material)||void 0,bottleneckNeeded:c==null?void 0:c.requiredQty,bottleneckStock:c==null?void 0:c.currentStock,allRequirementsMet:u>0,materialDetails:a}})}`;

const newQP = `function QP(n,e){
  const totYrn = e.filter(m => m.category==="Yarn"||m.unit==="skeins"||String(m.name).toLowerCase().includes("yarn")).reduce((s,m)=>s+(m.stock||0),0);
  return n.map(s=>{
    let a=(s.materials||[]).map(p=>{
      const h=vn(e,p.materialId);
      const isYrn = h && (h.category==="Yarn"||h.unit==="skeins"||String(h.name).toLowerCase().includes("yarn"));
      const b=isYrn ? totYrn : (h&&h.stock||0);
      const N=p.quantity||1;
      const g=N>0?Math.floor(b/N):999;
      return{material:h,materialId:p.materialId,requiredQty:N,currentStock:b,canMakeForThisMat:g,isYrn}
    });
    if(a.length===0){
       a = [{
          material: {name: "Any Yarn (Estimated)", category: "Yarn"},
          materialId: "generic_yarn",
          requiredQty: 1.5,
          currentStock: totYrn,
          canMakeForThisMat: Math.floor(totYrn/1.5),
          isYrn: true
       }];
    }
    let i=1/0,c=a[0];
    a.forEach(p=>{
      p.canMakeForThisMat<i&&(i=p.canMakeForThisMat,c=p)
    });
    const u=i===1/0?0:i;
    return{recipe:s,maxUnits:u,bottleneckMaterial:(c==null?void 0:c.material)||void 0,bottleneckNeeded:c==null?void 0:c.requiredQty,bottleneckStock:c==null?void 0:c.currentStock,allRequirementsMet:u>0,materialDetails:a}
  })
}`;

if (bundle.includes(oldQP)) {
  bundle = bundle.replace(oldQP, newQP.replace(/\s+/g, ''));
  console.log("Patched QP");
} else {
  console.log("oldQP not found");
}

const oldXs = `xs=C.useMemo(()=>QP(e,n).reduce((_e,it)=>_e+it.maxUnits,0),[e,n])`;
const newXs = `xs=C.useMemo(()=>{const ty=n.filter(m=>m.category==="Yarn"||m.unit==="skeins"||String(m.name).toLowerCase().includes("yarn")).reduce((s,m)=>s+(m.stock||0),0);return Math.floor(ty/1.5)},[e,n])`;

if (bundle.includes(oldXs)) {
  bundle = bundle.replace(oldXs, newXs);
  console.log("Patched xs");
} else {
  console.log("oldXs not found");
}

const oldH = `h=C.useMemo(()=>p.reduce((g,B)=>g+B.maxUnits,0),[p])`;
const newH = `h=C.useMemo(()=>{const ty=n.filter(m=>m.category==="Yarn"||m.unit==="skeins"||String(m.name).toLowerCase().includes("yarn")).reduce((s,m)=>s+(m.stock||0),0);return Math.floor(ty/1.5)},[n])`;

if (bundle.includes(oldH)) {
  bundle = bundle.replace(oldH, newH);
  console.log("Patched h");
} else {
  console.log("oldH not found");
}

fs.writeFileSync('assets/index-DvHwwmCa.js', bundle);
