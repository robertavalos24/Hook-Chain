import fs from 'fs';
let code = fs.readFileSync('src/store.tsx', 'utf8');

const oldMaterialsState = `  const [materials, setMaterials] = useState<Material[]>(() => {
    const saved = localStorage.getItem('hc_materials');
    if (saved) {
      const parsed = normalizeMaterials(JSON.parse(saved));
      let clean = parsed.filter(m => !isDemoMaterial(m));
      
      // Cleanup: Remove Yarns without photos
      clean = clean.filter(m => {
        if (m.category === 'Yarn' && (!m.imageUrl || m.imageUrl.trim() === '')) {
          return false;
        }
        return true;
      });
      
      // Deduplicate Yarns by exact name (keep the one with highest stock if duplicate)
      const uniqueYarns = new Map<string, Material>();
      const finalMaterials: Material[] = [];
      
      clean.forEach(m => {
        if (m.category === 'Yarn') {
          const nameKey = m.name.trim().toLowerCase();
          if (uniqueYarns.has(nameKey)) {
            const existing = uniqueYarns.get(nameKey)!;
            if (m.stock > existing.stock) {
              uniqueYarns.set(nameKey, m);
            }
          } else {
            uniqueYarns.set(nameKey, m);
          }
        } else {
          finalMaterials.push(m);
        }
      });
      
      return [...finalMaterials, ...Array.from(uniqueYarns.values())];
    }
    return [];
  });`;

const newMaterialsState = `  const [materials, setMaterials] = useState<Material[]>(() => {
    const saved = localStorage.getItem('hc_materials');
    if (saved) {
      const parsed = normalizeMaterials(JSON.parse(saved));
      return parsed.filter(m => !isDemoMaterial(m));
    }
    return [];
  });`;

code = code.replace(oldMaterialsState, newMaterialsState);

fs.writeFileSync('src/store.tsx', code);
