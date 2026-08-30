const fs = require('fs');
let code = fs.readFileSync('src/components/Settings.tsx', 'utf8');

const hookTarget = /emailTemplateCrocheting,\n\s+setEmailTemplateCrocheting,\n\s+forceSync/;
const hookReplace = `emailTemplateCrocheting,
    setEmailTemplateCrocheting,
    emailTemplateCompleted,
    setEmailTemplateCompleted,
    forceSync`;
code = code.replace(hookTarget, hookReplace);

const stateTarget = /const \[tempTemplateCrocheting, setTempTemplateCrocheting\] = useState\(emailTemplateCrocheting\);/;
const stateReplace = `const [tempTemplateCrocheting, setTempTemplateCrocheting] = useState(emailTemplateCrocheting);
  const [tempTemplateCompleted, setTempTemplateCompleted] = useState(emailTemplateCompleted);`;
code = code.replace(stateTarget, stateReplace);

const uiTarget = /<textarea \n\s+value=\{tempTemplateCrocheting\}\n\s+onChange=\{\(e\) => setTempTemplateCrocheting\(e\.target\.value\)\}\n\s+className="w-full bg-stone-900 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-stone-500 text-sm font-mono h-40 resize-y"\n\s+\/>\n\s+<\/div>/;
const uiReplace = `<textarea 
                  value={tempTemplateCrocheting}
                  onChange={(e) => setTempTemplateCrocheting(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-stone-500 text-sm font-mono h-40 resize-y"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-1">"Order Completed" Email (Sent when status changes to Completed)</label>
                <textarea 
                  value={tempTemplateCompleted}
                  onChange={(e) => setTempTemplateCompleted(e.target.value)}
                  className="w-full bg-stone-900 border border-stone-700 rounded-lg px-4 py-3 text-stone-300 placeholder-stone-600 focus:outline-none focus:border-stone-500 text-sm font-mono h-40 resize-y"
                />
              </div>`;
code = code.replace(uiTarget, uiReplace);

const saveBtnTarget = /setEmailTemplatePlaced\(tempTemplatePlaced\);\n\s+setEmailTemplateCrocheting\(tempTemplateCrocheting\);/;
const saveBtnReplace = `setEmailTemplatePlaced(tempTemplatePlaced);
                    setEmailTemplateCrocheting(tempTemplateCrocheting);
                    setEmailTemplateCompleted(tempTemplateCompleted);`;
code = code.replace(saveBtnTarget, saveBtnReplace);

fs.writeFileSync('src/components/Settings.tsx', code);
