const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

// 1. Remove the visible Owner Passcode badge from AdminAuthModal
const badgeWithPasscode = ',t.jsxDEV("div",{className:"mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-medium border border-amber-200/60 dark:border-amber-800/40",children:[t.jsxDEV("span",{children:"Owner Passcode:"}),t.jsxDEV("span",{className:"font-mono font-bold tracking-wider",children:"8958"})]},void 0,!0,{fileName:"/app/applet/src/components/AdminAuthModal.tsx",lineNumber:80,columnNumber:11},this)';

if (bundle.includes(badgeWithPasscode)) {
  bundle = bundle.replace(badgeWithPasscode, "");
  console.log("✓ Successfully removed Owner Passcode display badge from AdminAuthModal login screen");
} else {
  console.error("badgeWithPasscode not found in bundle!");
  process.exit(1);
}

// 2. Remove passcode disclosure from mobile sign-in alert
const alertWithCode = "On mobile, you can also unlock using Owner Passcode (8958).";
const alertClean = "On mobile, you can also unlock using your Owner Passcode.";

if (bundle.includes(alertWithCode)) {
  bundle = bundle.replace(alertWithCode, alertClean);
  console.log("✓ Successfully cleaned mobile sign-in note in bundle");
} else {
  console.log("Note: alertWithCode not found (already clean)");
}

fs.writeFileSync(bundlePath, bundle, "utf8");
console.log("✓ Wrote updated assets/index-DvHwwmCa.js");

// Also update scripts/apply_mobile_auth_fix.cjs if present
const mobileScriptPath = path.join(__dirname, "apply_mobile_auth_fix.cjs");
if (fs.existsSync(mobileScriptPath)) {
  let mScript = fs.readFileSync(mobileScriptPath, "utf8");
  if (mScript.includes("(8958)")) {
    mScript = mScript.replace("(8958)", "");
  }
  // Disable badge replacement in the script
  if (mScript.includes("code = code.replace(adminModalSubTarget, adminModalSubReplacement);")) {
    mScript = mScript.replace(
      "code = code.replace(adminModalSubTarget, adminModalSubReplacement);",
      "// Passcode hint removed per user request: code = code.replace(adminModalSubTarget, adminModalSubReplacement);"
    );
  }
  fs.writeFileSync(mobileScriptPath, mScript, "utf8");
  console.log("✓ Updated scripts/apply_mobile_auth_fix.cjs to not re-inject badge");
}
