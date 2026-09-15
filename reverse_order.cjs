const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const theChelseaStr = `<button
                        type="button"
                        onClick={() => handleSelectBase("chelsea")}
                        className={\`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between \${
                          selectedBase === "chelsea"
                            ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                            : "border-stone-200 hover:border-stone-300 bg-white"
                        }\`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-stone-900 text-sm">The Chelsea</span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">From $135</span>
                          </div>
                          <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                            Signature curved oval tote with reinforced seamless base, architectural knit loop handle, and corner tassel accent.
                          </p>
                        </div>
                        <div className="mt-3 text-[11px] font-bold text-amber-700">
                          {selectedBase === "chelsea" ? "✓ Selected Silhouette" : "Select The Chelsea →"}
                        </div>
                      </button>`;

const theSamClutchStr = `<div
                        className={\`p-4 rounded-xl border text-left transition-all flex flex-col justify-between \${
                          selectedBase === "clutch"
                            ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20"
                            : "border-stone-200 bg-white"
                        }\`}
                      >
                        <div 
                          className="cursor-pointer hover:opacity-80"
                          onClick={() => handleSelectBase("clutch")}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-stone-900 text-sm">The Sam Clutch</span>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">From $95</span>
                          </div>
                          <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                            Clean geometric handheld clutch featuring an ergonomic oval cutout handle and magnetic closure plate.
                          </p>
                        </div>
                        {selectedBase === "clutch" ? (
                          <div className="mt-3 pt-3 border-t border-amber-200/60 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                            <div className="text-[11px] font-bold text-stone-800">Select Stitch Tension:</div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClutchStitchOption("tight");
                                }}
                                className={\`p-2 rounded-lg text-xs font-bold text-left border cursor-pointer transition-all \${
                                  clutchStitchOption === "tight"
                                    ? "bg-amber-500 text-stone-950 border-amber-600 ring-2 ring-amber-400/40 shadow-xs"
                                    : "bg-white text-stone-700 border-stone-300 hover:border-amber-400"
                                }\`}
                              >
                                <div>Tight Stitch</div>
                                <div className="text-[10px] font-medium opacity-80">Rigid Body • Standard</div>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setClutchStitchOption("loose");
                                }}
                                className={\`p-2 rounded-lg text-xs font-bold text-left border cursor-pointer transition-all \${
                                  clutchStitchOption === "loose"
                                    ? "bg-amber-500 text-stone-950 border-amber-600 ring-2 ring-amber-400/40 shadow-xs"
                                    : "bg-white text-stone-700 border-stone-300 hover:border-amber-400"
                                }\`}
                              >
                                <div>Loose Stitch</div>
                                <div className="text-[10px] font-medium opacity-80">Flexible • Standard</div>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 text-[11px] font-bold text-amber-700">
                            Select Sam Clutch →
                          </div>
                        )}
                      </div>`;

const searchStr = theChelseaStr + "\n                      " + theSamClutchStr;
const repStr = theSamClutchStr + "\n                      " + theChelseaStr;

if (code.includes(searchStr)) {
  code = code.replace(searchStr, repStr);
  fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
  console.log("Order reversed in CommissionBuilderModal.");
} else {
  console.log("Could not find the exact string combination.");
}
