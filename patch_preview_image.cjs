const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const startTag = '  // Dynamic Image preview based on saved variation photos and user selection\n  const previewImage = useMemo(() => {\n';
if (code.includes(startTag)) {
    const newStart = startTag + `    // 1. If a handle variation with an image is selected, swap to it immediately.
    if (selectedStrap) {
      const selectedVariation = customerHandleStyles.find(s => s.id === selectedStrap);
      if (selectedVariation && selectedVariation.imageUrl) {
        return selectedVariation.imageUrl;
      }
    }

`;
    code = code.replace(startTag, newStart);
    
    // add dependencies to useMemo
    code = code.replace(
      '  }, [selectedBase, chelseaVariation, clutchStitchOption, clutchHandleStyle, clutchFringe, clutchSequins, recipes, currentStep]);',
      '  }, [selectedBase, chelseaVariation, clutchStitchOption, clutchHandleStyle, clutchFringe, clutchSequins, recipes, currentStep, selectedStrap, customerHandleStyles]);'
    );
    
    // add imageUrl type
    code = code.replace(
      'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean}[]>([]);',
      'const [customerHandleStyles, setCustomerHandleStyles] = useState<{id:string, name:string, surcharge:number, isActive:boolean, imageUrl?:string}[]>([]);'
    );
    
    fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
    console.log("Successfully patched CommissionBuilderModal");
} else {
    console.log("Could not find startTag");
}
