const fs = require('fs');
let txt = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const errorBlock = `                      </div>
                            <div className="text-[10px] text-stone-500 mt-1">Apple Pay, Google Pay, Cards</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedGateway("stripe")}
                            className={\`p-3 rounded-xl border text-left cursor-pointer transition-all \${
                              selectedGateway === "stripe"
                                ? "border-[#ffb3c7] bg-[#fff0f3] ring-1 ring-[#ffb3c7]"
                                : "border-stone-200 bg-white"
                            }\`}
                          >
                            <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                              <span>Stripe / Klarna</span>
                            </div>
                            <div className="text-[10px] text-stone-500 mt-1">Pay-in-4 Installments & Cards</div>
                          </button>
                        </div>
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms</label>`;

const fixBlock = `                      </div>
                    </div>
                    {/* Payment Gateway Toggle Removed - Strict Square POS */}
                    <div className="pt-2 border-t border-stone-200">
                        <label className="block text-xs font-bold text-stone-700 uppercase mb-2">Payment Terms</label>`;

txt = txt.replace(errorBlock, fixBlock);

// Replace selectedGateway state and usages
txt = txt.replace(/const \[selectedGateway, setSelectedGateway\] = useState<"stripe" \| "square">.*?;/, '');
// find body: JSON.stringify({ ... gateway: selectedGateway })
txt = txt.replace(/gateway: selectedGateway/g, 'gateway: "square"');

fs.writeFileSync('src/CommissionBuilderModal.tsx', txt);
