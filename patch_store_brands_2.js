import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

const s = `  const deleteCustomCategory = (category: string) => {
    setCustomCategories(prev => {
      const next = prev.filter(c => c !== category);
      try {
        localStorage.setItem('hc_custom_categories', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };`;

const r = `  const deleteCustomCategory = (category: string) => {
    setCustomCategories(prev => {
      const next = prev.filter(c => c !== category);
      try {
        localStorage.setItem('hc_custom_categories', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const deleteBrand = (brand: string) => {
    setDeletedBrands(prev => {
      if (prev.includes(brand)) return prev;
      return [...prev, brand];
    });
    setMaterials(prev => {
      let changed = false;
      const next = prev.map(m => {
        if (m.brand && m.brand.trim().toLowerCase() === brand.trim().toLowerCase()) {
          changed = true;
          return { ...m, brand: undefined };
        }
        return m;
      });
      return changed ? next : prev;
    });
  };`;
code = code.replace(s, r);

fs.writeFileSync('src/store.tsx', code);
