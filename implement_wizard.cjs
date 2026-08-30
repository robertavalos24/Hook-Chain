const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// 1. Inject activeStep state
code = code.replace(
  "  const [portalMode, setPortalMode] = useState<'commission' | 'ready_made' | 'lookbook' | 'track'>('commission');",
  "  const [portalMode, setPortalMode] = useState<'commission' | 'ready_made' | 'lookbook' | 'track'>('commission');\n  const [activeStep, setActiveStep] = useState<number>(1);"
);

// 2. Inject Wizard Tabs and wrap Step 1
code = code.replace(
  /\{\/\* Right Column: Steps Builder \*\/\}\s*<div className="w-full lg:w-\[58%\] flex-1 space-y-10">/,
  `{/* Right Column: Steps Builder */}
        <div className="w-full lg:w-[58%] flex-1">
          {/* WIZARD TABS */}
          <div className="flex items-center gap-1 mb-8 p-1.5 bg-white border border-stone-200/80 rounded-xl overflow-x-auto no-scrollbar shrink-0 shadow-sm sticky top-[72px] z-30">
            {[
              { step: 1, label: 'Style' },
              { step: 2, label: 'Variations' },
              { step: 3, label: 'Color' },
              { step: 4, label: 'Details' }
            ].map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(s.step)}
                className={\`flex-1 min-w-[85px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap cursor-pointer \${
                  activeStep === s.step
                    ? 'bg-stone-900 text-white shadow-sm ring-1 ring-stone-900/5'
                    : 'text-stone-500 hover:text-stone-700 hover:bg-stone-50'
                }\`}
              >
                <span className={\`flex items-center justify-center w-5 h-5 rounded-full text-[10px] shrink-0 \${activeStep === s.step ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-600'}\`}>{s.step}</span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>

          <div className={activeStep === 1 ? 'block animate-in fade-in duration-300' : 'hidden'}>`
);

// 3. Wrap Step 2
code = code.replace(
  /\{\/\* STEP 2: CUSTOMIZATION & ADD-ONS \*\/\}/,
  `             <div className="mt-8 flex justify-end border-t border-stone-200 pt-6">
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(2); }} className="bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98]">Continue to Variations &rarr;</button>
              </div>
          </div>
          
          <div className={activeStep === 2 ? 'block animate-in fade-in duration-300' : 'hidden'}>
          {/* STEP 2: CUSTOMIZATION & ADD-ONS */}`
);

// 4. Wrap Step 3
code = code.replace(
  /\{\/\* STEP 3: COLOR \*\/\}/,
  `             {(!isClutchFamily && (!selectedFamily || selectedFamily.recipes.length <= 1)) && (
                <div className="text-center py-16 bg-white rounded-xl border border-stone-200 shadow-sm">
                   <div className="w-14 h-14 bg-stone-50 border border-stone-100 rounded-full flex items-center justify-center mx-auto mb-4 text-stone-400">
                     <CheckCircle2 size={24} className="text-stone-300" />
                   </div>
                   <h4 className="text-stone-900 font-bold mb-1 text-lg">Standard Model</h4>
                   <p className="text-stone-500 font-medium text-sm">This bag model does not require additional structural variations.</p>
                </div>
             )}
             <div className="mt-8 flex justify-between items-center border-t border-stone-200 pt-6">
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(1); }} className="px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors">&larr; Back</button>
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(3); }} className="bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98]">Continue to Color &rarr;</button>
              </div>
          </div>

          <div className={activeStep === 3 ? 'block animate-in fade-in duration-300' : 'hidden'}>
          {/* STEP 3: COLOR */}`
);

// 5. Wrap Step 4
code = code.replace(
  /\{\/\* STEP 4: DETAILS \*\/\}/,
  `             <div className="mt-8 flex justify-between items-center border-t border-stone-200 pt-6">
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(2); }} className="px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors">&larr; Back</button>
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(4); }} className="bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98]">Continue to Details &rarr;</button>
              </div>
          </div>

          <div className={activeStep === 4 ? 'block animate-in fade-in duration-300' : 'hidden'}>
          {/* STEP 4: DETAILS */}`
);

// 6. Close Step 4
code = code.replace(
  /<\/button>\n\s*<p className="text-center text-xs text-stone-400 mt-4 font-medium">\n\s*\{paymentLink[^\n]+\n\s*<\/p>\n\s*<\/div>\n\s*<\/div>\n\s*<\/section>/,
  `$&
              <div className="mt-8 flex justify-start border-t border-stone-200 pt-6">
                <button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setActiveStep(3); }} className="px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors">&larr; Back to Color</button>
              </div>
            </div>`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Wizard structure implemented.");
