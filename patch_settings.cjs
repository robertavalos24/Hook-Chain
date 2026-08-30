const fs = require('fs');
let code = fs.readFileSync('src/components/Settings.tsx', 'utf8');

const hookTarget = /setPaymentLink,\n\s+forceSync/;
const hookReplace = `setPaymentLink,
    emailTemplatePlaced,
    setEmailTemplatePlaced,
    emailTemplateCrocheting,
    setEmailTemplateCrocheting,
    forceSync`;

code = code.replace(hookTarget, hookReplace);

const stateTarget = /const \[tempPaymentLink, setTempPaymentLink\] = useState\(paymentLink\);/;
const stateReplace = `const [tempPaymentLink, setTempPaymentLink] = useState(paymentLink);
  const [tempTemplatePlaced, setTempTemplatePlaced] = useState(emailTemplatePlaced);
  const [tempTemplateCrocheting, setTempTemplateCrocheting] = useState(emailTemplateCrocheting);
  const [templateSaveMessage, setTemplateSaveMessage] = useState('');`;

code = code.replace(stateTarget, stateReplace);

const uiTarget = /\{paymentSaveMessage && \(\n\s+<p className="text-purple-400 text-sm mt-2 animate-pulse">\{paymentSaveMessage\}<\/p>\n\s+\)\}\n\s+<\/div>/;
const uiReplace = `{paymentSaveMessage && (
              <p className="text-purple-400 text-sm mt-2 animate-pulse">{paymentSaveMessage}</p>
            )}
          </div>

          <div className="bg-stone-800/50 p-6 rounded-xl border border-stone-800">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-900/50 flex items-center justify-center text-amber-400">
                <span className="font-bold text-xl">✉️</span>
              </div>
              <div>
                <h3 className="text-lg font-medium text-white">Automated Email Templates</h3>
                <p className="text-stone-400 text-sm">Customize the messages sent to your customers automatically. Available variables: <code className="bg-stone-900 px-1 rounded text-stone-300">{{customerName}}</code>, <code className="bg-stone-900 px-1 rounded text-stone-300">{{recipeName}}</code>, <code className="bg-stone-900 px-1 rounded text-stone-300">{{yarnColor}}</code>, <code className="bg-stone-900 px-1 rounded text-stone-300">{{orderId}}</code>.</p>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-1">"Order Received" Email (Sent immediately when order is placed)</label>
                <textarea 
                  value={tempTemplatePlaced}
                  onChange={(e) => setTempTemplatePlaced(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-stone-500 text-sm font-mono h-40 resize-y"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-1">"Started Crocheting" Email (Sent when status changes to Crocheting)</label>
                <textarea 
                  value={tempTemplateCrocheting}
                  onChange={(e) => setTempTemplateCrocheting(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-stone-500 text-sm font-mono h-40 resize-y"
                />
              </div>
              <div className="flex justify-end items-center gap-3">
                {templateSaveMessage && (
                  <p className="text-emerald-400 text-sm font-medium animate-pulse">{templateSaveMessage}</p>
                )}
                <button
                  onClick={() => {
                    setEmailTemplatePlaced(tempTemplatePlaced);
                    setEmailTemplateCrocheting(tempTemplateCrocheting);
                    setTemplateSaveMessage('Email templates saved successfully!');
                    setTimeout(() => setTemplateSaveMessage(''), 3000);
                  }}
                  className="bg-stone-100 text-stone-900 px-6 py-2 rounded-lg font-medium hover:bg-white transition-colors cursor-pointer"
                >
                  Save Templates
                </button>
              </div>
            </div>
          </div>`;

code = code.replace(uiTarget, uiReplace);

fs.writeFileSync('src/components/Settings.tsx', code);
