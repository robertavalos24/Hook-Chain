const fs = require("fs");
const path = require("path");

const bundlePath = path.join(__dirname, "../assets/index-DvHwwmCa.js");
let bundle = fs.readFileSync(bundlePath, "utf8");

const oldCode = `t.jsxDEV("div", {
          className: "p-8 overflow-y-auto bg-stone-200/50 flex-1 print:p-0 print:bg-white print:overflow-visible",
          children: t.jsxDEV("div", {
            className: \`grid gap-6 mx-auto bg-white p-8 shadow-sm print:shadow-none print:p-0 \${useSmallTags ? "grid-cols-4 sm:grid-cols-5 md:grid-cols-6 print:grid-cols-6 max-w-5xl" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4 max-w-4xl"}\`,
            children: selectedItems.map(item => {
              const url = window.location.origin + "/product/" + item.id;
              const qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=" + encodeURIComponent(url);
              return t.jsxDEV("div", {
                className: \`flex flex-col items-center justify-between text-center border-2 border-dashed border-stone-300 print:border-solid print:border-stone-200 break-inside-avoid \${useSmallTags ? "p-3 h-[180px] rounded-lg" : "p-4 h-[260px] rounded-2xl"}\`,`;

const newCode = `t.jsxDEV("div", {
          className: "p-8 overflow-y-auto bg-stone-200/50 flex-1 print-container",
          children: [
            t.jsxDEV("style", { children: \`
              @media print {
                .print-container { padding: 0 !important; background-color: white !important; overflow: visible !important; }
                .print-grid { box-shadow: none !important; padding: 0 !important; grid-template-columns: repeat(\${useSmallTags ? 6 : 4}, minmax(0, 1fr)) !important; gap: 16px !important; }
                .print-item { border-style: solid !important; border-color: #e7e5e4 !important; page-break-inside: avoid; break-inside: avoid; }
              }
            \` }),
            t.jsxDEV("div", {
              className: \`print-grid grid gap-6 mx-auto bg-white p-8 shadow-sm \${useSmallTags ? "grid-cols-4 sm:grid-cols-5 md:grid-cols-6 max-w-5xl" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 max-w-4xl"}\`,
              children: selectedItems.map(item => {
                const url = window.location.origin + "/product/" + item.id;
                const qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=" + encodeURIComponent(url);
                return t.jsxDEV("div", {
                  className: \`print-item flex flex-col items-center justify-between text-center border-2 border-dashed border-stone-300 \${useSmallTags ? "p-3 h-[180px] rounded-lg" : "p-4 h-[260px] rounded-2xl"}\`,`;

if (bundle.includes(oldCode)) {
    bundle = bundle.replace(oldCode, newCode);
    fs.writeFileSync(bundlePath, bundle);
    console.log("Updated styles for printing.");
} else {
    console.error("Could not find oldCode to update printing styles.");
}
