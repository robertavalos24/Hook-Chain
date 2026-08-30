const fs = require('fs');
let text = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

text = text.replace(
  "import { getBagPhotoUrl, matchUploadedFileToBagId } from '../utils/bagPhotoRegistry';",
  "import { getBagPhotoUrl, matchUploadedFileToBagId } from '../utils/bagPhotoRegistry';\nimport { getDynamicBagImageAndFilter, getColorFilterClass } from '../utils/colorFilters';"
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', text);
