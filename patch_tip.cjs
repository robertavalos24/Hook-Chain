const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const targetStr = `      {/* Tip Banner */}
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 mb-8 flex items-start gap-3">
        <Sparkles className="text-purple-600 mt-0.5 flex-shrink-0" size={20} />
        <div className="text-sm text-purple-900">
          <strong className="font-semibold block mb-0.5">Dynamic Bag &amp; Colorway Photo Renderer:</strong>
          Attach a primary cover photo for each bag model, plus dedicated photos for each yarn shade (e.g. <em>Beige</em>, <em>Green Blue</em>, <em>Light Blue</em>, <em>Red</em>). In the customer ordering page, when a customer picks a bag and clicks a color, the photo dynamically swaps to show that exact bag in that color!
        </div>
      </div>`;

if(code.includes(targetStr)) {
  code = code.replace(targetStr, "");
  fs.writeFileSync('src/components/Recipes.tsx', code);
  console.log("Patched tip banner.");
} else {
  console.log("Could not find target string.");
}
