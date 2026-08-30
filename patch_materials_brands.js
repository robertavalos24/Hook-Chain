import fs from 'fs';
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// 1. Destructure deletedBrands, deleteBrand
code = code.replace(
  '    addCustomCategory, \n    deleteCustomCategory,',
  '    addCustomCategory, \n    deleteCustomCategory,\n    deletedBrands,\n    deleteBrand,'
);

// 2. Filter allBrands
code = code.replace(
  '  const allBrands = useMemo(() => {',
  `  const allBrands = useMemo(() => {`
);
// wait, the regex might be tricky. Let's just do a string replace for the inside of allBrands.
const allBrandsOld = `  const allBrands = useMemo(() => {
    const brandsSet = new Set<string>();
    KNOWN_BRANDS.forEach(b => {
      // Check if at least one material belongs to this known brand or matches its name
      if (materials.some(m => (m.brand && m.brand.toLowerCase() === b.toLowerCase()) || (m.name && m.name.toLowerCase().includes(b.toLowerCase())))) {
        brandsSet.add(b);
      }
    });
    materials.forEach(m => {
      const explicit = m.brand?.trim();
      if (explicit) {
        brandsSet.add(explicit);
      } else {
        const inferred = inferBrand(m);
        if (inferred) brandsSet.add(inferred);
      }
    });
    return Array.from(brandsSet).sort();
  }, [materials]);`;

const allBrandsNew = `  const allBrands = useMemo(() => {
    const brandsSet = new Set<string>();
    KNOWN_BRANDS.forEach(b => {
      if (deletedBrands.includes(b)) return;
      if (materials.some(m => (m.brand && m.brand.toLowerCase() === b.toLowerCase()) || (m.name && m.name.toLowerCase().includes(b.toLowerCase())))) {
        brandsSet.add(b);
      }
    });
    materials.forEach(m => {
      const explicit = m.brand?.trim();
      if (explicit && !deletedBrands.includes(explicit)) {
        brandsSet.add(explicit);
      } else {
        const inferred = inferBrand(m);
        if (inferred && !deletedBrands.includes(inferred)) brandsSet.add(inferred);
      }
    });
    return Array.from(brandsSet).sort();
  }, [materials, deletedBrands]);`;
code = code.replace(allBrandsOld, allBrandsNew);

// 3. Filter KNOWN_BRANDS in chips
code = code.replace(
  '{KNOWN_BRANDS.map(b => {',
  '{KNOWN_BRANDS.filter(b => !deletedBrands.includes(b)).map(b => {'
);

fs.writeFileSync('src/components/Materials.tsx', code);
