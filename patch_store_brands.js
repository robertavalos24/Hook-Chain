import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

// 1. Add deletedBrands to AppContextType
code = code.replace(
  '  deleteCustomCategory: (category: string) => void;',
  '  deleteCustomCategory: (category: string) => void;\n  deletedBrands: string[];\n  deleteBrand: (brand: string) => void;'
);

// 2. Add state and localStorage logic
const stateInsertion = `  const [customCategories, setCustomCategories] = useState<string[]>(() => {`;
const newStates = `  const [deletedBrands, setDeletedBrands] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hc_deleted_brands');
      if (saved) return JSON.parse(saved);
    } catch(e) {
      console.error(e);
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('hc_deleted_brands', JSON.stringify(deletedBrands));
    } catch(e) {
      console.warn('Failed to persist deletedBrands', e);
    }
  }, [deletedBrands]);

  const [customCategories, setCustomCategories] = useState<string[]>(() => {`;

code = code.replace(stateInsertion, newStates);

// 3. Add deleteBrand function
const funcInsertion = `  const deleteCustomCategory = (category: string) => {
    setCustomCategories(prev => prev.filter(c => c !== category));
  };`;

const newFunc = `  const deleteCustomCategory = (category: string) => {
    setCustomCategories(prev => prev.filter(c => c !== category));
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
code = code.replace(funcInsertion, newFunc);

// 4. Update importData to optionally take deletedBrands? Let's not worry about it, local is fine.
// Just add to the return value
code = code.replace(
  `      customCategories, addCustomCategory, deleteCustomCategory,`,
  `      customCategories, addCustomCategory, deleteCustomCategory, deletedBrands, deleteBrand,`
);

fs.writeFileSync('src/store.tsx', code);
