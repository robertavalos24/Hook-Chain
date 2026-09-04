function yse() {
  const { expenses: n, addExpense: e, updateExpense: s, deleteExpense: a } = _r();
  const [i, c] = C.useState("");
  const [u, p] = C.useState("All");
  const [recFilter, setRecFilter] = C.useState("all");
  const [h, b] = C.useState(false);
  const [N, g] = C.useState(null);
  const [isParsing, setIsParsing] = C.useState(false);
  const [isBulkParsing, setIsBulkParsing] = C.useState(false);
  const [B, E] = C.useState({
    date: new Date().toISOString().split("T")[0],
    description: "",
    amount: "",
    totalBill: "",
    expensePercentage: 50,
    category: "rent",
    vendor: "",
    receiptUrl: "",
    isRecurring: false,
    recurringInterval: "monthly"
  });
  
  const handleTaxExport = () => {
    const Ne = ["Date", "Description", "Category", "Vendor", "Amount", "Total Bill", "Expense %", "Frequency", "Receipt Attached"];
    const Re = [];
    n.forEach(rt => {
      Re.push([
        rt.date,
        `"${(rt.description || "").replace(/"/g, '')}"`,
        rt.category,
        `"${(rt.vendor || "").replace(/"/g, '')}"`,
        rt.amount,
        rt.totalBill || "",
        rt.expensePercentage ? rt.expensePercentage + "%" : "",
        rt.isRecurring ? (rt.recurringInterval || "monthly") : "One-time",
        rt.receiptUrl ? "Yes" : "No"
      ]);
    });
    const ft = "data:text/csv;charset=utf-8," + [Ne.join(","), ...Re.map(rt => rt.join(","))].join("\n");
    const encodedUri = encodeURI(ft);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "tax_export_expenses.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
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
  
const S = C.useRef(null);
  const bulkInputRef = C.useRef(null);

  const k = n
    .filter(te => u === "All" || te.category === u)
    .filter(te => {
      if (recFilter === "recurring") return !!te.isRecurring;
      if (recFilter === "onetime") return !te.isRecurring;
      return true;
    })
    .filter(te => te.description.toLowerCase().includes(i.toLowerCase()) || (te.vendor && te.vendor.toLowerCase().includes(i.toLowerCase())))
    .sort((te, $) => new Date($.date).getTime() - new Date(te.date).getTime());

  const P = k.reduce((te, $) => te + $.amount, 0);

  const allRecurring = n.filter(te => te.isRecurring);
  const monthlyOverhead = allRecurring.reduce((acc, te) => te.recurringInterval === "yearly" ? acc + (te.amount / 12) : acc + te.amount, 0);
  const yearlyOverhead = allRecurring.reduce((acc, te) => te.recurringInterval === "yearly" ? acc + te.amount : acc + (te.amount * 12), 0);

  const Q = (te, forceRecurring = false) => {
    if (te) {
      g(te);
      E({
        date: te.date,
        description: te.description,
        amount: te.amount.toString(),
        totalBill: te.totalBill ? te.totalBill.toString() : te.amount.toString(),
        expensePercentage: te.expensePercentage || 50,
        category: te.category || "other",
        vendor: te.vendor || "",
        receiptUrl: te.receiptUrl || "",
        isRecurring: !!te.isRecurring,
        recurringInterval: te.recurringInterval || "monthly"
      });
    } else {
      g(null);
      E({
        date: new Date().toISOString().split("T")[0],
        description: "",
        amount: "",
        totalBill: "",
        expensePercentage: 50,
        category: forceRecurring ? "rent" : "other",
        vendor: "",
        receiptUrl: "",
        isRecurring: forceRecurring,
        recurringInterval: "monthly"
      });
    }
    b(true);
  };

  const X = () => {
    b(false);
    g(null);
  };

  const parseFileAndAdd = async (fileData, mimeType) => {
    try {
      const response = await fetch("/api/parse-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileData, mimeType })
      });
      const resData = await response.json();
      if (resData.success && resData.data) {
        const cat = resData.data.category || "supplies";
        const aiAmt = parseFloat(resData.data.amount) || 0;
        const isUtil = cat === "utilities";
        const payload = {
          date: resData.data.date || new Date().toISOString().split("T")[0],
          description: resData.data.description || "Parsed Expense",
          amount: isUtil ? (aiAmt * 0.5) : aiAmt,
          totalBill: isUtil ? aiAmt : null,
          expensePercentage: isUtil ? 50 : null,
          category: cat,
          vendor: "",
          receiptUrl: fileData,
          isRecurring: false,
          recurringInterval: "monthly"
        };
        if (payload.receiptUrl && payload.receiptUrl.length > 850000) {
            alert("One of the bulk attached files is too large to save to the database. The expense details were extracted and saved, but the file was discarded.");
            payload.receiptUrl = "";
        }
        e(payload);
      }
    } catch (err) {
      console.error("Bulk parse error:", err);
    }
  };

  const handleBulkUpload = async (te) => {
    const files = te.target.files;
    if (!files || files.length === 0) return;
    setIsBulkParsing(true);
    for (let j = 0; j < files.length; j++) {
      const file = files[j];
      if (file.size > 10 * 1024 * 1024) continue;
      await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = async L => {
          if (L.target && L.target.result) {
            await parseFileAndAdd(L.target.result, file.type);
          }
          resolve();
        };
        reader.readAsDataURL(file);
      });
    }
    if (bulkInputRef.current) bulkInputRef.current.value = "";
    setIsBulkParsing(false);
    alert("Bulk upload and auto-categorization complete! You can review and edit them in the table.");
  };

  const J = async te => {
    var O;
    const $ = (O = te.target.files) == null ? void 0 : O[0];
    if (!$) return;
    if ($.size > 10 * 1024 * 1024) {
      alert("File is too large. Please upload a receipt under 10MB to save database space.");
      return;
    }
    const A = new FileReader();
    A.onload = async L => {
      var W;
      if ((W = L.target) != null && W.result) {
        const fileData = L.target.result;
        E(U => ({ ...U, receiptUrl: fileData }));
        try {
          setIsParsing(true);
          const response = await fetch("/api/parse-invoice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fileData, mimeType: $.type })
          });
          const resData = await response.json();
          if (resData.success && resData.data) {
            E(U => {
              const newCat = resData.data.category ? resData.data.category : U.category;
              const aiAmount = resData.data.amount ? resData.data.amount.toString() : U.amount;
              let finalAmount = aiAmount;
              let totalBill = U.totalBill || aiAmount;
              if (newCat === "utilities" && aiAmount) {
                 totalBill = aiAmount;
                 finalAmount = ((parseFloat(totalBill) * (U.expensePercentage || 50)) / 100).toFixed(2);
              }
              return {
                ...U,
                amount: finalAmount,
                totalBill: totalBill,
                date: resData.data.date ? resData.data.date : U.date,
                description: resData.data.description ? resData.data.description : U.description,
                category: newCat
              };
            });
          }
        } catch (err) {
          console.error("Error parsing invoice", err);
        } finally {
          setIsParsing(false);
        }
      }
    };
    A.readAsDataURL($);
  };

  const Y = te => {
    te.preventDefault();
    const $ = parseFloat(B.amount);
    if (isNaN($) || $ <= 0 || !B.description) return;
    const payload = {
      ...B,
      amount: $,
      totalBill: B.totalBill ? parseFloat(B.totalBill) : null,
      expensePercentage: B.category === "utilities" ? parseFloat(B.expensePercentage) : null,
      isRecurring: !!B.isRecurring,
      recurringInterval: B.isRecurring ? (B.recurringInterval || "monthly") : "monthly"
    };
    if (payload.receiptUrl && payload.receiptUrl.length > 850000) {
        alert("The attached file is too large to save to the database (Firestore max 1MB limit). The expense details have been saved, but the receipt file has been discarded. Please compress large PDFs under 700KB before uploading.");
        payload.receiptUrl = "";
    }
    N ? s(N.id, payload) : e(payload);
    X();
  };

  const K = [
    { id: "rent", label: "Rent (Studio / Booth)" },
    { id: "utilities", label: "Electric & Utilities" },
    { id: "subscription", label: "Subscriptions & Software" },
    { id: "service", label: "Services & Contractors" },
    { id: "supplies", label: "Supplies & Packaging" },
    { id: "equipment", label: "Tools & Equipment" },
    { id: "marketing", label: "Marketing & Advertising" },
    { id: "other", label: "Other Operating Cost" }
  ];

  const getCategoryLabel = cat => {
    const found = K.find(item => item.id === cat);
    return found ? found.label : (cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : "General");
  };

  const el = C.createElement;

  return el("div", { className: "max-w-7xl mx-auto space-y-6 relative" },
    isBulkParsing && el("div", { className: "fixed inset-0 bg-stone-900/60 backdrop-blur-xs z-[100] flex flex-col items-center justify-center text-white" },
      el("div", { className: "w-16 h-16 border-4 border-emerald-400 border-t-white rounded-full animate-spin mb-6 shadow-xl" }),
      el("h2", { className: "text-2xl font-bold mb-2 tracking-wide" }, "Scanning & Categorizing..."),
      el("p", { className: "text-stone-300 max-w-md text-center" }, "Our AI is reading your receipts, extracting totals, and sorting them into categories automatically. This may take a moment.")
    ),

    // Header
    el("div", { className: "flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4" },
      el("div", null,
        el("h1", { className: "text-2xl font-bold text-stone-800 flex items-center gap-2" },
          el(Yh, { className: "text-rose-600", size: 24 }),
          "Bookkeeping & Overhead Expenses"
        ),
        el("p", { className: "text-stone-500 text-sm mt-0.5" },
          "Track recurring bills (rent, electric, software subscriptions) and studio craft expenditures."
        )
      ),
      el("div", { className: "flex items-center gap-2" },
        el("input", { type: "file", multiple: true, ref: bulkInputRef, className: "hidden", accept: "image/*,.pdf", onChange: handleBulkUpload }),
        el("button", {
          onClick: () => { var ref; (ref = bulkInputRef.current) == null ? void 0 : ref.click(); },
          className: "bg-indigo-700 text-white px-3.5 py-2 rounded-lg hover:bg-indigo-800 transition-colors flex items-center gap-2 text-sm font-bold shadow-xs cursor-pointer whitespace-nowrap"
        },
          el(xc, { size: 16 }),
          "Auto-Log Multiple Receipts"
        ),
        el("button", {
          onClick: handleTaxExport,
          className: "bg-emerald-100 text-emerald-800 border border-emerald-300 px-3.5 py-2 rounded-lg hover:bg-emerald-200 transition-colors flex items-center gap-2 text-sm font-bold shadow-xs cursor-pointer whitespace-nowrap ml-2"
        },
          el(n1, { size: 16 }), // n1 is often a download/arrow icon, or we can use another icon like N4. Just use "Download" text for safety
          "Tax Export (CSV)"
        ),
        el("button", {
          id: "zip-export-btn",
          onClick: handleZipExport,
          className: "bg-blue-100 text-blue-800 border border-blue-300 px-3.5 py-2 rounded-lg hover:bg-blue-200 transition-colors flex items-center gap-2 text-sm font-bold shadow-xs cursor-pointer whitespace-nowrap ml-2"
        },
          el(n1, { size: 16 }),
          "Bulk Export Receipts (.zip)"
        ),
        el("button", {
          onClick: () => Q(null, true),
          className: "bg-emerald-700 text-white px-3.5 py-2 rounded-lg hover:bg-emerald-800 transition-colors flex items-center gap-2 text-sm font-medium shadow-xs cursor-pointer whitespace-nowrap hidden sm:flex"
        },
          el(Ki, { size: 16 }),
          "Add Recurring Bill"
        ),
        el("button", {
          onClick: () => Q(null, false),
          className: "bg-stone-900 text-white px-4 py-2 rounded-lg hover:bg-stone-800 transition-colors flex items-center gap-2 text-sm font-medium shadow-xs cursor-pointer whitespace-nowrap hidden sm:flex"
        },
          el(qr, { size: 16 }),
          "Log Expense"
        )
      )
    ),

    // Stats Grid
    el("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" },
      // Card 1
      el("div", { className: "bg-white p-4 rounded-xl border border-stone-200 shadow-xs" },
        el("p", { className: "text-xs font-bold text-stone-500 uppercase tracking-wider mb-1" }, "Total (Filtered)"),
        el("p", { className: "text-2xl font-bold text-rose-700" }, "$" + P.toFixed(2)),
        el("p", { className: "text-xs text-stone-400 mt-1" }, k.length + " logged records")
      ),
      // Card 2
      el("div", { className: "bg-white p-4 rounded-xl border border-stone-200 shadow-xs" },
        el("div", { className: "flex items-center justify-between mb-1" },
          el("p", { className: "text-xs font-bold text-stone-500 uppercase tracking-wider" }, "Monthly Overhead"),
          el("span", { className: "inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200" },
            el(Ki, { size: 12 }), "Recurring"
          )
        ),
        el("p", { className: "text-2xl font-bold text-stone-900" }, "$" + monthlyOverhead.toFixed(2), el("span", { className: "text-sm text-stone-500 font-normal ml-1" }, "/mo")),
        el("p", { className: "text-xs text-stone-400 mt-1" }, "Rent, electric, monthly software")
      ),
      // Card 3
      el("div", { className: "bg-white p-4 rounded-xl border border-stone-200 shadow-xs" },
        el("div", { className: "flex items-center justify-between mb-1" },
          el("p", { className: "text-xs font-bold text-stone-500 uppercase tracking-wider" }, "Annual Overhead"),
          el("span", { className: "inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded" },
            "Projected"
          )
        ),
        el("p", { className: "text-2xl font-bold text-stone-900" }, "$" + yearlyOverhead.toFixed(2), el("span", { className: "text-sm text-stone-500 font-normal ml-1" }, "/yr")),
        el("p", { className: "text-xs text-stone-400 mt-1" }, "Fixed annual atelier costs")
      ),
      // Card 4
      el("div", { className: "bg-white p-4 rounded-xl border border-stone-200 shadow-xs" },
        el("p", { className: "text-xs font-bold text-stone-500 uppercase tracking-wider mb-1" }, "Active Recurring Bills"),
        el("p", { className: "text-2xl font-bold text-emerald-700" }, allRecurring.length.toString()),
        el("p", { className: "text-xs text-stone-400 mt-1" }, "Rent, utilities & subscriptions")
      )
    ),

    // RECURRING OVERHEAD TICKER BANNER
    el("div", { className: "bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 text-white rounded-xl p-4 shadow-md border border-stone-700" },
      el("div", { className: "flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-stone-700/80 pb-3 mb-3" },
        el("div", { className: "flex items-center gap-2.5" },
          el("div", { className: "p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" },
            el(Ki, { size: 18 })
          ),
          el("div", null,
            el("h2", { className: "text-sm font-bold tracking-wide uppercase text-stone-200 flex items-center gap-2" },
              "Recurring Bills Overhead Ticker",
              el("span", { className: "text-[11px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30 lowercase" },
                allRecurring.length + " active"
              )
            ),
            el("p", { className: "text-xs text-stone-400" },
              "Live feed of recurring commitments (rent, electricity, tools & subscriptions)"
            )
          )
        ),
        el("div", { className: "flex items-center gap-3 text-xs" },
          el("div", { className: "bg-stone-800/80 px-3 py-1.5 rounded-lg border border-stone-700 flex items-center gap-2" },
            el("span", { className: "text-stone-400" }, "Total Monthly Burn:"),
            el("span", { className: "text-emerald-400 font-bold text-sm" }, "$" + monthlyOverhead.toFixed(2) + "/mo")
          ),
          el("div", { className: "bg-stone-800/80 px-3 py-1.5 rounded-lg border border-stone-700 flex items-center gap-2" },
            el("span", { className: "text-stone-400" }, "Total Yearly:"),
            el("span", { className: "text-stone-200 font-bold text-sm" }, "$" + yearlyOverhead.toFixed(2) + "/yr")
          )
        )
      ),

      // Ticker Ribbon Items
      allRecurring.length === 0
        ? el("div", { className: "flex flex-col sm:flex-row items-center justify-between gap-3 py-2 px-3 bg-stone-800/40 rounded-lg border border-dashed border-stone-700 text-stone-400 text-xs" },
            el("div", { className: "flex items-center gap-2" },
              el(Ci, { size: 16, className: "text-amber-400" }),
              el("span", null, "No recurring bills set up yet. Log your studio rent, electric bill, or subscriptions with the Recurring Bill ticker enabled to monitor ongoing fixed costs here.")
            ),
            el("button", {
              onClick: () => Q(null, true),
              className: "text-emerald-400 hover:text-emerald-300 font-bold whitespace-nowrap cursor-pointer text-xs underline"
            }, "+ Add First Recurring Bill")
          )
        : el("div", { className: "flex items-center gap-3 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-stone-700" },
            allRecurring.map(te => {
              const isYearly = te.recurringInterval === "yearly";
              return el("div", {
                key: te.id,
                onClick: () => Q(te),
                className: "flex-shrink-0 bg-stone-800 hover:bg-stone-700/80 transition-all p-3 rounded-xl border border-stone-700 hover:border-emerald-500/50 cursor-pointer flex items-center gap-3 min-w-[210px]"
              },
                el("div", { className: "p-2 rounded-lg bg-stone-900 text-stone-300" },
                  te.category === "rent" ? el(UJ, { size: 16, className: "text-sky-400" }) :
                  te.category === "utilities" ? el(Ci, { size: 16, className: "text-amber-400" }) :
                  el(Ki, { size: 16, className: "text-emerald-400" })
                ),
                el("div", { className: "flex-1 min-w-0" },
                  el("div", { className: "flex items-center justify-between gap-2" },
                    el("p", { className: "text-xs font-bold text-stone-100 truncate" }, te.description),
                    el("span", {
                      className: "text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded " + (isYearly ? "bg-indigo-900/60 text-indigo-300 border border-indigo-700/50" : "bg-emerald-900/60 text-emerald-300 border border-emerald-700/50")
                    }, isYearly ? "Yearly" : "Monthly")
                  ),
                  el("div", { className: "flex items-baseline justify-between mt-1" },
                    el("span", { className: "text-sm font-extrabold text-white" }, "$" + te.amount.toFixed(2)),
                    el("span", { className: "text-[11px] text-stone-400" },
                      isYearly ? "($" + (te.amount / 12).toFixed(2) + "/mo)" : "/month"
                    )
                  )
                )
              );
            })
          )
    ),

    // Search and Filters
    el("div", { className: "bg-white p-4 rounded-xl border border-stone-200 shadow-xs flex flex-col md:flex-row gap-4 items-center justify-between" },
      el("div", { className: "relative flex-1 w-full" },
        el(Qo, { className: "absolute left-3 top-1/2 -translate-y-1/2 text-stone-400", size: 18 }),
        el("input", {
          type: "text",
          placeholder: "Search expenses, bills, or vendors...",
          value: i,
          onChange: te => c(te.target.value),
          className: "w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white text-sm transition-all"
        })
      ),
      el("div", { className: "flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto" },
        // Recurring Filter Buttons
        el("div", { className: "flex items-center bg-stone-100 p-0.5 rounded-lg border border-stone-200 text-xs font-medium" },
          el("button", {
            type: "button",
            onClick: () => setRecFilter("all"),
            className: "px-2.5 py-1.5 rounded-md transition-all cursor-pointer " + (recFilter === "all" ? "bg-white text-stone-900 shadow-xs font-bold" : "text-stone-600 hover:text-stone-900")
          }, "All (" + n.length + ")"),
          el("button", {
            type: "button",
            onClick: () => setRecFilter("recurring"),
            className: "px-2.5 py-1.5 rounded-md transition-all cursor-pointer flex items-center gap-1 " + (recFilter === "recurring" ? "bg-emerald-600 text-white shadow-xs font-bold" : "text-stone-600 hover:text-stone-900")
          },
            el(Ki, { size: 12 }),
            "Recurring (" + allRecurring.length + ")"
          ),
          el("button", {
            type: "button",
            onClick: () => setRecFilter("onetime"),
            className: "px-2.5 py-1.5 rounded-md transition-all cursor-pointer " + (recFilter === "onetime" ? "bg-white text-stone-900 shadow-xs font-bold" : "text-stone-600 hover:text-stone-900")
          }, "One-Time (" + (n.length - allRecurring.length) + ")")
        ),

        // Category dropdown
        el("select", {
          value: u,
          onChange: te => p(te.target.value),
          className: "px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-stone-900 focus:bg-white text-sm transition-all"
        },
          el("option", { value: "All" }, "All Categories"),
          K.map(cat => el("option", { key: cat.id, value: cat.id }, cat.label))
        )
      )
    ),

    // Expenses Table
    el("div", { className: "bg-white border border-stone-200 rounded-xl shadow-xs overflow-hidden" },
      k.length === 0
        ? el("div", { className: "p-12 text-center text-stone-500" },
            el(Yh, { className: "mx-auto mb-3 text-stone-300", size: 48 }),
            el("p", { className: "text-lg font-medium text-stone-900 mb-1" }, "No expenses found"),
            el("p", { className: "text-sm" }, "Log a new expense or recurring bill to track your studio bookkeeping.")
          )
        : el("div", { className: "overflow-x-auto" },
            el("table", { className: "w-full text-left border-collapse" },
              el("thead", null,
                el("tr", { className: "bg-stone-50 border-b border-stone-200" },
                  el("th", { className: "p-4 text-xs font-bold text-stone-500 uppercase tracking-wider" }, "Date"),
                  el("th", { className: "p-4 text-xs font-bold text-stone-500 uppercase tracking-wider" }, "Description"),
                  el("th", { className: "p-4 text-xs font-bold text-stone-500 uppercase tracking-wider" }, "Category & Vendor"),
                  el("th", { className: "p-4 text-xs font-bold text-stone-500 uppercase tracking-wider" }, "Type / Frequency"),
                  
                  el("th", { className: "p-4 text-xs font-bold text-stone-500 uppercase tracking-wider text-right" }, "Amount"),
                    el("th", { className: "p-4 text-xs font-bold text-stone-500 uppercase tracking-wider text-center" }, "Receipt"),
                  el("th", { className: "p-4 text-xs font-bold text-stone-500 uppercase tracking-wider text-right" }, "Actions")
                )
              ),
              el("tbody", { className: "divide-y divide-stone-100" },
                k.map(te => {
                  const isRec = !!te.isRecurring;
                  const isYear = te.recurringInterval === "yearly";
                  return el("tr", { key: te.id, className: "hover:bg-stone-50/80 transition-colors" },
                    // Date
                    el("td", { className: "p-4 text-sm text-stone-600 font-medium whitespace-nowrap" },
                      new Date(te.date).toLocaleDateString()
                    ),
                    // Description
                    el("td", { className: "p-4 text-sm font-medium text-stone-900" },
                      el("div", { className: "flex items-center gap-2" },
                        el("span", null, te.description),
                        isRec && el("span", {
                          className: "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full " + (isYear ? "bg-indigo-50 text-indigo-700 border border-indigo-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200")
                        },
                          el(Ki, { size: 10 }),
                          isYear ? "Yearly Bill" : "Monthly Bill"
                        )
                      )
                    ),
                    // Category & Vendor
                    el("td", { className: "p-4 text-sm" },
                      el("div", { className: "flex flex-col gap-0.5" },
                        el("span", { className: "text-xs font-medium text-stone-700" }, getCategoryLabel(te.category)),
                        te.vendor && el("span", { className: "text-stone-400 text-xs" }, te.vendor)
                      )
                    ),
                    // Type / Frequency
                    el("td", { className: "p-4 text-xs" },
                      isRec
                        ? el("div", { className: "inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-100" },
                            el(Ki, { size: 12 }),
                            isYear ? "Recurring (Yearly)" : "Recurring (Monthly)"
                          )
                        : el("span", { className: "text-stone-400 font-medium" }, "One-time")
                    ),
                    
                    // Amount
                    el("td", { className: "p-4 text-sm font-bold text-stone-900 text-right whitespace-nowrap" },
                      el("div", null,
                        "$" + te.amount.toFixed(2),
                        isRec && el("span", { className: "text-[11px] font-normal text-stone-400 block" },
                          isYear ? "$" + (te.amount / 12).toFixed(2) + "/mo" : "/month"
                        )
                      )
                    ),
// Receipt
el("td", { className: "p-4 text-center" },
  te.receiptUrl
    ? el("a", {
        href: te.receiptUrl,
        download: "receipt_" + te.id + (te.receiptUrl.includes("application/pdf") ? ".pdf" : ".jpg"),
        className: "inline-flex items-center gap-1 text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-600 hover:text-stone-900 px-2.5 py-1.5 rounded transition-colors"
      },
        "Download"
      )
    : el("span", { className: "text-stone-300 text-xs italic" }, "-")
),
                    // Actions
                    el("td", { className: "p-4 text-right" },
                      el("div", { className: "flex justify-end gap-1" },
                        el("button", {
                          onClick: () => Q(te),
                          className: "p-1.5 text-stone-400 hover:text-stone-900 transition-colors rounded hover:bg-stone-100 cursor-pointer",
                          title: "Edit Expense"
                        }, el(zD, { size: 16 })),
                        el("button", {
                          onClick: () => {
                            if ((function(){return true;})("Delete this expense: " + te.description + "?")) {
                              a(te.id);
                            }
                          },
                          className: "p-1.5 text-stone-400 hover:text-rose-600 transition-colors rounded hover:bg-rose-50 cursor-pointer",
                          title: "Delete Expense"
                        }, el(pr, { size: 16 }))
                      )
                    )
                  );
                })
              )
            )
          )
    ),

    // Modal Dialog
    h && el("div", { className: "fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto" },
      el("div", { className: "bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-stone-200 overflow-hidden my-auto" },
        // Modal Header
        el("div", { className: "p-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50" },
          el("div", null,
            el("h2", { className: "text-lg font-bold text-stone-800" },
              N ? "Edit Expense / Bill" : (B.isRecurring ? "Log Recurring Bill" : "Log New Expense")
            ),
            el("p", { className: "text-xs text-stone-500" },
              B.isRecurring ? "Set up recurring atelier commitments like rent, electric, or software." : "Record a studio expenditure or purchase."
            )
          ),
          el("button", {
            onClick: X,
            className: "text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-100 text-xl font-bold leading-none cursor-pointer"
          }, "×")
        ),

        // Form
        el("form", { onSubmit: Y, className: "p-6 space-y-4 max-h-[80vh] overflow-y-auto relative" },
          
          isParsing && el("div", { className: "absolute inset-0 bg-white/90 backdrop-blur-[2px] z-10 flex flex-col items-center justify-center rounded-b-2xl border-t border-stone-100" },
            el("div", { className: "w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin mb-4" }),
            el("p", { className: "text-sm font-bold text-stone-800" }, "Parsing Receipt with AI..."),
            el("p", { className: "text-xs text-stone-500 mt-1 max-w-[250px] text-center" }, "Extracting category, amount, and dates automatically.")
          ),

          // Date and Amount
          el("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-4" },
            el("div", null,
              el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Date"),
              el("input", {
                type: "date",
                required: true,
                value: B.date,
                onChange: te => E({ ...B, date: te.target.value }),
                className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
              })
            ),
            B.category === "utilities" 
              ? el("div", { className: "grid grid-cols-2 gap-2" },
                  el("div", null,
                    el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5 truncate", title: "Total Bill" }, "Total Bill ($)"),
                    el("input", {
                      type: "number",
                      step: "0.01",
                      min: "0.01",
                      required: true,
                      value: B.totalBill,
                      onChange: te => {
                        const newTotal = te.target.value;
                        const pct = B.expensePercentage || 100;
                        const expensedAmt = newTotal ? ((parseFloat(newTotal) * pct) / 100).toFixed(2) : "";
                        E({ ...B, totalBill: newTotal, amount: expensedAmt });
                      },
                      placeholder: "0.00",
                      className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                    })
                  ),
                  el("div", null,
                    el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5 truncate", title: "Percentage to Expense" }, "% Deductible"),
                    el("input", {
                      type: "number",
                      step: "1",
                      min: "1",
                      max: "100",
                      required: true,
                      value: B.expensePercentage,
                      onChange: te => {
                        const newPct = parseFloat(te.target.value) || 0;
                        const total = parseFloat(B.totalBill) || 0;
                        const expensedAmt = total ? ((total * newPct) / 100).toFixed(2) : "";
                        E({ ...B, expensePercentage: newPct, amount: expensedAmt });
                      },
                      className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                    })
                  )
                )
              : el("div", null,
                  el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Amount ($)"),
                  el("input", {
                    type: "number",
                    step: "0.01",
                    min: "0.01",
                    required: true,
                    value: B.amount,
                    onChange: te => E({ ...B, amount: te.target.value, totalBill: te.target.value }),
                    placeholder: "0.00",
                    className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
                  })
                )
          ),
          B.category === "utilities" && B.totalBill && el("div", { className: "bg-emerald-50 text-emerald-800 p-3 rounded-lg text-xs font-medium flex justify-between items-center border border-emerald-100" },
            el("span", null, "Expensed Amount (" + B.expensePercentage + "% of $" + B.totalBill + "):"),
            el("span", { className: "font-bold text-sm" }, "$" + B.amount)
          ),

          // Description
          el("div", null,
            el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Description / Bill Name"),
            el("input", {
              type: "text",
              required: true,
              value: B.description,
              onChange: te => E({ ...B, description: te.target.value }),
              placeholder: "e.g. Studio Rent, Electric Bill, Canva Pro Subscription, Cotton Yarn",
              className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
            })
          ),

          // Category and Vendor
          el("div", { className: "grid grid-cols-2 gap-4" },
            el("div", null,
              el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Category"),
              el("select", {
                value: B.category,
                onChange: te => E({ ...B, category: te.target.value }),
                className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
              },
                K.map(cat => el("option", { key: cat.id, value: cat.id }, cat.label))
              )
            ),
            el("div", null,
              el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Vendor / Payee (Optional)"),
              el("input", {
                type: "text",
                value: B.vendor,
                onChange: te => E({ ...B, vendor: te.target.value }),
                placeholder: "e.g. Landlord, ConEdison, Adobe",
                className: "w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-stone-900"
              })
            )
          ),

          // RECURRING TICKER BOX & FREQUENCY SELECTOR
          el("div", { className: "bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-4 space-y-3" },
            el("label", { className: "flex items-start gap-3 cursor-pointer select-none" },
              el("input", {
                type: "checkbox",
                checked: B.isRecurring,
                onChange: te => E({ ...B, isRecurring: te.target.checked }),
                className: "mt-0.5 h-4 w-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              }),
              el("div", null,
                el("div", { className: "text-sm font-bold text-emerald-950 flex items-center gap-1.5" },
                  el(Ki, { size: 16, className: "text-emerald-700" }),
                  "Recurring Bill (Rent, Electric, Subscriptions, Utilities)"
                ),
                el("p", { className: "text-xs text-emerald-800/80 mt-0.5" },
                  "Tick this box to include in your live Studio Recurring Overhead Ticker and calculate monthly/annual burn rates."
                )
              )
            ),

            // Frequency Box (Monthly or Yearly)
            B.isRecurring && el("div", { className: "pt-3 border-t border-emerald-200/60 grid grid-cols-1 sm:grid-cols-2 gap-3" },
              el("div", null,
                el("label", { className: "block text-xs font-bold text-emerald-900 uppercase tracking-wider mb-1.5" },
                  "Billing Frequency"
                ),
                el("select", {
                  value: B.recurringInterval || "monthly",
                  onChange: te => E({ ...B, recurringInterval: te.target.value }),
                  className: "w-full px-3 py-2 bg-white border border-emerald-300 rounded-lg text-sm font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                },
                  el("option", { value: "monthly" }, "Monthly (Billed Every Month)"),
                  el("option", { value: "yearly" }, "Yearly (Billed Once a Year)")
                )
              ),
              el("div", null,
                el("label", { className: "block text-xs font-bold text-emerald-900 uppercase tracking-wider mb-1.5" },
                  "Calculated Impact"
                ),
                el("div", { className: "bg-white/90 border border-emerald-200 px-3 py-2 rounded-lg text-xs font-medium text-emerald-900 flex items-center h-[38px]" },
                  (() => {
                    const amt = parseFloat(B.amount || 0);
                    if (isNaN(amt) || amt <= 0) return "Enter amount above to see impact";
                    if (B.recurringInterval === "yearly") {
                      return "$" + (amt / 12).toFixed(2) + " / month equivalent";
                    }
                    return "$" + (amt * 12).toFixed(2) + " / year projected overhead";
                  })()
                )
              )
            )
          ),

          // Receipt Upload
          el("div", null,
            el("label", { className: "block text-xs font-bold text-stone-500 uppercase tracking-wider mb-1.5" }, "Receipt / Invoice"),
            B.receiptUrl
              ? el("div", { className: "flex items-center gap-3 bg-stone-50 p-3 rounded-lg border border-stone-200" },
                  el(N4, { className: "text-stone-400", size: 24 }),
                  el("div", { className: "flex-1 truncate" },
                    el("span", { className: "text-sm font-medium text-stone-700" }, "Receipt attached")
                  ),
                  el("button", {
                    type: "button",
                    onClick: () => E({ ...B, receiptUrl: "" }),
                    className: "text-xs font-bold text-rose-600 hover:text-rose-700 uppercase tracking-wider cursor-pointer"
                  }, "Remove")
                )
              : el("div", {
                  onClick: () => { var te; (te = S.current) == null ? void 0 : te.click(); },
                  className: "border-2 border-dashed border-stone-300 rounded-lg p-5 flex flex-col items-center justify-center cursor-pointer hover:bg-stone-50 transition-colors"
                },
                  el(xc, { className: "text-stone-400 mb-1.5", size: 22 }),
                  el("span", { className: "text-sm font-medium text-stone-600" }, "Click to attach & auto-fill receipt or bill"),
                  el("span", { className: "text-xs text-stone-400 mt-0.5" }, "Image or PDF (Max 10MB)"),
                  el("input", {
                    type: "file",
                    ref: S,
                    className: "hidden",
                    accept: "image/*,.pdf",
                    onChange: J
                  })
                )
          ),

          // Actions
          el("div", { className: "pt-4 flex justify-end gap-3 border-t border-stone-100" },
            el("button", {
              type: "button",
              onClick: X,
              className: "px-4 py-2 text-sm font-medium text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
            }, "Cancel"),
            el("button", {
              type: "submit",
              disabled: isParsing,
              className: "px-5 py-2 text-sm font-bold bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            }, N ? "Save Changes" : (B.isRecurring ? "Add Recurring Bill" : "Log Expense"))
          )
        )
      )
    )
  );
}