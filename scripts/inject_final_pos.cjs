const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

const camCode = fs.readFileSync(path.join(__dirname, "camera_scanner.js"), "utf8");
const kpCode = fs.readFileSync(path.join(__dirname, "modern_kp.js"), "utf8");

const camIdx = bundle.indexOf("function CameraQRScannerModal(");
if (camIdx === -1) {
  console.error("CameraQRScannerModal not found in bundle!");
  process.exit(1);
}

const tseIdx = bundle.indexOf("function Tse(");
if (tseIdx === -1) {
  console.error("function Tse( not found in bundle!");
  process.exit(1);
}

console.log(`Replacing from ${camIdx} to ${tseIdx}...`);
const newBundle = bundle.substring(0, camIdx) + camCode + "\n" + kpCode + "\n" + bundle.substring(tseIdx);
fs.writeFileSync(bundlePath, newBundle, "utf8");
console.log("Successfully injected camera scanner and modern KP!");
