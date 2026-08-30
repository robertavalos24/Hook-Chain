import fs from 'fs';
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const searchClean = `    // Clean up empty colorway entries
    const cleanColorways: Record<string, string> = {};
    Object.entries(colorwayImages).forEach(([k, v]) => {
      const val = typeof v === 'string' ? v.trim() : '';
      if (val) {
        cleanColorways[k] = val;
      }
    });`;
    
const replaceClean = `    // Save colorways (allow empty strings so users can define available colors even without custom photos)
    const cleanColorways: Record<string, string> = {};
    Object.entries(colorwayImages).forEach(([k, v]) => {
      cleanColorways[k] = typeof v === 'string' ? v.trim() : '';
    });`;
    
code = code.replace(searchClean, replaceClean);
fs.writeFileSync('src/components/Recipes.tsx', code);
