const fs = require('fs');

const bundlePath = 'assets/index-DvHwwmCa.js';
let code = fs.readFileSync(bundlePath, 'utf8');

const MASTER_ID = "1l1YknknvgjwcCwY8BH5-4bqnhrWhEcjqyy3JVc1xNMI";
const MASTER_URL = `https://docs.google.com/spreadsheets/d/${MASTER_ID}/edit`;

console.log("Starting master spreadsheet lock patch...");

// 1. Defend m4 from ever creating new spreadsheets in Drive
const m4Target = 'async function m4(n){var c;const e=`Hook & Chain - Store & Studio Database (${new Date().toLocaleDateString("en-US",{month:"short",year:"numeric"})})`,';
if (!code.includes(m4Target)) {
  console.error("m4Target not found!");
  process.exit(1);
}
const m4Replacement = `async function m4(n){return{id:"${MASTER_ID}",url:"${MASTER_URL}"};var c;const e=\`Hook & Chain - Store & Studio Database (${MASTER_ID})\`,`;
code = code.replace(m4Target, m4Replacement);
console.log("1. Protected m4 function from creating duplicate spreadsheets");

// 2. Default Z and ge to MASTER_ID
const zStateTarget = '[Z,ne]=C.useState(()=>localStorage.getItem("hc_google_spreadsheet_id")||""),[ge,Be]=C.useState(()=>localStorage.getItem("hc_google_spreadsheet_url")||(localStorage.getItem("hc_google_spreadsheet_id")?`https://docs.google.com/spreadsheets/d/${localStorage.getItem("hc_google_spreadsheet_id")}/edit`:""))';
if (!code.includes(zStateTarget)) {
  console.error("zStateTarget not found!");
  process.exit(1);
}
const zStateReplacement = `[Z,ne]=C.useState(()=>localStorage.getItem("hc_google_spreadsheet_id")||"${MASTER_ID}"),[ge,Be]=C.useState(()=>localStorage.getItem("hc_google_spreadsheet_url")||"${MASTER_URL}")`;
code = code.replace(zStateTarget, zStateReplacement);
console.log("2. Updated Z and ge useState to default to master spreadsheet");

// 3. Update Qe (setGoogleSpreadsheetId) to default to MASTER_ID
const qeTarget = 'const Qe=v=>{const V=v.trim().replace(/^https:\\/\\/docs\\.google\\.com\\/spreadsheets\\/d\\//,"").split("/")[0];if(ne(V),V){localStorage.setItem("hc_google_spreadsheet_id",V);const M=`https://docs.google.com/spreadsheets/d/${V}/edit`;Be(M),localStorage.setItem("hc_google_spreadsheet_url",M)}else localStorage.removeItem("hc_google_spreadsheet_id"),localStorage.removeItem("hc_google_spreadsheet_url"),Be("")}';
if (!code.includes(qeTarget)) {
  console.error("qeTarget not found!");
  process.exit(1);
}
const qeReplacement = `const Qe=v=>{const V=((v&&v.trim())?v.trim().replace(/^https:\\/\\/docs\\.google\\.com\\/spreadsheets\\/d\\//,"").split("/")[0]:"")||"${MASTER_ID}";ne(V);localStorage.setItem("hc_google_spreadsheet_id",V);const M=\`https://docs.google.com/spreadsheets/d/\${V}/edit\`;Be(M);localStorage.setItem("hc_google_spreadsheet_url",M)}`;
code = code.replace(qeTarget, qeReplacement);
console.log("3. Updated Qe to lock to master spreadsheet");

// 4. Update Bt (connectGoogleAccount) so signing in never auto-creates sheets
const btTarget = 'if(v&&(ss(v.user),Ss(v.accessToken),F1(v.accessToken),!Z))try{const V=await m4(v.accessToken);Qe(V.id),await Tg(v.accessToken,V.id,{materials:qt,recipes:Xt,orders:Pt,vipSubscribers:as,socialPosts:hn}),_("Connected Google Account & created database sheet in your Drive!")}catch(V){console.warn("Auto-create spreadsheet note:",V)}';
if (!code.includes(btTarget)) {
  console.error("btTarget not found!");
  process.exit(1);
}
const btReplacement = `if(v&&(ss(v.user),Ss(v.accessToken),F1(v.accessToken))){const targetId=Z||"${MASTER_ID}";Qe(targetId);try{await Tg(v.accessToken,targetId,{materials:qt,recipes:Xt,orders:Pt,vipSubscribers:as,socialPosts:hn}),_("Connected Google Account & linked to master database sheet!")}catch(V){console.warn("Sync master sheet note:",V)}}`;
code = code.replace(btTarget, btReplacement);
console.log("4. Updated Bt to sync to master spreadsheet instead of auto-creating");

// 5. Update es (createOrConnectSpreadsheet)
const esTargetStart = 'es=async v=>{let V=gt;if(!V)try{const M=await jE();M&&(V=M.accessToken,ss(M.user),Ss(M.accessToken))}catch{return{success:!1,message:"Google Authentication required to link Google Sheets."}}if(!V)return{success:!1,message:"Could not acquire Google OAuth credentials."};z(!0);try{if(v&&v.trim()){';
if (!code.includes(esTargetStart)) {
  console.error("esTargetStart not found!");
  process.exit(1);
}
const esTargetEnd = 'finally{z(!1)}}';
const esStartIndex = code.indexOf(esTargetStart);
const esEndIndex = code.indexOf(esTargetEnd, esStartIndex) + esTargetEnd.length;
const originalEs = code.substring(esStartIndex, esEndIndex);

const esReplacement = `es=async v=>{let V=gt;if(!V)try{const M=await jE();M&&(V=M.accessToken,ss(M.user),Ss(M.accessToken))}catch{return{success:!1,message:"Google Authentication required to link Google Sheets."}}if(!V)return{success:!1,message:"Could not acquire Google OAuth credentials."};z(!0);try{const targetId=((v&&v.trim())?v.trim().replace(/^https:\\/\\/docs\\.google\\.com\\/spreadsheets\\/d\\//,"").split("/")[0]:"")||Z||"${MASTER_ID}";const M=targetId;try{await JR(V,M)}catch(authErr){const errStr=(authErr&&authErr.message)||String(authErr);if(errStr.includes("invalid authentication credentials")||errStr.includes("OAuth 2")||errStr.includes("401")){localStorage.removeItem("hc_google_access_token"),Ss(null);try{const fresh=await jE();fresh&&fresh.accessToken&&(V=fresh.accessToken,ss(fresh.user),Ss(fresh.accessToken),await JR(V,M))}catch{return{success:!1,message:"Google session expired. Please click 'Connect Google Account' above to re-authorize Google Sheets access."}}}else throw authErr}Qe(M);await Tg(V,M,{materials:qt,recipes:Xt,orders:Pt,vipSubscribers:as,socialPosts:hn});const T=\`https://docs.google.com/spreadsheets/d/\${M}/edit\`;return _("Linked master spreadsheet and synced all database tables!"),{success:!0,url:T,message:"Successfully linked and synced master Google Spreadsheet."}}catch(M){const errStr=(M&&M.message)||String(M);const isAuth=errStr.includes("invalid authentication credentials")||errStr.includes("OAuth 2")||errStr.includes("401");return isAuth&&(localStorage.removeItem("hc_google_access_token"),Ss(null)),console.error("Error connecting spreadsheet:",M),{success:!1,message:isAuth?"Google session expired. Please click 'Connect Google Account' above to re-authorize Google Sheets access.":(errStr||"Failed to setup Google Spreadsheet.")}}finally{z(!1)}}`;

code = code.substring(0, esStartIndex) + esReplacement + code.substring(esEndIndex);
console.log("5. Updated es to always link to master spreadsheet without creating new ones");

// 6. Update Js (syncEverythingToGoogleSheets)
const jsTarget = 'Js=async()=>{let v=gt;if(!v)try{const V=await jE();V&&(v=V.accessToken,ss(V.user),Ss(V.accessToken))}catch{return{success:!1,message:"Please sign in with Google to sync directly to Google Sheets."}}if(!v||!Z)return{success:!1,message:"No Google Spreadsheet linked. Please create or link a sheet."};z(!0);try{const V=await Tg(v,Z,{';
if (!code.includes(jsTarget)) {
  console.error("jsTarget not found!");
  process.exit(1);
}
const jsReplacement = `Js=async()=>{let v=gt;if(!v)try{const V=await jE();V&&(v=V.accessToken,ss(V.user),Ss(V.accessToken))}catch{return{success:!1,message:"Please sign in with Google to sync directly to Google Sheets."}}const sheetId=Z||"${MASTER_ID}";if(!v)return{success:!1,message:"Please sign in with Google to sync directly to Google Sheets."};z(!0);try{const V=await Tg(v,sheetId,{`;
code = code.replace(jsTarget, jsReplacement);
console.log("6. Updated Js to default to master spreadsheet");

// 7. Update initial boot check to sync spreadsheetId from M.settings
const bootTarget = 'M.bagPhotos&&wD(M.bagPhotos)}catch(M){console.warn("Initial Firebase check notice:",M)}})();';
if (!code.includes(bootTarget)) {
  console.error("bootTarget not found!");
  process.exit(1);
}
const bootReplacement = `M.bagPhotos&&wD(M.bagPhotos);if(M.settings&&M.settings.googleSpreadsheetId){Qe(M.settings.googleSpreadsheetId)}else{Qe("${MASTER_ID}")}}catch(M){console.warn("Initial Firebase check notice:",M)}})();`;
code = code.replace(bootTarget, bootReplacement);
console.log("7. Injected spreadsheet ID sync into boot useEffect");

// 8. Update manual fetch (Ye) to sync spreadsheetId
const yeTarget = 'T.includeMarketSalesInRevenue!==void 0&&Dt(!!T.includeMarketSalesInRevenue)}';
if (!code.includes(yeTarget)) {
  console.error("yeTarget not found!");
  process.exit(1);
}
const yeReplacement = `T.includeMarketSalesInRevenue!==void 0&&Dt(!!T.includeMarketSalesInRevenue);T.googleSpreadsheetId?Qe(T.googleSpreadsheetId):Qe("${MASTER_ID}")}`;
code = code.replace(yeTarget, yeReplacement);
console.log("8. Injected spreadsheet ID sync into Ye loadAllFromFirebase");

// 9. Update Settings component default state for ne
const settingsNeTarget = '[ne,ge]=C.useState(bt),';
if (!code.includes(settingsNeTarget)) {
  console.error("settingsNeTarget not found!");
  process.exit(1);
}
const settingsNeReplacement = `[ne,ge]=C.useState(bt||"${MASTER_ID}"),`;
code = code.replace(settingsNeTarget, settingsNeReplacement);
console.log("9. Updated Settings component ne state to default to master spreadsheet");

fs.writeFileSync(bundlePath, code);
console.log("All master spreadsheet lock patches applied successfully!");
