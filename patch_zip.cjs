const fs = require("fs");
let code = fs.readFileSync("yse_current.js", "utf8");

const taxExportFuncRegex = /const handleTaxExport = \(\) => \{[\s\S]*?document\.body\.removeChild\(link\);\s*\};/;
const match = code.match(taxExportFuncRegex);

if (match) {
  const handleZipExport = `
  const handleZipExport = async () => {
    try {
      const btn = document.getElementById("zip-export-btn");
      const originalText = btn ? btn.innerText : "";
      if (btn) btn.innerText = "Zipping...";

      const jszipModule = await import("https://cdn.skypack.dev/jszip");
      const JSZip = jszipModule.default;
      const zip = new JSZip();
      
      let hasFiles = false;
      n.forEach(rt => {
        if (rt.receiptUrl && rt.receiptUrl.startsWith("data:")) {
          hasFiles = true;
          const matches = rt.receiptUrl.match(/^data:(.+);base64,(.*)$/);
          if (matches && matches.length === 3) {
            const mime = matches[1];
            const base64Data = matches[2];
            const ext = mime.includes("pdf") ? "pdf" : (mime.includes("png") ? "png" : "jpg");
            const vendorClean = (rt.vendor || "vendor").replace(/[^a-z0-9]/gi, "_");
            const descClean = (rt.description || "expense").replace(/[^a-z0-9]/gi, "_").substring(0, 15);
            const filename = "receipt_" + rt.date + "_" + vendorClean + "_" + descClean + "_" + rt.id.slice(-4) + "." + ext;
            zip.file(filename, base64Data, {base64: true});
          }
        }
      });
      
      if (!hasFiles) {
        alert("No receipt files found to export.");
        if (btn) btn.innerText = originalText;
        return;
      }
      
      const content = await zip.generateAsync({type:"blob"});
      const url = URL.createObjectURL(content);
      const link = document.createElement("a");
      link.href = url;
      link.download = "receipts_backup.zip";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      if (btn) btn.innerText = originalText;
    } catch (err) {
      console.error("Zip export error", err);
      alert("Failed to export receipts. Try again later.");
    }
  };
  `;
  
  code = code.replace(match[0], match[0] + handleZipExport);
  console.log("Injected handleZipExport.");
} else {
  console.log("Could not find handleTaxExport function.");
}

const taxBtnRegex = /"Tax Export \(CSV\)"\s*\),/;
const btnMatch = code.match(taxBtnRegex);
if (btnMatch) {
    const zipBtn = `
        el("button", {
          id: "zip-export-btn",
          onClick: handleZipExport,
          className: "bg-blue-100 text-blue-800 border border-blue-300 px-3.5 py-2 rounded-lg hover:bg-blue-200 transition-colors flex items-center gap-2 text-sm font-bold shadow-xs cursor-pointer whitespace-nowrap ml-2"
        },
          el(n1, { size: 16 }),
          "Bulk Export Receipts (.zip)"
        ),`;
    code = code.replace(btnMatch[0], btnMatch[0] + zipBtn);
    console.log("Injected zip button.");
} else {
    console.log("Could not find tax export button string precisely.");
}

fs.writeFileSync("yse_updated.js", code);
