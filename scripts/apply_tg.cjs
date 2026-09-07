const fs = require("fs");
let js = fs.readFileSync("assets/index-DvHwwmCa.js", "utf8");

let target = `h=[{range:"Materials!A1",values:a},{range:"Recipes!A1",values:i},{range:"Orders!A1",values:c},{range:"MailingList!A1",values:u},{range:"SocialFeed!A1",values:p}],b=["Materials","Recipes","Orders","MailingList","SocialFeed"]`;
let replacement = `mk=[hm.Markets,...(s.markets||[]).map(M=>[M.id,M.name||"",M.startDate||"",M.endDate||"",M.location||"",M.status||"",M.boothFee||0,M.expectedAttendance||0,M.notes||"",JSON.stringify(M.salesTargets||[]),JSON.stringify(M.bagTargets||[]),JSON.stringify(M.customProductTargets||[])])],ex=[hm.Expenses,...(s.expenses||[]).map(E=>[E.id,E.amount||0,E.date||"",E.description||"",E.category||""])],h=[{range:"Materials!A1",values:a},{range:"Recipes!A1",values:i},{range:"Orders!A1",values:c},{range:"MailingList!A1",values:u},{range:"SocialFeed!A1",values:p},{range:"Markets!A1",values:mk},{range:"Expenses!A1",values:ex}],b=["Materials","Recipes","Orders","MailingList","SocialFeed","Markets","Expenses"]`;

if (js.includes(target)) {
  js = js.replace(target, replacement);
  console.log("Successfully replaced target.");
  fs.writeFileSync("assets/index-DvHwwmCa.js", js);
} else {
  console.log("Target not found.");
}
