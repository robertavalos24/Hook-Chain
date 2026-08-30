import fs from 'fs';

let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const searchSection = `            {/* SECTION: Bag Photos & Colorway Variations */}`;
const endSection = `            {/* Material Requirements */}`;

const startIndex = code.indexOf(searchSection);
const endIndex = code.indexOf(endSection);

if (startIndex !== -1 && endIndex !== -1) {
    code = code.substring(0, startIndex) + code.substring(endIndex);
}

fs.writeFileSync('src/components/Recipes.tsx', code);
