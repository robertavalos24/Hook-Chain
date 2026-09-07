const fs = require("fs");
let code = fs.readFileSync("scripts/patch_and_inject.cjs", "utf8");

// We need to modify the payload of the email objects in patch_and_inject.cjs to include orderId and emailType
code = code.replace(/await tt\(\{to:De,subject:Ns,body:Mn,html:Kr\}/g, 'await tt({to:De,subject:Ns,body:Mn,html:Kr,orderId:Oe.id,emailType:"customer_delay"})');
code = code.replace(/await tt\(\{to:De,subject:Ut\.subject,body:Ut\.text,html:Ut\.html\}/g, 'await tt({to:De,subject:Ut.subject,body:Ut.text,html:Ut.html,orderId:Oe.id,emailType:ys.name?"owner_notification":"customer_confirmation"})');
// Wait, the regex might be tricky, let's just do standard string replacements.
