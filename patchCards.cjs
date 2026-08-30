const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(
  /{CLUTCH_PHOTO_HANDLE \? \(/g, 
  `{getClutchVariantPhoto(false, clutchSequins, clutchFringe) ? (`
);
code = code.replace(
  /src={CLUTCH_PHOTO_HANDLE}/g, 
  `src={getClutchVariantPhoto(false, clutchSequins, clutchFringe)}`
);

code = code.replace(
  /{CLUTCH_PHOTO_NO_HANDLE \? \(/g, 
  `{getClutchVariantPhoto(true, clutchSequins, clutchFringe) ? (`
);
code = code.replace(
  /src={CLUTCH_PHOTO_NO_HANDLE}/g, 
  `src={getClutchVariantPhoto(true, clutchSequins, clutchFringe)}`
);

code = code.replace(
  /{\(clutchHandleStyle === 'no-handle' \? CLUTCH_PHOTO_NO_HANDLE_SEQUINS : CLUTCH_PHOTO_SEQUINS\) \? \(/g, 
  `{getClutchVariantPhoto(clutchHandleStyle === 'no-handle', true, clutchFringe) ? (`
);
code = code.replace(
  /src={clutchHandleStyle === 'no-handle' \? CLUTCH_PHOTO_NO_HANDLE_SEQUINS : CLUTCH_PHOTO_SEQUINS}/g, 
  `src={getClutchVariantPhoto(clutchHandleStyle === 'no-handle', true, clutchFringe)}`
);

code = code.replace(
  /{CLUTCH_PHOTO_FRINGE \? \(/g, 
  `{getClutchVariantPhoto(clutchHandleStyle === 'no-handle', clutchSequins, true) ? (`
);
code = code.replace(
  /src={CLUTCH_PHOTO_FRINGE}/g, 
  `src={getClutchVariantPhoto(clutchHandleStyle === 'no-handle', clutchSequins, true)}`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code, 'utf8');
console.log("Patched cards");
