import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

const oldButton = `<button
              onClick={() => { if(confirm('Are you sure? Make sure you have deleted the corrupted rows in Google Sheets first!')) pushAllToCloud() }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 cursor-pointer shadow-xs"
              title="Push all local data back to Google Sheets"
            >
              <Download size={16} className="rotate-180" />
              <span>Push to Sheets</span>
            </button>`;

const newButton = `<button
              onClick={async () => {
                const res = await pushAllToCloud();
                if (res && res.message) {
                  // Fallback to a custom banner or simply use a safe DOM injection if alert fails
                  try {
                    alert(res.message);
                  } catch(e) {
                    console.log(res.message);
                  }
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-all duration-200 cursor-pointer shadow-xs"
              title="Push all local data back to Google Sheets (Safe Sync)"
            >
              <Download size={16} className="rotate-180" />
              <span>Push to Sheets</span>
            </button>`;

code = code.replace(oldButton, newButton);
fs.writeFileSync('src/components/Dashboard.tsx', code);
