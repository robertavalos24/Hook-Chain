import fs from 'fs';
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

const s = `                      {isYarn ? (
                        effPremium > 0 ? (
                          <span className="font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-300 text-xs inline-flex items-center gap-1 shadow-2xs">
                            <Sparkles size={11} className="text-amber-600" />
                            <span>✨ +$\\{effPremium.toFixed(2)\\} Premium</span>
                          </span>
                        ) : (
                          <span className="text-purple-800 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200 text-xs inline-flex items-center gap-1 font-medium">
                            <span>🧶 Basic ($0)</span>
                          </span>
                        )
                      ) : (
                        <span className="text-stone-400 text-xs">—</span>
                      )}`;

const r = `                      {isYarn ? (
                        effPremium > 0 ? (
                          <span className="font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-300 text-xs inline-flex items-center gap-1 shadow-2xs">
                            <Sparkles size={11} className="text-amber-600" />
                            <span>✨ +$\\{effPremium.toFixed(2)\\} Premium</span>
                          </span>
                        ) : (
                          <span className="text-purple-800 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200 text-xs inline-flex items-center gap-1 font-medium">
                            <span>🧶 Basic ($0)</span>
                          </span>
                        )
                      ) : (
                        (effPremium > 0 || material.retailSurcharge) ? (
                          <span className="font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-300 text-xs inline-flex items-center gap-1 shadow-2xs">
                            <Sparkles size={11} className="text-amber-600" />
                            <span>✨ +$\\{((effPremium || 0) + (material.retailSurcharge || 0)).toFixed(2)\\} Surcharge</span>
                          </span>
                        ) : (
                          <span className="text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200 text-xs inline-flex items-center gap-1 font-medium">
                            <span>⚪ Basic ($0)</span>
                          </span>
                        )
                      )}`;
code = code.replace(s, r);

fs.writeFileSync('src/components/Materials.tsx', code);
