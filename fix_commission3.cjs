const fs = require('fs');
let txt = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

// Find the start of the form
const formStart = txt.indexOf('<form onSubmit={handleCreateOrder}');
const formEnd = txt.indexOf('</form>', formStart) + 7;

const formReplacement = `<form onSubmit={handleCreateOrder} className="h-full flex flex-col justify-between">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Your Full Name *</label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={e => setCustomerName(e.target.value)}
                          placeholder="e.g. Maya Lin"
                          className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Email Address *</label>
                          <input
                            type="email"
                            required
                            value={customerEmail}
                            onChange={e => setCustomerEmail(e.target.value)}
                            placeholder="maya@example.com"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Phone (for order SMS updates)</label>
                          <input
                            type="tel"
                            value={customerPhone}
                            onChange={e => setCustomerPhone(e.target.value)}
                            placeholder="(555) 000-0000"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-1">Custom Notes / Special Sizing Instructions</label>
                        <textarea
                          rows={2}
                          value={customNotes}
                          onChange={e => setCustomNotes(e.target.value)}
                          placeholder="Any specific stitch tension or strap drop length requests..."
                          className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                      
                      <div className="pt-2 border-t border-stone-200">
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms (Square Processing)</label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setPayFull(false)}
                            className={\`p-3 rounded-xl border text-left cursor-pointer transition-all \${
                              !payFull
                                ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
                                : "border-stone-200 bg-white"
                            }\`}
                          >
                            <div className="text-xs font-extrabold text-stone-900">50% Deposit Now</div>
                            <div className="text-lg font-black text-stone-900 mt-0.5">\${pricing.depositAmount}</div>
                            <div className="text-[10px] text-stone-500 mt-1">Balance due at delivery</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPayFull(true)}
                            className={\`p-3 rounded-xl border text-left cursor-pointer transition-all \${
                              payFull
                                ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500"
                                : "border-stone-200 bg-white"
                            }\`}
                          >
                            <div className="text-xs font-extrabold text-stone-900">Pay in Full (100%)</div>
                            <div className="text-lg font-black text-stone-900 mt-0.5">\${pricing.totalPrice}</div>
                            <div className="text-[10px] text-stone-500 mt-1">No balance due at final delivery</div>
                          </button>
                        </div>
                      </div>
                      
                      {submitError && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-bold border border-red-200 shadow-sm animate-in fade-in">❌ {submitError}</div>}
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2 mt-4"
                      >
                        {isSubmitting ? (
                          <span>Connecting to Square POS...</span>
                        ) : (
                          <span>
                            Book Custom Commission • \${payFull ? pricing.totalPrice : pricing.depositAmount}
                          </span>
                        )}
                      </button>
                    </div>
                  </form>`;

txt = txt.substring(0, formStart) + formReplacement + txt.substring(formEnd);

fs.writeFileSync('src/CommissionBuilderModal.tsx', txt);
