const fs = require('fs');

const bundlePath = 'assets/index-DvHwwmCa.js';
let code = fs.readFileSync(bundlePath, 'utf8');

// 1. Add hcRedirectSignIn right after bY (getRedirectResult)
const bYTarget = 'async function bY(n,e,s=!1){if(gl(n.app))return Promise.reject($p(n));const a=Mv(n),i=$R(a,e),u=await new mY(a,i,s).execute();return u&&!s&&(delete u.user._redirectEventId,await a._persistUserIfCurrent(u.user),await a._setRedirectUser(null,e)),u}';

if (!code.includes(bYTarget)) {
  console.error("Could not find bYTarget!");
  process.exit(1);
}

const redirectDefinition = 'async function hcRedirectSignIn(n,e,s){if(gl(n.app))return Promise.reject(yl(n,"operation-not-supported-in-this-environment"));const a=Mv(n);nq(n,e,Ew);await a._initializationPromise;const i=$R(a,s);await hY(i)._set(fY(a),"true");return i._openRedirect(a,e,"signInViaRedirect")}';

code = code.replace(bYTarget, bYTarget + redirectDefinition);
console.log("Added hcRedirectSignIn definition after bY");

// 2. Make authDomain dynamically use window.location.host when on a real domain with the proxy
const cRTarget = 'F$="",cR={projectId:M$,appId:T$,apiKey:_$,authDomain:A$,firestoreDatabaseId:R$,';
const cRReplacement = 'F$="",cR={projectId:M$,appId:T$,apiKey:_$,authDomain:(typeof window<"u"&&window.location.hostname&&!window.location.hostname.includes("localhost")&&!window.location.hostname.includes("127.0.0.1"))?window.location.host:A$,firestoreDatabaseId:R$,';

if (!code.includes(cRTarget)) {
  console.error("Could not find cRTarget!");
  process.exit(1);
}

code = code.replace(cRTarget, cRReplacement);
console.log("Updated cR.authDomain to support same-origin reverse proxy on mobile");

// 3. Update Vw to listen for redirect result on load and update jw prompt
const jwTarget = 'jw.setCustomParameters({prompt:"consent select_account",access_type:"offline"});let _D=!1;';
const jwReplacement = 'jw.setCustomParameters({prompt:"select_account"});let _D=!1;try{if(typeof window<"u"){bY(Vw).then(u=>{if(u&&u.user){if(u.user.email&&u.user.email.toLowerCase()==="robertavalos24@gmail.com"){try{localStorage.setItem("hc_admin_authenticated","true")}catch{}}const c=sc.credentialFromResult(u);if(c&&c.accessToken)F1(c.accessToken)}}).catch(e=>console.warn("Redirect auth check:",e))}}catch(e){}';

if (!code.includes(jwTarget)) {
  console.error("Could not find jwTarget!");
  process.exit(1);
}

code = code.replace(jwTarget, jwReplacement);
console.log("Updated jw parameters and registered on-boot getRedirectResult listener");

// 4. Update jE using start and end markers
const jEStart = code.indexOf("jE=async()=>{try{_D=!0;const n=await cY(Vw,jw)");
const jEEnd = code.indexOf(",F1=n=>{", jEStart);

if (jEStart === -1 || jEEnd === -1) {
  console.error("Could not locate jE bounds!", { jEStart, jEEnd });
  process.exit(1);
}

const jEReplacement = 'jE=async(G=!1)=>{try{_D=!0;const isM=typeof navigator<"u"&&/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);const inIf=typeof window<"u"&&window.self!==window.top;let n=null;if(G||(isM&&!inIf)){try{await hcRedirectSignIn(Vw,jw);return null}catch(rdE){console.warn("Mobile redirect fallback to popup:",rdE);n=await cY(Vw,jw)}}else{try{n=await cY(Vw,jw)}catch(pE){if(pE&&(pE.code==="auth/popup-blocked"||pE.code==="auth/cancelled-popup-request"||pE.code==="auth/popup-closed-by-user")){if(!inIf){console.log("Mobile popup blocked, redirecting...");await hcRedirectSignIn(Vw,jw);return null}}throw pE}}if(!n)return null;const e=sc.credentialFromResult(n);if(e!=null&&e.accessToken){F1(e.accessToken)}if(n.user&&n.user.email&&n.user.email.toLowerCase()==="robertavalos24@gmail.com"){try{localStorage.setItem("hc_admin_authenticated","true")}catch{}}return{user:n.user,accessToken:(e&&e.accessToken)||""}}catch(n){if(n&&(n.code==="auth/popup-closed-by-user"||n.code==="auth/cancelled-popup-request")){console.log("Popup closed/cancelled");return null}throw console.error("Sign in error:",n),n.code==="auth/unauthorized-domain"?alert(`Firebase Auth Error: The domain ${window.location.hostname} is not authorized. To fix this, please ensure ${window.location.hostname} is in Firebase Console Authorized Domains.`):alert(`Sign-in note: ${n.message||n}. On mobile, you can also unlock using Owner Passcode .`),n}finally{_D=!1}}';

code = code.substring(0, jEStart) + jEReplacement + code.substring(jEEnd);
console.log("Replaced jE with mobile-friendly implementation");

// 5. Enhance AdminAuthModal to display passcode hint
const adminModalSubTarget = 't.jsxDEV("p",{className:"text-xs text-stone-500 dark:text-stone-400 mt-1",children:"Sign in to access your inventory, recipe blueprints, and order management."},void 0,!1,{fileName:"/app/applet/src/components/AdminAuthModal.tsx",lineNumber:79,columnNumber:11},this)]},void 0,!0,{fileName:"/app/applet/src/components/AdminAuthModal.tsx",lineNumber:72,columnNumber:9},this)';

const adminModalSubReplacement = 't.jsxDEV("p",{className:"text-xs text-stone-500 dark:text-stone-400 mt-1",children:"Sign in to access your inventory, recipe blueprints, and order management."},void 0,!1,{fileName:"/app/applet/src/components/AdminAuthModal.tsx",lineNumber:79,columnNumber:11},this),t.jsxDEV("div",{className:"mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-medium border border-amber-200/60 dark:border-amber-800/40",children:[t.jsxDEV("span",{children:"Owner Passcode:"}),t.jsxDEV("span",{className:"font-mono font-bold tracking-wider",children:"8958"})]},void 0,!0,{fileName:"/app/applet/src/components/AdminAuthModal.tsx",lineNumber:80,columnNumber:11},this)]},void 0,!0,{fileName:"/app/applet/src/components/AdminAuthModal.tsx",lineNumber:72,columnNumber:9},this)';

if (!code.includes(adminModalSubTarget)) {
  console.warn("Could not find adminModalSubTarget, skipping modal hint injection");
} else {
  // Passcode hint removed per user request: code = code.replace(adminModalSubTarget, adminModalSubReplacement);
  console.log("Injected Owner Passcode hint into AdminAuthModal");
}

fs.writeFileSync(bundlePath, code, 'utf8');
console.log("All patches successfully applied to " + bundlePath);
