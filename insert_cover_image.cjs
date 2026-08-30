const fs = require('fs');
let content = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const target = `                {/* Row 1: Name and Price */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">`;

const inserted = `                {/* Primary Cover Image */}
                <div className="mb-6 flex gap-4 items-center">
                  <div className="w-20 h-20 bg-stone-100 rounded-xl border border-stone-200 overflow-hidden flex-shrink-0 relative group">
                    {imageUrl ? (
                      <img src={imageUrl} alt="Cover" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-stone-400">
                        <Camera size={24} />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-stone-700 mb-1">Primary Cover Photo</label>
                    <div className="flex gap-2">
                      <input 
                        type="url" 
                        value={imageUrl}
                        onChange={e => setImageUrl(e.target.value)}
                        placeholder="https://imgur.com/..."
                        className="flex-1 border-stone-300 rounded-md shadow-sm focus:border-stone-500 focus:ring-stone-500 px-3 py-2 border text-sm"
                        disabled={isLocked}
                      />
                      <label className="inline-flex items-center justify-center px-4 py-2 bg-stone-100 border border-stone-200 rounded-md shadow-sm text-sm font-medium text-stone-700 hover:bg-stone-200 cursor-pointer disabled:opacity-50">
                        <Upload size={16} className="mr-2" /> Upload
                        <input type="file" className="hidden" accept="image/*" onChange={handleCoverUpload} disabled={isLocked} />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Row 1: Name and Price */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">`;

if (content.includes(target)) {
    content = content.replace(target, inserted);
    fs.writeFileSync('src/components/Recipes.tsx', content);
    console.log("Cover image input inserted.");
} else {
    console.log("Could not find target");
}
