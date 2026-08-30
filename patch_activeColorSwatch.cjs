const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const oldStr = `  const activeColorSwatch = useMemo(() => {
    if (colorMode === 'preset' && selectedYarnId) {
      const yarn = availableYarns.find(y => y.id === selectedYarnId);
      if (yarn) {
        return getYarnColorSwatch(yarn.name);
      }
    }
    return { bg: '', border: '' };
  }, [colorMode, selectedYarnId, availableYarns]);`;

const newStr = `  const activeColorSwatch = useMemo(() => {
    if (colorMode === 'preset' && selectedYarnId) {
      const yarn = availableYarns.find(y => y.id === selectedYarnId);
      if (yarn) {
        if (yarn.imageUrl) {
          return { bg: \`url("\${cleanImageUrl(yarn.imageUrl)}")\`, border: '#d6d3d1', isPattern: true };
        }
        return getYarnColorSwatch(yarn.name);
      }
    }
    return { bg: '', border: '' };
  }, [colorMode, selectedYarnId, availableYarns]);`;

if (code.includes(oldStr)) {
  code = code.replace(oldStr, newStr);
  fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
  console.log("Patched activeColorSwatch.");
} else {
  console.log("Could not find target string.");
}
