const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target = `<div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md">3</div>
                <div>
                  <h3 className="text-xl font-serif font-bold text-stone-900">Select Color & Yarn Tier</h3>
                  <p className="text-xs text-stone-500 font-medium">Choose from our curated basic colorways or upgrade to a luxury premium yarn</p>
                </div>
              </div>
            </div>

            <div className="mb-6 rounded-2xl overflow-hidden border border-stone-200 shadow-sm relative group cursor-pointer" onClick={() => window.open('https://i.imgur.com/wR0XKyo.jpg', '_blank')}>
              <img src="https://i.imgur.com/wR0XKyo.jpg" alt="Color Options" className="w-full h-auto object-cover max-h-[250px] transition-transform duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-900/60 via-stone-900/10 to-transparent flex items-end p-4">
                 <p className="text-white font-medium text-sm flex items-center gap-2 drop-shadow-md"><ExternalLink size={14}/> Click to view full yarn colors</p>
              </div>
            </div>`;

const injected = `<div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md">3</div>
                <div>
                  <h3 className="text-xl font-serif font-bold text-stone-900">Select Color & Yarn Tier</h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs text-stone-500 font-medium">Choose from our curated basic colorways or upgrade to a luxury premium yarn</p>
                    <button 
                      onClick={() => window.open('https://i.imgur.com/wR0XKyo.jpg', '_blank')}
                      className="text-[10px] bg-stone-100 hover:bg-stone-200 text-stone-600 px-2 py-1 rounded flex items-center gap-1 font-bold transition-colors"
                    >
                      <ExternalLink size={10} /> View All Yarn Colors
                    </button>
                  </div>
                </div>
              </div>
            </div>`;

content = content.replace(target, injected);
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
console.log('patched banner');
