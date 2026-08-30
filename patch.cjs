const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const targetStr = `              return (
                <div className="mb-6 p-4 rounded-xl border transition-all duration-200 bg-stone-50/90 border-stone-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-200/70">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-stone-700 uppercase tracking-wider">
                          Gross Margin &amp; 70% Target Control
                        </span>
                        {is70Met ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                            <Check size={12} className="stroke-[3]" />
                            <span>70%+ Target Margin Achieved ({currentMargin.toFixed(1)}%)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300 animate-pulse">
                            <AlertTriangle size={12} />
                            <span>Below 70% Target ({currentMargin.toFixed(1)}%)</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 mt-1">
                        Est. COGS: <strong>\${currentCogs.toFixed(2)}</strong> &bull; Est. Profit: <strong className={currentProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}>\${currentProfit.toFixed(2)}</strong>
                      </p>
                    </div>

                    {!is70Met && min70Price > 0 && (
                      <button
                        type="button"
                        onClick={() => setRetailPrice(min70Price.toFixed(2))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer shadow-xs"
                        title="Auto-adjust price to meet 70% margin"
                      >
                        <Sparkles size={13} />
                        <span>Auto-Set 70% Margin (\${min70Price.toFixed(2)})</span>
                      </button>
                    )}
                  </div>`;

const replacement = `              return (
                <div className="mb-6 rounded-xl border transition-all duration-200 bg-stone-50/90 border-stone-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedPricing(!showAdvancedPricing)}
                    className="w-full flex items-center justify-between p-4 bg-white hover:bg-stone-50 transition-colors text-left"
                  >
                    <div>
                      <div className="text-sm font-bold text-stone-700 flex items-center gap-2">
                        <SlidersHorizontal size={16} /> Advanced Pricing &amp; Margin Rules
                        {is70Met ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300">
                            <Check size={10} className="stroke-[3]" /> 70%+ Margin
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300">
                            <AlertTriangle size={10} /> Below 70% Margin
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 mt-1">Est. Base COGS: \${currentCogs.toFixed(2)} &bull; Profit: \${currentProfit.toFixed(2)} ({currentMargin.toFixed(1)}%)</p>
                    </div>
                    {showAdvancedPricing ? <ChevronUp size={16} className="text-stone-400" /> : <ChevronDown size={16} className="text-stone-400" />}
                  </button>

                  {showAdvancedPricing && (
                    <div className="p-4 border-t border-stone-200">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-200/70">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-stone-700 uppercase tracking-wider">
                              70% Target Margin Control
                            </span>
                          </div>
                        </div>

                        {!is70Met && min70Price > 0 && (
                          <button
                            type="button"
                            onClick={() => setRetailPrice(min70Price.toFixed(2))}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer shadow-xs"
                            title="Auto-adjust price to meet 70% margin"
                          >
                            <Sparkles size={13} />
                            <span>Auto-Set 70% Margin (\${min70Price.toFixed(2)})</span>
                          </button>
                        )}
                      </div>`;

if(code.includes(targetStr)) {
  code = code.replace(targetStr, replacement);
  
  // also need to close the div for showAdvancedPricing
  const closeTargetStr = `                    )}
                  </div>
                </div>
              );
            })()}`;
            
  const closeReplacement = `                    )}
                  </div>
                  </div>
                  )}
                </div>
              );
            })()}`;
            
  code = code.replace(closeTargetStr, closeReplacement);
  
  fs.writeFileSync('src/components/Recipes.tsx', code);
  console.log("Patched advanced pricing.");
} else {
  console.log("Could not find target string.");
}
