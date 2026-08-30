import fs from 'fs';
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

// Remove Real Bag Photos (Beige) button
const btnSearch = `          <button 
            onClick={() => setShowPhotoManager(true)}
            className="inline-flex items-center justify-center gap-2 bg-amber-50 text-amber-900 border border-amber-300/80 px-4 py-2.5 rounded-lg font-medium hover:bg-amber-100 transition-colors shadow-2xs cursor-pointer text-sm"
            title="Manage all 6 authentic Beige bag photos"
          >
            <Camera size={17} className="text-amber-700" />
            <span>Real Bag Photos (Beige)</span>
          </button>`;
code = code.replace(btnSearch, '');

// Remove BagPhotoManager component usage
const modalSearch = `      {/* Real Bag Photos Library Modal */}
      <BagPhotoManager 
        isOpen={showPhotoManager} 
        onClose={() => setShowPhotoManager(false)} 
      />`;
code = code.replace(modalSearch, '');

fs.writeFileSync('src/components/Recipes.tsx', code);
