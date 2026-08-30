import fs from 'fs';
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// 1. Add link state
const searchState = `  const [premiumSurcharge, setPremiumSurcharge] = useState('');`;
const replaceState = searchState + `\n  const [link, setLink] = useState('');`;
code = code.replace(searchState, replaceState);

// 2. update openAddModal
const searchOpenAdd = `    setPremiumSurcharge('');
    setEditingId(null);`;
const replaceOpenAdd = `    setPremiumSurcharge('');
    setLink('');
    setEditingId(null);`;
code = code.replace(searchOpenAdd, replaceOpenAdd);

// 3. update handleEdit
const searchHandleEdit = `    setPremiumSurcharge(material.premiumSurcharge !== undefined ? material.premiumSurcharge.toString() : '');
    setEditingId(material.id);`;
const replaceHandleEdit = `    setPremiumSurcharge(material.premiumSurcharge !== undefined ? material.premiumSurcharge.toString() : '');
    setLink(material.link || '');
    setEditingId(material.id);`;
code = code.replace(searchHandleEdit, replaceHandleEdit);

// 4. update closeModal
const searchCloseModal = `    setPremiumSurcharge('');
    setIsModalOpen(false);`;
const replaceCloseModal = `    setPremiumSurcharge('');
    setLink('');
    setIsModalOpen(false);`;
code = code.replace(searchCloseModal, replaceCloseModal);

// 5. update handleFullFormSubmit
const searchUpdateData = `        yarnType: finalCategory === 'Yarn' ? yarnType : undefined,
        premiumSurcharge: finalCategory === 'Yarn' && premiumSurcharge !== '' ? parseFloat(premiumSurcharge) || 0 : undefined
      });`;
const replaceUpdateData = `        yarnType: finalCategory === 'Yarn' ? yarnType : undefined,
        premiumSurcharge: finalCategory === 'Yarn' && premiumSurcharge !== '' ? parseFloat(premiumSurcharge) || 0 : undefined,
        link: link.trim() || undefined
      });`;
code = code.replaceAll(searchUpdateData, replaceUpdateData);

// 6. add input field
const searchInputField = `                {/* Material Name */}
                <div className="sm:col-span-2">`;
const replaceInputField = `                {/* Amazon / Product Link */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Amazon / Product Link (Optional)
                  </label>
                  <input 
                    type="url" 
                    value={link} 
                    onChange={e => setLink(e.target.value)} 
                    className="w-full border-stone-300 rounded-xl shadow-xs focus:border-stone-500 focus:ring-stone-500 px-3 py-1.5 border text-xs" 
                    placeholder="https://www.amazon.com/..." 
                  />
                </div>

                {/* Material Name */}
                <div className="sm:col-span-2">`;
code = code.replace(searchInputField, replaceInputField);

fs.writeFileSync('src/components/Materials.tsx', code);
