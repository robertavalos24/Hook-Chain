const fs = require("fs");
const path = require("path");

const kpPath = path.join(__dirname, "modern_kp.js");
let content = fs.readFileSync(kpPath, "utf8");

// 1. Add QrSvgIcon at the top if not present
if (!content.includes("function QrSvgIcon(")) {
  const qrSvgDef = `function QrSvgIcon({className="w-4 h-4"}){
  return t.jsxDEV("svg",{
    viewBox:"0 0 24 24",
    fill:"none",
    stroke:"currentColor",
    strokeWidth:"2",
    strokeLinecap:"round",
    strokeLinejoin:"round",
    className:className,
    children:[
      t.jsxDEV("rect",{x:"3",y:"3",width:"7",height:"7"},void 0,!1,{},this),
      t.jsxDEV("rect",{x:"14",y:"3",width:"7",height:"7"},void 0,!1,{},this),
      t.jsxDEV("rect",{x:"14",y:"14",width:"7",height:"7"},void 0,!1,{},this),
      t.jsxDEV("rect",{x:"3",y:"14",width:"7",height:"7"},void 0,!1,{},this)
    ]
  },void 0,!1,{},this);
}
`;
  content = qrSvgDef + content;
  console.log("Added QrSvgIcon definition at the top!");
}

fs.writeFileSync(kpPath, content, "utf8");
console.log("Updated modern_kp.js with QrSvgIcon!");
