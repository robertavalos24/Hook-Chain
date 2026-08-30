const fs = require('fs');
let content = fs.readFileSync('src/components/Settings.tsx', 'utf8');

const target = `      localStorage.removeItem('hc_custom_real_bag_photos');
      recipes.forEach(r => {
        updateRecipe(r.id, {
          imageUrl: undefined,
          colorwayImages: undefined,
          galleryImages: []
        });
      });`;

const injected = `      localStorage.removeItem('hc_custom_real_bag_photos');
      recipes.forEach(r => {
        updateRecipe(r.id, {
          imageUrl: undefined,
          colorwayImages: undefined,
          galleryImages: []
        });
      });`;
// Actually I don't need to patch this if it's already done.
