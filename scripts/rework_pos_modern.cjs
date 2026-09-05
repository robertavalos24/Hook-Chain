const fs = require('fs');

const bundlePath = './assets/index-DvHwwmCa.js';
let bundle = fs.readFileSync(bundlePath, 'utf8');

console.log("Reworking POS system with modern styling and market-specific inventory filtering...");

// Find the boundaries of function KP
const startPos = bundle.indexOf("function KP(");
if (startPos === -1) {
  console.error("function KP not found in bundle!");
  process.exit(1);
}

const endPos = bundle.indexOf("function Tse({", startPos);
if (endPos === -1) {
  console.error("End of function KP not found in bundle!");
  process.exit(1);
}

console.log("Original KP function length:", endPos - startPos);

// Define the modernized KP function
const modernKP = `function KP({onExit:n,onNavigate:e,selectedMarketId:s}){
  const{markets:a,updateMarket:i,recordSquareMarketSale:c,materials:u,recipes:p}=_r();
  const{currentColors:h}=Wo();
  const[b,N]=C.useState(()=>{
    var Wt,jt;
    if(s&&(s==="studio_direct"||a.some(At=>At.id===s)))return s;
    const Te=new Date().toISOString().split("T")[0],$e=a.find(At=>At.startDate===Te);
    return $e?$e.id:((Wt=a.filter(At=>At.status!=="completed"&&At.status!=="cancelled").sort((At,qe)=>new Date(At.startDate).getTime()-new Date(qe.startDate).getTime())[0])==null?void 0:Wt.id)||((jt=a[0])==null?void 0:jt.id)||"";
  });

  const g=C.useMemo(()=>{
    if(b==="studio_direct"){
      return{id:"studio_direct",name:"Studio & Direct Sales",location:"Private Studio / Direct Client",fee:0,grossRevenue:0,bagsSold:0,bagTargets:[],salesHistory:[]};
    }
    return a.find(Te=>Te.id===b)||a[0]||null;
  },[a,b]);

  const[B,E]=C.useState(!1);
  const[S,k]=C.useState("");
  const[filterTab,setFilterTab]=C.useState("all"); // "all" | "in_stock" | "low_stock"
  const[P,Q]=C.useState(null);
  const[X,J]=C.useState(1);
  const[Y,K]=C.useState(65);
  const[te,$]=C.useState("SQUARE_TAP");
  const[donationPurpose,setDonationPurpose]=C.useState("Bingo Prize / Raffle");
  const[activeTaxTicket,setActiveTaxTicket]=C.useState(null);
  const[A,O]=C.useState(null);
  const[L,W]=C.useState("");
  const[U,F]=C.useState("");
  const[Se,Ie]=C.useState(!1);
  const[be,Me]=C.useState("");
  const[Pe,fe]=C.useState(35);
  const[Ue,G]=C.useState(null);
  const[we,Ae]=C.useState(!1);

  const pt=(g==null?void 0:g.grossRevenue)||0;
  const nt=(g==null?void 0:g.bagsSold)||0;
  const Ne=(g==null?void 0:g.fee)||0;
  const Re=Math.max(0,pt-Ne);

  // INVENTORY FILTERING:
  // In Studio/Direct Sale: Show on-hand ready-made bags from inventory (perfect as is)
  // In Market Mode: ONLY allow bags made/assigned specifically for that market (g.bagTargets). Do not leak general ready-made bags!
  const ft=C.useMemo(()=>{
    if(b==="studio_direct"){
      return u.filter(Te=>Te.category==="Ready-Made Bags"||Te.unit==="bags"||["bag","strap","handle"].includes(Te.retailType||"")).map(Te=>({
        id:Te.id,
        name:Te.name,
        colorway:Te.colorHex||"Ready-Made",
        price:Fb(Te,p)||(typeof Te.retailSurcharge=="number"&&Te.retailSurcharge>0?Te.retailSurcharge:Te.retailPrice&&Number(Te.retailPrice)>0?Number(Te.retailPrice):Te.unitCost?Math.round(Number(Te.unitCost)*2.5):65),
        stock:Te.stock||0,
        imageUrl:Te.imageUrl||""
      }));
    }
    // Market Mode: ONLY bags specifically targeted/made for this market!
    if(!g||!g.bagTargets||g.bagTargets.length===0){
      return [];
    }
    return g.bagTargets.map(Te=>{
      const marketStock=typeof Te.completedQuantity==="number"?Te.completedQuantity:(Te.targetQuantity||0);
      return{
        id:Te.id,
        name:Te.bagName,
        colorway:Te.colorway||Te.colorwayOrNotes||"",
        price:Te.suggestedPrice&&Te.suggestedPrice!==65?Te.suggestedPrice:((p.find(Rc=>Rc.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim())?p.find(Rc=>Rc.name.toLowerCase().trim()===Te.bagName.toLowerCase().trim()).retailPrice:0)||Te.suggestedPrice||Te.estimatedPrice||65),
        stock:Math.max(0,marketStock),
        imageUrl:Te.imageUrl||""
      };
    });
  },[g,u,p,b]);

  const Ve=C.useMemo(()=>{
    let list=ft;
    if(filterTab==="in_stock"){
      list=list.filter(item=>item.stock>0);
    }else if(filterTab==="low_stock"){
      list=list.filter(item=>item.stock>0&&item.stock<=2);
    }
    if(!S.trim())return list;
    const query=S.toLowerCase();
    return list.filter(item=>item.name.toLowerCase().includes(query)||(item.colorway&&item.colorway.toLowerCase().includes(query)));
  },[ft,S,filterTab]);

  const yt=C.useMemo(()=>ft.reduce((total,item)=>total+(item.stock||0),0),[ft]);
  const inStockCount=C.useMemo(()=>ft.filter(item=>item.stock>0).length,[ft]);
  const lowStockCount=C.useMemo(()=>ft.filter(item=>item.stock>0&&item.stock<=2).length,[ft]);

  const rt=Te=>{
    Q({name:Te.name,price:Te.price,targetId:Te.id,imageUrl:Te.imageUrl,colorway:Te.colorway,stockAvailable:Te.stock});
    K(Te.price);
    J(1);
    O(null);
    W("");
    F("");
  };

  const xt=()=>{
    if(!(!g||!P)){
      Ae(!0);
      try{
        const isDon=te==="DONATION";
        const chargedAmt=isDon?0:Y*X;
        const fmvAmt=isDon?((P.price||Y||65)*X):0;
        const recip=L.trim()||(isDon?"Donation Recipient / Winner":void 0);
        const purp=donationPurpose||"Bingo Prize / Raffle";
        const noteText=isDon
          ? \`[TAX WRITE-OFF DONATION] Event: \${g.name}. Purpose: \${purp}. Recipient: \${recip}. Fair Market Value: $\${fmvAmt.toFixed(2)}. In-kind business donation ticket.\`
          : \`Recorded in POS at \${g.name}\`;
        const Te=c({marketId:g.id,bagName:P.name,amount:chargedAmt,quantity:X,tenderType:te,customerName:recip,customerEmail:U.trim()||void 0,note:noteText});
        if(isDon){
          setActiveTaxTicket({
            ticketId:\`DON-\${Date.now().toString().slice(-6)}\`,
            marketName:g.name,
            date:new Date().toISOString(),
            bagName:P.name,
            colorway:P.colorway||"",
            quantity:X,
            amountPaid:0,
            fairMarketValue:fmvAmt,
            recipient:recip,
            purpose:purp,
            email:U.trim()||"",
            imageUrl:P.imageUrl||""
          });
        }
        Q(null);
        O(null);
        G({
          type:"success",
          message:isDon?\`✓ In-Kind Donation Ticket Created: \${X}x \${P.name} ($0.00)\`:\`✓ Sale Recorded: \${X}x \${P.name} ($\${(Y*X).toFixed(2)})\`,
          sub:isDon?\`Fair Market Value: $\${fmvAmt.toFixed(2)} recorded for tax records.\`:(Te.deductedBag?\`Inventory updated: "\${Te.deductedBag.name}" stock reduced to \${Te.deductedBag.newStock}.\`:"Sale logged in Hook & Chain register.")
        });
        setTimeout(()=>G(null),6000);
      }catch(Te){
        alert("Error recording sale: "+((Te==null?void 0:Te.message)||"Unknown error"));
      }finally{
        Ae(!1);
      }
    }
  };

  const lt=()=>{
    if(!(!g||!be.trim())){
      Ae(!0);
      try{
        const Te=c({marketId:g.id,bagName:be.trim(),amount:Pe,quantity:1,tenderType:te,customerName:L.trim()||void 0,customerEmail:U.trim()||void 0,note:\`Custom POS Sale: \${be.trim()}\`});
        Ie(!1);
        Me("");
        G({type:"success",message:\`✓ Recorded Sale: "\${be.trim()}" ($\${Pe.toFixed(2)})\`,sub:"Added to register gross sales."});
        setTimeout(()=>G(null),5000);
      }catch(Te){
        alert("Error recording custom sale: "+((Te==null?void 0:Te.message)||"Unknown error"));
      }finally{
        Ae(!1);
      }
    }
  };

  const Dt=Te=>{
    if(!g||!g.salesHistory)return;
    const $e=g.salesHistory.find(At=>At.id===Te);
    if(!$e||!confirm(\`Undo sale of "\${$e.bagName}" ($\${$e.amount.toFixed(2)})? This will reverse today's revenue.\`))return;
    const ms=g.salesHistory.filter(At=>At.id!==Te);
    const Wt=Math.max(0,(g.grossRevenue||0)-$e.amount);
    const jt=Math.max(0,(g.bagsSold||0)-($e.quantity||1));
    i(g.id,{salesHistory:ms,grossRevenue:Wt,bagsSold:jt});
    G({type:"info",message:\`Sale reversed: -$\${$e.amount.toFixed(2)}\`,sub:"Register revenue updated"});
    setTimeout(()=>G(null),4000);
  };

  const bt=Y*X;
  const Ft=A!==null?Math.max(0,A-bt):0;

  return C.createElement(C.Fragment,null,
    t.jsxDEV("div",{className:\`min-h-screen transition-colors duration-200 \${B?"bg-amber-50/60 text-stone-950 font-sans":"bg-[#f8f7f5] text-stone-900 font-sans"}\`,children:[
      // Modern Top Bar
      t.jsxDEV("header",{className:"sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-2xs px-4 sm:px-6 py-3",children:
        t.jsxDEV("div",{className:"max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3",children:[
          // Left section: Exit + Brand & Mode Badge + Market Dropdown
          t.jsxDEV("div",{className:"flex items-center gap-3",children:[
            n&&t.jsxDEV("button",{onClick:n,className:"flex items-center gap-1.5 px-3 py-2 rounded-xl text-stone-700 bg-stone-100 hover:bg-stone-200 text-xs font-semibold transition-colors cursor-pointer border border-stone-200/60 shadow-2xs",title:"Return to Market Planning",children:[
              t.jsxDEV(Tw,{size:15}),
              t.jsxDEV("span",{className:"hidden sm:inline font-medium",children:"Planning"})
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{className:"flex items-center gap-2.5",children:[
              t.jsxDEV("div",{className:\`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs \${b==="studio_direct"?"bg-amber-800 text-amber-50":"bg-stone-900 text-white"}\`,children:
                b==="studio_direct"?t.jsxDEV("span",{className:"text-lg",children:"✨"}):t.jsxDEV(wm,{size:19})
              },void 0,!1,{},this),
              t.jsxDEV("div",{children:[
                t.jsxDEV("div",{className:"flex items-center gap-2",children:[
                  t.jsxDEV("span",{className:\`flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded-full border shadow-2xs \${b==="studio_direct"?"bg-amber-50 text-amber-900 border-amber-300":"bg-emerald-50 text-emerald-900 border-emerald-300"}\`,children:[
                    t.jsxDEV("span",{className:\`w-2 h-2 rounded-full \${b==="studio_direct"?"bg-amber-600":"bg-emerald-600 animate-pulse"}\`},void 0,!1,{},this),
                    b==="studio_direct"?"Studio / Direct POS":"Live Market Register"
                  ]},void 0,!0,{},this),
                  (g==null?void 0:g.boothNumber)&&t.jsxDEV("span",{className:"text-[11px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200",children:\`Booth #\${g.boothNumber}\`},void 0,!1,{},this)
                ]},void 0,!0,{},this),
                a.length>1?t.jsxDEV("div",{className:"relative mt-0.5 flex items-center",children:
                  t.jsxDEV("select",{value:b,onChange:Te=>N(Te.target.value),className:"text-base sm:text-lg font-serif font-bold text-stone-900 bg-transparent pr-7 cursor-pointer outline-none hover:text-amber-800 transition-colors font-medium",children:[
                    t.jsxDEV("option",{value:"studio_direct",children:"✨ Studio / Direct Sale (On-Hand Ready-Made)"},"studio_direct",!1,{},this),
                    ...a.map(Te=>t.jsxDEV("option",{value:Te.id,children:[Te.name," (",new Date(Te.startDate+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}),")"]},Te.id,!0,{},this))
                  ]},void 0,!1,{},this)
                },void 0,!1,{},this):t.jsxDEV("h1",{className:"text-base sm:text-lg font-serif font-bold text-stone-900 mt-0.5 leading-tight",children:(g==null?void 0:g.name)||"Hook & Chain Register"},void 0,!1,{},this)
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),

          // Center/Right: Segmented Mode Toggle + Action Buttons
          t.jsxDEV("div",{className:"flex items-center gap-2",children:[
            // Modern Segmented Mode Toggle
            t.jsxDEV("div",{className:"flex items-center bg-stone-100/90 p-1 rounded-2xl border border-stone-200/90 shadow-2xs",children:[
              t.jsxDEV("button",{type:"button",onClick:()=>{if(b==="studio_direct"){const fId=a[0]?a[0].id:"";N(fId);}},className:\`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 \${b!=="studio_direct"?"bg-white text-stone-900 shadow-xs border border-stone-200/60":"text-stone-500 hover:text-stone-800"}\`,children:[
                t.jsxDEV("span",{children:"🎪"}),
                t.jsxDEV("span",{className:"hidden sm:inline",children:"Market Mode"})
              ]},void 0,!0,{},this),
              t.jsxDEV("button",{type:"button",onClick:()=>N("studio_direct"),className:\`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 \${b==="studio_direct"?"bg-amber-800 text-white shadow-xs":"text-stone-500 hover:text-stone-800"}\`,children:[
                t.jsxDEV("span",{children:"✨"}),
                t.jsxDEV("span",{className:"hidden sm:inline",children:"Studio / Direct Sale"})
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this),

            // Sunlight Mode Toggle
            t.jsxDEV("button",{onClick:()=>E(!B),className:\`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border \${B?"bg-amber-100 border-amber-300 text-amber-900 shadow-2xs":"bg-white border-stone-200 text-stone-600 hover:bg-stone-50"}\`,title:"High contrast for bright sunlight",children:[
              t.jsxDEV(Y1,{size:15,className:B?"text-amber-600":"text-stone-400"}),
              t.jsxDEV("span",{className:"hidden md:inline",children:B?"High Sun":"Sunlight"})
            ]},void 0,!0,{},this),

            // Custom Sale Button
            t.jsxDEV("button",{onClick:()=>Ie(!0),className:"flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white transition-all cursor-pointer shadow-xs active:scale-95",children:[
              t.jsxDEV(qr,{size:14}),
              t.jsxDEV("span",{children:"Custom Sale"})
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this)
        ]},void 0,!0,{},this)
      },void 0,!1,{},this),

      // Main Admin Layout
      t.jsxDEV("main",{className:"max-w-7xl mx-auto p-4 sm:p-6 space-y-6",children:[
        // Notifications Banner
        Ue&&t.jsxDEV("div",{className:\`p-4 rounded-2xl border text-sm shadow-xs transition-all animate-fadeIn flex items-center justify-between gap-3 \${Ue.type==="success"?"bg-emerald-50 border-emerald-200 text-emerald-950":"bg-blue-50 border-blue-200 text-blue-950"}\`,children:[
          t.jsxDEV("div",{className:"flex items-center gap-2.5",children:[
            t.jsxDEV(rn,{size:20,className:"text-emerald-700 shrink-0"}),
            t.jsxDEV("div",{children:[
              t.jsxDEV("p",{className:"font-bold text-sm",children:Ue.message}),
              Ue.sub&&t.jsxDEV("p",{className:"text-xs text-stone-600 mt-0.5",children:Ue.sub})
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),
          t.jsxDEV("button",{onClick:()=>G(null),className:"text-stone-400 hover:text-stone-700 p-1 cursor-pointer",children:t.jsxDEV(on,{size:16})},void 0,!1,{},this)
        ]},void 0,!0,{},this),

        // Modern 4-Card Executive KPI Deck
        t.jsxDEV("section",{className:"grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4",children:[
          // Metric 1: Gross Sales
          t.jsxDEV("div",{className:"bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs hover:shadow-xs transition-all",children:[
            t.jsxDEV("div",{className:"flex items-center justify-between text-stone-500 mb-1.5",children:[
              t.jsxDEV("span",{className:"text-[11px] font-bold uppercase tracking-wider text-stone-500",children:"Gross Revenue"},void 0,!1,{},this),
              t.jsxDEV("div",{className:"w-7 h-7 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center",children:t.jsxDEV(mc,{size:16})},void 0,!1,{},this)
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{className:"text-3xl sm:text-4xl font-serif font-bold text-emerald-900 tracking-tight",children:[\"$\",pt.toFixed(2)]},void 0,!0,{},this),
            t.jsxDEV("p",{className:"text-[11px] text-stone-500 mt-1",children:b==="studio_direct"?"Private direct client revenue":"Logged at current market event"},void 0,!1,{},this)
          ]},void 0,!0,{},this),

          // Metric 2: Bags Sold
          t.jsxDEV("div",{className:"bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs hover:shadow-xs transition-all",children:[
            t.jsxDEV("div",{className:"flex items-center justify-between text-stone-500 mb-1.5",children:[
              t.jsxDEV("span",{className:"text-[11px] font-bold uppercase tracking-wider text-stone-500",children:"Units Sold"},void 0,!1,{},this),
              t.jsxDEV("div",{className:"w-7 h-7 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center",children:t.jsxDEV($s,{size:16})},void 0,!1,{},this)
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{className:"text-3xl sm:text-4xl font-serif font-bold text-stone-900 tracking-tight",children:[nt," ",t.jsxDEV("span",{className:"text-base font-sans font-normal text-stone-400",children:"bags"})]},void 0,!0,{},this),
            t.jsxDEV("p",{className:"text-[11px] text-stone-500 mt-1",children:yt>0?\`\${yt} pieces ready on table\`:"Catalog logged"},void 0,!1,{},this)
          ]},void 0,!0,{},this),

          // Metric 3: Net Profit
          t.jsxDEV("div",{className:"bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs hover:shadow-xs transition-all",children:[
            t.jsxDEV("div",{className:"flex items-center justify-between text-stone-500 mb-1.5",children:[
              t.jsxDEV("span",{className:"text-[11px] font-bold uppercase tracking-wider text-stone-500",children:"Net Profit"},void 0,!1,{},this),
              t.jsxDEV("div",{className:"w-7 h-7 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center",children:t.jsxDEV(Ci,{size:16})},void 0,!1,{},this)
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{className:"text-3xl sm:text-4xl font-serif font-bold text-purple-950 tracking-tight",children:[\"$\",Re.toFixed(2)]},void 0,!0,{},this),
            t.jsxDEV("p",{className:"text-[11px] text-stone-500 mt-1",children:Ne>0?\`After $\${Ne} booth fee\`:"Zero booth expense"},void 0,!1,{},this)
          ]},void 0,!0,{},this),

          // Metric 4: Active Inventory
          t.jsxDEV("div",{className:"bg-white p-5 rounded-2xl border border-stone-200/90 shadow-2xs hover:shadow-xs transition-all",children:[
            t.jsxDEV("div",{className:"flex items-center justify-between text-stone-500 mb-1.5",children:[
              t.jsxDEV("span",{className:"text-[11px] font-bold uppercase tracking-wider text-stone-500",children:b==="studio_direct"?"On-Hand Stock":"Booth Inventory"},void 0,!1,{},this),
              t.jsxDEV("div",{className:"w-7 h-7 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center",children:t.jsxDEV(Ei,{size:16})},void 0,!1,{},this)
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{className:"text-3xl sm:text-4xl font-serif font-bold text-stone-900 tracking-tight",children:[yt," ",t.jsxDEV("span",{className:"text-base font-sans font-normal text-stone-400",children:"ready"})]},void 0,!0,{},this),
            t.jsxDEV("p",{className:"text-[11px] text-stone-500 mt-1",children:b==="studio_direct"?"Ready-made bags on hand":"Crafted specifically for this booth"},void 0,!1,{},this)
          ]},void 0,!0,{},this)
        ]},void 0,!0,{},this),

        // Modern Catalog Section with Search & Filter Tabs
        t.jsxDEV("section",{className:"space-y-4",children:[
          // Control Bar: Title + Filter Pills + Search Input
          t.jsxDEV("div",{className:"bg-white p-4 rounded-2xl border border-stone-200/90 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3",children:[
            t.jsxDEV("div",{className:"flex flex-wrap items-center gap-3",children:[
              t.jsxDEV("div",{children:[
                t.jsxDEV("h2",{className:"text-lg font-serif font-bold text-stone-900 flex items-center gap-2",children:[
                  t.jsxDEV("span",{children:b==="studio_direct"?"Studio Ready-Made Catalog":"Market Booth Catalog"}),
                  t.jsxDEV("span",{className:"text-xs font-sans font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200/60",children:\`\${Ve.length} styles\`})
                ]},void 0,!0,{},this),
                t.jsxDEV("p",{className:"text-xs text-stone-500 mt-0.5",children:b==="studio_direct"?"Selling from studio ready-made inventory on hand. 1-tap ring-up.":\`Showing only bags made specifically for \${g?.name || "this market"}. 1-tap ring-up.\`},void 0,!1,{},this)
              ]},void 0,!0,{},this),
              // Filter chips
              t.jsxDEV("div",{className:"flex items-center gap-1.5 pl-2 sm:border-l sm:border-stone-200",children:[
                t.jsxDEV("button",{type:"button",onClick:()=>setFilterTab("all"),className:\`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer \${filterTab==="all"?"bg-stone-900 text-white shadow-2xs":"bg-stone-100 text-stone-600 hover:bg-stone-200"}\`,children:\`All (\${ft.length})\`},void 0,!0,{},this),
                t.jsxDEV("button",{type:"button",onClick:()=>setFilterTab("in_stock"),className:\`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer \${filterTab==="in_stock"?"bg-emerald-800 text-white shadow-2xs":"bg-stone-100 text-stone-600 hover:bg-stone-200"}\`,children:\`In Stock (\${inStockCount})\`},void 0,!0,{},this),
                lowStockCount>0&&t.jsxDEV("button",{type:"button",onClick:()=>setFilterTab("low_stock"),className:\`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer \${filterTab==="low_stock"?"bg-amber-800 text-white shadow-2xs":"bg-amber-50 text-amber-900 border border-amber-200/60 hover:bg-amber-100"}\`,children:\`Low Stock (\${lowStockCount})\`},void 0,!0,{},this)
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this),

            // Search Bar
            t.jsxDEV("div",{className:"relative w-full md:w-72",children:[
              t.jsxDEV(Qo,{size:16,className:"absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"}),
              t.jsxDEV("input",{type:"text",placeholder:"Search by bag name, color...",value:S,onChange:Te=>k(Te.target.value),className:"w-full text-xs bg-stone-50 border border-stone-200 rounded-xl pl-9 pr-8 py-2.5 outline-none focus:border-amber-700 focus:bg-white text-stone-900 font-medium transition-all"}),
              S&&t.jsxDEV("button",{type:"button",onClick:()=>k(""),className:"absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-0.5 cursor-pointer text-xs",children:"✕"},void 0,!1,{},this)
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),

          // Product Cards Grid
          t.jsxDEV("div",{className:"grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4",children:
            Ve.length===0?t.jsxDEV("div",{className:"col-span-full bg-white p-12 rounded-3xl border border-dashed border-stone-300 text-center space-y-3 shadow-2xs",children:[
              t.jsxDEV("div",{className:"w-14 h-14 rounded-2xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center mx-auto text-2xl shadow-2xs",children:b==="studio_direct"?"✨":"🎪"},void 0,!1,{},this),
              t.jsxDEV("h3",{className:"font-serif text-lg font-bold text-stone-900",children:b==="studio_direct"?"No Ready-Made Bags in Studio Inventory":"No Bags Made Specifically for this Market"},void 0,!1,{},this),
              t.jsxDEV("p",{className:"text-xs text-stone-500 max-w-md mx-auto leading-relaxed",children:
                b==="studio_direct"
                  ?"All ready-made inventory has been sold or none exists in Materials & Inventory. Handcrafted pieces can be added in the Inventory manager or sold via Custom Sale."
                  :\`In Market Mode, only bags crafted specifically for "\${g?.name || "this market"}" appear here. No targets with completed quantity have been assigned yet. Switch to Studio / Direct Sale to sell general on-hand inventory, or assign bag targets in Market Planning.\`
              },void 0,!1,{},this),
              b!=="studio_direct"&&t.jsxDEV("div",{className:"pt-2 flex items-center justify-center gap-2",children:[
                t.jsxDEV("button",{type:"button",onClick:()=>N("studio_direct"),className:"px-4 py-2.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold transition-all shadow-xs inline-flex items-center gap-1.5 cursor-pointer active:scale-95",children:[
                  t.jsxDEV("span",{children:"✨"}),
                  t.jsxDEV("span",{children:"Switch to Studio / Direct Sale"})
                ]},void 0,!0,{},this),
                n&&t.jsxDEV("button",{type:"button",onClick:n,className:"px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-all border border-stone-200 cursor-pointer",children:"Go to Market Planning"},void 0,!1,{},this)
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this):
            Ve.map(Te=>{
              const isOutOfStock=Te.stock<=0;
              return t.jsxDEV("div",{
                className:\`bg-white rounded-2xl border p-4 shadow-2xs transition-all duration-200 flex flex-col justify-between group hover:shadow-md hover:border-amber-700/70 active:scale-[0.99] min-h-[175px] \${isOutOfStock?"border-stone-200 bg-stone-50/60 opacity-80":"border-stone-200/90"}\`,
                children:[
                  // Top section: thumbnail + info + status badge
                  t.jsxDEV("div",{className:"flex items-start gap-3",children:[
                    // Bag image / monogram
                    t.jsxDEV("div",{className:"relative w-20 h-20 rounded-xl overflow-hidden border border-stone-200 shrink-0 shadow-2xs bg-stone-100",children:[
                      Te.imageUrl?t.jsxDEV("img",{src:Te.imageUrl,alt:Te.name,className:"w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"}):t.jsxDEV("div",{className:"w-full h-full bg-gradient-to-br from-amber-100 to-amber-200 text-amber-900 flex items-center justify-center font-serif font-bold text-2xl",children:Te.name.charAt(0)}),
                      // Stock pill overlay
                      t.jsxDEV("div",{className:\`absolute bottom-1 right-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow-xs backdrop-blur-xs \${Te.stock>2?"bg-emerald-600/90 text-white":Te.stock>0?"bg-amber-600/90 text-white":"bg-stone-700/90 text-white"}\`,children:
                        Te.stock>0?\`\${Te.stock} on table\`:"0 stock"
                      },void 0,!1,{},this)
                    ]},void 0,!0,{},this),

                    // Information details
                    t.jsxDEV("div",{className:"flex-1 min-w-0",children:[
                      t.jsxDEV("h3",{className:"font-serif font-bold text-stone-900 text-base leading-snug truncate group-hover:text-amber-900 transition-colors",children:Te.name}),
                      Te.colorway&&t.jsxDEV("span",{className:"inline-block text-[11px] font-medium text-stone-500 truncate mt-0.5 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200/60",children:Te.colorway}),
                      t.jsxDEV("div",{className:"mt-2 flex items-center justify-between",children:[
                        t.jsxDEV("span",{className:"text-lg font-bold text-stone-950 font-serif tracking-tight",children:[\"$\",Te.price]}),
                        t.jsxDEV("span",{className:\`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full \${Te.stock>2?"text-emerald-700 bg-emerald-50 border border-emerald-200":Te.stock>0?"text-amber-700 bg-amber-50 border border-amber-200":"text-stone-500 bg-stone-100 border border-stone-200"}\`,children:
                          Te.stock>0?"Ready to Sell":"Sold Out"
                        })
                      ]},void 0,!0,{},this)
                    ]},void 0,!0,{},this)
                  ]},void 0,!0,{},this),

                  // Bottom Action Bar: Care QR + Tap to Ring Up Button
                  t.jsxDEV("div",{className:"mt-3.5 pt-3 border-t border-stone-100 flex items-center justify-between gap-2",children:[
                    t.jsxDEV("button",{
                      type:"button",
                      onClick:(e)=>{e.stopPropagation();if(window.__openBagQR){window.__openBagQR({id:Te.id,name:Te.name,price:Te.price,colorway:Te.colorway,imageUrl:Te.imageUrl});}},
                      className:"inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs border border-stone-200/80 transition-colors cursor-pointer shadow-2xs",
                      title:"Customer Digital Care Guide & Bag QR Tag",
                      children:[
                        t.jsxDEV(QrSvgIcon,{size:13}),
                        t.jsxDEV("span",{className:"hidden sm:inline",children:"Care QR"})
                      ]
                    },void 0,!0,{},this),

                    t.jsxDEV("button",{
                      type:"button",
                      onClick:()=>rt(Te),
                      className:"flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer",
                      children:[
                        t.jsxDEV(Ci,{size:13,className:"text-amber-300"}),
                        t.jsxDEV("span",{children:[\"Ring Up $\",Te.price]})
                      ]
                    },void 0,!0,{},this)
                  ]},void 0,!0,{},this)
                ]
              },Te.id,!0,{},this);
            })
          },void 0,!1,{},this)
        ]},void 0,!0,{},this),

        // Modern Transaction Activity Log Section
        (g==null?void 0:g.salesHistory)&&g.salesHistory.length>0&&t.jsxDEV("section",{className:"bg-white rounded-3xl border border-stone-200/90 shadow-2xs p-5 sm:p-6 space-y-4",children:[
          t.jsxDEV("div",{className:"flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100",children:[
            t.jsxDEV("div",{children:[
              t.jsxDEV("h3",{className:"font-serif font-bold text-stone-900 text-base sm:text-lg flex items-center gap-2",children:[
                t.jsxDEV(Yh,{size:18,className:"text-amber-800"}),
                t.jsxDEV("span",{children:[\"Today's Register Transactions (\",g.salesHistory.length,\")\"]})
              ]},void 0,!0,{},this),
              t.jsxDEV("p",{className:"text-xs text-stone-500 mt-0.5",children:"Chronological live ledger. Use 'Undo' to reverse a mistaken scan or entry."})
            ]},void 0,!0,{},this),
            t.jsxDEV("span",{className:"text-xs font-bold text-emerald-900 bg-emerald-100/80 px-3 py-1.5 rounded-xl border border-emerald-200 shadow-2xs",children:[\"Total Collected: $\",pt.toFixed(2)]})
          ]},void 0,!0,{},this),

          t.jsxDEV("div",{className:"divide-y divide-stone-100 max-h-72 overflow-y-auto pr-1",children:
            g.salesHistory.slice().reverse().map(Te=>{
              var $e;
              const isDonation=Te.tenderType==="DONATION";
              return t.jsxDEV("div",{className:"py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-stone-50/70 px-2 rounded-xl transition-colors",children:[
                t.jsxDEV("div",{className:"flex items-center gap-3",children:[
                  t.jsxDEV("div",{className:\`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border \${isDonation?"bg-rose-50 text-rose-700 border-rose-200":Te.tenderType==="CASH"?"bg-emerald-50 text-emerald-700 border-emerald-200":Te.tenderType==="SQUARE_TAP"?"bg-purple-50 text-purple-700 border-purple-200":"bg-blue-50 text-blue-700 border-blue-200"}\`,children:
                    isDonation?t.jsxDEV("span",{className:"text-base",children:"🎁"}):Te.tenderType==="CASH"?t.jsxDEV(mc,{size:16}):Te.tenderType==="SQUARE_TAP"?t.jsxDEV($1,{size:16}):t.jsxDEV(Rb,{size:16})
                  },void 0,!1,{},this),
                  t.jsxDEV("div",{children:[
                    t.jsxDEV("span",{className:"font-bold text-stone-900 text-sm",children:Te.bagName}),
                    t.jsxDEV("div",{className:"text-[11px] text-stone-500 mt-0.5 flex flex-wrap items-center gap-2",children:[
                      t.jsxDEV("span",{className:"font-mono",children:new Date(Te.timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}),
                      t.jsxDEV("span",{children:"•"}),
                      t.jsxDEV("span",{className:"font-medium",children:isDonation?"🎁 Tax Write-Off Donation ($0)":Te.tenderType==="SQUARE_TAP"?"Square Tap to Pay":Te.tenderType==="CASH"?"Cash":($e=Te.tenderType)==null?void 0:$e.toLowerCase()}),
                      Te.customerName&&t.jsxDEV("span",{children:[\"• \",Te.customerName]})
                    ]},void 0,!0,{},this)
                  ]},void 0,!0,{},this)
                ]},void 0,!0,{},this),

                t.jsxDEV("div",{className:"flex items-center gap-3",children:[
                  isDonation&&t.jsxDEV("button",{
                    type:"button",
                    onClick:()=>setActiveTaxTicket({
                      ticketId:Te.id||("DON-"+Date.now().toString().slice(-6)),
                      marketName:(g==null?void 0:g.name)||"Market / Event",
                      date:Te.timestamp,
                      bagName:Te.bagName,
                      quantity:Te.quantity||1,
                      amountPaid:0,
                      fairMarketValue:(()=>{const m=(Te.note||"").match(/Fair Market Value: \\$([0-9.]+)/);return m?parseFloat(m[1]):65;})(),
                      recipient:Te.customerName||"Donation Recipient",
                      purpose:(()=>{const m=(Te.note||"").match(/Purpose: ([^.]+)\\./);return m?m[1]:"Bingo Prize / Giveaway";})(),
                      note:Te.note||""
                    }),
                    className:"text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded-xl flex items-center gap-1 cursor-pointer transition-colors shadow-2xs",
                    children:"📄 Tax Ticket"
                  }),
                  t.jsxDEV("span",{className:\`font-bold font-serif \${isDonation?"text-xs text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200":"text-sm text-emerald-800"}\`,children:
                    isDonation?"$0.00 (Donated)":[\"$\",Te.amount.toFixed(2)]
                  }),
                  t.jsxDEV("button",{onClick:()=>Dt(Te.id),className:"text-xs text-stone-400 hover:text-rose-600 transition-colors p-1.5 rounded-lg hover:bg-stone-100 cursor-pointer",title:"Undo this transaction",children:"Undo"})
                ]},void 0,!0,{},this)
              ]},Te.id,!0,{},this);
            })
          },void 0,!1,{},this)
        ]},void 0,!0,{},this)
      ]},void 0,!0,{},this),

      // Modern Checkout Modal (P !== null)
      P&&t.jsxDEV("div",{className:"fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fadeIn",children:
        t.jsxDEV("div",{className:"bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 border border-stone-200 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto",children:[
          // Modal Header
          t.jsxDEV("div",{className:"flex items-start justify-between border-b border-stone-100 pb-4",children:[
            t.jsxDEV("div",{className:"flex items-center gap-3",children:[
              P.imageUrl?t.jsxDEV("img",{src:P.imageUrl,alt:"",className:"w-14 h-14 rounded-2xl object-cover border border-stone-200 shadow-xs"}):t.jsxDEV("div",{className:"w-14 h-14 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center font-serif font-bold text-xl border border-amber-200 shadow-xs",children:P.name.charAt(0)}),
              t.jsxDEV("div",{children:[
                t.jsxDEV("h3",{className:"font-serif text-xl font-bold text-stone-900 leading-tight",children:P.name}),
                P.colorway&&t.jsxDEV("p",{className:"text-xs text-stone-500 mt-0.5",children:P.colorway})
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{className:"flex items-center gap-2",children:[
              t.jsxDEV("button",{type:"button",onClick:()=>{window.__openBagQR&&window.__openBagQR({id:P.targetId,name:P.name,price:Y,colorway:P.colorway,imageUrl:P.imageUrl})},className:"inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs border border-stone-200 transition-colors cursor-pointer shadow-2xs",title:"Customer Care Guide QR Code",children:[t.jsxDEV(QrSvgIcon,{size:13}),t.jsxDEV("span",{children:"Care QR"})]},void 0,!0,{},this),
              t.jsxDEV("button",{onClick:()=>Q(null),className:"w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center text-sm cursor-pointer",children:"✕"})
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),

          // Price and Quantity Row
          t.jsxDEV("div",{className:"grid grid-cols-2 gap-3 bg-stone-50 p-3.5 rounded-2xl border border-stone-200/80",children:[
            t.jsxDEV("div",{children:[
              t.jsxDEV("label",{className:"block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1",children:"Unit Price ($)"}),
              t.jsxDEV("input",{type:"number",step:"0.5",value:Y,onChange:Te=>K(Number(Te.target.value)),className:"w-full text-lg font-bold text-stone-900 bg-white border border-stone-200 rounded-xl px-3 py-1.5 outline-none focus:border-amber-700 font-serif"})
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{children:[
              t.jsxDEV("label",{className:"block text-[11px] font-bold text-stone-500 uppercase tracking-wider mb-1",children:"Quantity"}),
              t.jsxDEV("div",{className:"flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl p-1",children:[
                t.jsxDEV("button",{type:"button",onClick:()=>J(Math.max(1,X-1)),className:"w-8 h-8 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center font-bold text-sm cursor-pointer hover:bg-stone-200",children:"-"},void 0,!1,{},this),
                t.jsxDEV("span",{className:"flex-1 text-center font-bold text-stone-900 font-mono text-base",children:X},void 0,!1,{},this),
                t.jsxDEV("button",{type:"button",onClick:()=>J(X+1),className:"w-8 h-8 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center font-bold text-sm cursor-pointer hover:bg-stone-200",children:"+"},void 0,!1,{},this)
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),

          // Quick Discount Bar
          C.createElement("div",{className:"flex flex-wrap items-center gap-1.5 pt-0.5"},
            C.createElement("span",{className:"text-[10px] font-bold text-stone-400 uppercase tracking-wider mr-1"},"Quick Discount:"),
            C.createElement("button",{type:"button",onClick:()=>K(Math.round(P.price*0.9)),className:"px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"},"10% OFF"),
            C.createElement("button",{type:"button",onClick:()=>K(Math.round(P.price*0.85)),className:"px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"},"15% OFF"),
            C.createElement("button",{type:"button",onClick:()=>K(Math.max(0,P.price-10)),className:"px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors cursor-pointer"},"-$10"),
            C.createElement("button",{type:"button",onClick:()=>K(P.price),className:"px-2.5 py-1 text-[11px] font-medium rounded-lg bg-stone-50 hover:bg-stone-100 text-stone-500 border border-stone-200 transition-colors cursor-pointer"},"Reset")
          ),

          // Payment Tender Selector
          t.jsxDEV("div",{children:[
            t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2",children:"Payment Tender Method"}),
            t.jsxDEV("div",{className:"grid grid-cols-2 sm:grid-cols-4 gap-2",children:[
              t.jsxDEV("button",{type:"button",onClick:()=>{$("SQUARE_TAP"),O(null),P&&K(P.price)},className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 \${te==="SQUARE_TAP"?"bg-purple-50 border-purple-500 text-purple-950 ring-2 ring-purple-400 font-bold shadow-xs":"bg-white border-stone-200 text-stone-600 hover:bg-stone-50"}\`,children:[
                t.jsxDEV($1,{size:18,className:te==="SQUARE_TAP"?"text-purple-700":"text-stone-400"}),
                t.jsxDEV("span",{className:"text-xs",children:"Square / Tap"})
              ]},void 0,!0,{},this),
              t.jsxDEV("button",{type:"button",onClick:()=>$("CASH"),className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 \${te==="CASH"?"bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-400 font-bold shadow-xs":"bg-white border-stone-200 text-stone-600 hover:bg-stone-50"}\`,children:[
                t.jsxDEV(mc,{size:18,className:te==="CASH"?"text-emerald-700":"text-stone-400"}),
                t.jsxDEV("span",{className:"text-xs",children:"Cash"})
              ]},void 0,!0,{},this),
              t.jsxDEV("button",{type:"button",onClick:()=>{$("CARD"),O(null),P&&K(P.price)},className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 \${te==="CARD"?"bg-blue-50 border-blue-500 text-blue-950 ring-2 ring-blue-400 font-bold shadow-xs":"bg-white border-stone-200 text-stone-600 hover:bg-stone-50"}\`,children:[
                t.jsxDEV(Rb,{size:18,className:te==="CARD"?"text-blue-700":"text-stone-400"}),
                t.jsxDEV("span",{className:"text-xs",children:"Card / Venmo"})
              ]},void 0,!0,{},this),
              t.jsxDEV("button",{type:"button",onClick:()=>{$("DONATION"),O(null),K(0)},className:\`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 \${te==="DONATION"?"bg-rose-50 border-rose-500 text-rose-950 ring-2 ring-rose-400 font-bold shadow-xs":"bg-white border-stone-200 text-stone-600 hover:bg-stone-50"}\`,children:[
                t.jsxDEV("span",{className:"text-lg leading-none",children:"🎁"}),
                t.jsxDEV("span",{className:"text-xs font-semibold",children:"Tax Donation"})
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),

          // Cash Tendered & Change Calculator (When Cash Selected)
          te==="CASH"&&C.createElement("div",{className:"bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 space-y-3"},
            C.createElement("div",{className:"flex items-center justify-between text-xs font-bold text-emerald-950"},
              C.createElement("span",{className:"flex items-center gap-1.5"},"💵 Cash Tendered & Change Calculator"),
              C.createElement("span",{className:"font-mono text-emerald-800 text-sm font-bold"},\`Total Due: $\${(Y*X).toFixed(2)}\`)
            ),
            C.createElement("div",{className:"flex flex-wrap items-center gap-1.5"},
              C.createElement("button",{type:"button",onClick:()=>O(Y*X),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-300 shadow-2xs cursor-pointer"},\`Exact ($\${(Y*X).toFixed(2)})\`),
              C.createElement("button",{type:"button",onClick:()=>O(20),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-300 shadow-2xs cursor-pointer"},"$20"),
              C.createElement("button",{type:"button",onClick:()=>O(40),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-300 shadow-2xs cursor-pointer"},"$40"),
              C.createElement("button",{type:"button",onClick:()=>O(50),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-300 shadow-2xs cursor-pointer"},"$50"),
              C.createElement("button",{type:"button",onClick:()=>O(100),className:"px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-emerald-100 text-stone-800 border border-emerald-300 shadow-2xs cursor-pointer"},"$100")
            ),
            C.createElement("div",{className:"flex items-center gap-2"},
              C.createElement("span",{className:"text-stone-500 font-bold"},"$"),
              C.createElement("input",{type:"number",step:"0.01",placeholder:(Y*X).toFixed(2),value:A||"",onChange:Te=>O(Number(Te.target.value)||null),className:"w-full px-3 py-2 text-sm rounded-xl border border-stone-300 bg-white outline-none focus:border-emerald-600 font-mono font-bold"})
            ),
            A!==null&&C.createElement("div",{className:\`p-3 rounded-xl border flex items-center justify-between font-bold text-sm \${A>=Y*X?"bg-emerald-100 border-emerald-300 text-emerald-900":"bg-rose-100 border-rose-300 text-rose-900"}\`},
              C.createElement("span",null,A>=Y*X?"💵 Return Change to Customer:":"⚠️ Insufficient Cash:"),
              C.createElement("span",{className:"font-mono text-base font-extrabold"},A>=Y*X?\`$\${(A-Y*X).toFixed(2)}\`:\`$\${(Y*X-A).toFixed(2)} short\`)
            )
          ),

          // In-Kind Donation Details (When Donation Selected)
          te==="DONATION"&&C.createElement("div",{className:"bg-rose-50/70 border border-rose-200 rounded-2xl p-4 space-y-3 animate-fadeIn"},
            C.createElement("div",{className:"flex items-center justify-between text-xs font-bold text-rose-950"},
              C.createElement("span",{className:"flex items-center gap-1.5"},"🎁 In-Kind Donation & Tax Write-Off Ticket"),
              C.createElement("span",{className:"text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-200 text-rose-900 border border-rose-300"},"$0.00 Revenue")
            ),
            C.createElement("div",{className:"bg-white p-3 rounded-xl border border-rose-200 text-xs space-y-1.5"},
              C.createElement("div",{className:"flex items-center justify-between"},
                C.createElement("span",{className:"text-stone-500 font-medium"},"Fair Market Value (Tax Write-Off):"),
                C.createElement("span",{className:"font-bold font-serif text-base text-rose-900"},\`$\${(((P==null?void 0:P.price)||65)*X).toFixed(2)}\`)
              ),
              C.createElement("p",{className:"text-[11px] text-stone-500 leading-snug"},\`Deducts \${X} bag from inventory, charges $0 cash, and generates an official In-Kind Tax Write-Off Ticket for your CPA & tax filing.\`)
            ),
            C.createElement("div",{className:"space-y-1.5"},
              C.createElement("label",{className:"block text-[11px] font-bold text-rose-900 uppercase tracking-wider"},"Donation Event / Purpose"),
              C.createElement("div",{className:"flex flex-wrap gap-1.5"},
                ["Bingo Prize / Raffle","Convention Giveaway","Charity / Non-Profit","Promotional In-Kind"].map(purp=>
                  C.createElement("button",{
                    key:purp,
                    type:"button",
                    onClick:()=>setDonationPurpose(purp),
                    className:\`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer \${donationPurpose===purp?"bg-rose-700 text-white border-rose-800 font-bold":"bg-white border-rose-200 text-rose-900 hover:bg-rose-100"}\`
                  },purp)
                )
              )
            ),
            C.createElement("div",null,
              C.createElement("label",{className:"block text-[11px] font-bold text-rose-900 uppercase tracking-wider mb-1"},"Recipient / Beneficiary Organization"),
              C.createElement("input",{
                type:"text",
                placeholder:"e.g. St. Jude Bingo Night, Comic-Con Raffle Winner, Charity Gala",
                value:L,
                onChange:Te=>W(Te.target.value),
                className:"w-full text-xs bg-white border border-rose-200 rounded-xl px-3 py-2 outline-none focus:border-rose-600 text-stone-900"
              })
            )
          ),

          // Customer Information (Optional)
          t.jsxDEV("div",{className:"space-y-2 pt-1 border-t border-stone-100",children:[
            t.jsxDEV("div",{className:"flex items-center justify-between",children:[
              t.jsxDEV("label",{className:"text-xs font-bold text-stone-700 uppercase tracking-wider",children:"Customer Info (Optional)"}),
              t.jsxDEV("span",{className:"text-[11px] text-stone-400",children:"For digital care receipt"})
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-2",children:[
              t.jsxDEV("input",{type:"text",placeholder:"Customer Name",value:L,onChange:Te=>W(Te.target.value),className:"w-full text-xs bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 outline-none focus:border-amber-700 focus:bg-white text-stone-900 font-medium"}),
              t.jsxDEV("input",{type:"email",placeholder:"customer@example.com",value:U,onChange:Te=>F(Te.target.value),className:"w-full text-xs bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 outline-none focus:border-amber-700 focus:bg-white text-stone-900 font-medium"})
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),

          // Submit Button
          t.jsxDEV("button",{
            type:"button",
            disabled:we,
            onClick:xt,
            className:"w-full py-4 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-base transition-all shadow-md active:scale-98 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2",
            children:[
              we?t.jsxDEV("span",{children:"Processing Sale..."}):
              te==="DONATION"?t.jsxDEV("span",{children:"🎁 Record In-Kind Donation ($0.00)"}):
              t.jsxDEV("span",{children:[\"Complete Sale • $\",(Y*X).toFixed(2)]})
            ]
          },void 0,!0,{},this)
        ]},void 0,!0,{},this)
      },void 0,!1,{},this),

      // Custom Sale Modal (Se)
      Se&&t.jsxDEV("div",{className:"fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm animate-fadeIn",children:
        t.jsxDEV("div",{className:"bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-stone-200 shadow-2xl space-y-5",children:[
          t.jsxDEV("div",{className:"flex items-center justify-between border-b border-stone-100 pb-3",children:[
            t.jsxDEV("div",{children:[
              t.jsxDEV("h3",{className:"font-serif text-lg font-bold text-stone-900",children:"Custom / Unlisted Sale"}),
              t.jsxDEV("p",{className:"text-xs text-stone-500",children:"Record a custom piece, sample, or accessory"})
            ]},void 0,!0,{},this),
            t.jsxDEV("button",{onClick:()=>Ie(!1),className:"w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center text-sm cursor-pointer",children:"✕"})
          ]},void 0,!0,{},this),
          t.jsxDEV("div",{className:"space-y-3",children:[
            t.jsxDEV("div",{children:[
              t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1",children:"Item Description"}),
              t.jsxDEV("input",{type:"text",placeholder:"e.g. Custom Fringe Tote, Keychain, Sample Bag",value:be,onChange:Te=>Me(Te.target.value),className:"w-full text-xs bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 outline-none focus:border-amber-700 focus:bg-white text-stone-900 font-medium"})
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{children:[
              t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1",children:"Sale Amount ($)"}),
              t.jsxDEV("input",{type:"number",step:"0.5",min:"1",value:Pe,onChange:Te=>fe(Number(Te.target.value)),className:"w-full text-lg font-bold bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 outline-none focus:border-amber-700 font-serif focus:bg-white"})
            ]},void 0,!0,{},this),
            t.jsxDEV("div",{children:[
              t.jsxDEV("label",{className:"block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1",children:"Tender Method"}),
              t.jsxDEV("div",{className:"grid grid-cols-3 gap-2",children:[
                t.jsxDEV("button",{type:"button",onClick:()=>$("SQUARE_TAP"),className:\`p-2.5 rounded-xl border text-center text-xs font-bold cursor-pointer \${te==="SQUARE_TAP"?"bg-purple-100 border-purple-500 text-purple-900":"bg-stone-50 border-stone-200 text-stone-600"}\`,children:"Square / Tap"}),
                t.jsxDEV("button",{type:"button",onClick:()=>$("CASH"),className:\`p-2.5 rounded-xl border text-center text-xs font-bold cursor-pointer \${te==="CASH"?"bg-emerald-100 border-emerald-500 text-emerald-900":"bg-stone-50 border-stone-200 text-stone-600"}\`,children:"Cash"}),
                t.jsxDEV("button",{type:"button",onClick:()=>$("CARD"),className:\`p-2.5 rounded-xl border text-center text-xs font-bold cursor-pointer \${te==="CARD"?"bg-blue-100 border-blue-500 text-blue-900":"bg-stone-50 border-stone-200 text-stone-600"}\`,children:"Card / Venmo"})
              ]},void 0,!0,{},this)
            ]},void 0,!0,{},this)
          ]},void 0,!0,{},this),
          t.jsxDEV("button",{type:"button",disabled:we||!be.trim(),onClick:lt,className:"w-full py-3.5 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white font-bold transition-all shadow-md cursor-pointer disabled:opacity-50",children:[\"Record $\",Pe.toFixed(2),\" Sale\"]},void 0,!0,{},this)
        ]},void 0,!0,{},this)
      },void 0,!1,{},this)
    ]},void 0,!0,{},this),
    C.createElement(DonationTicketModal,{ticket:activeTaxTicket,onClose:()=>setActiveTaxTicket(null)})
  );
}`;

// Replace KP in bundle
bundle = bundle.substring(0, startPos) + modernKP + bundle.substring(endPos);
fs.writeFileSync(bundlePath, bundle, 'utf8');
console.log("Successfully replaced KP with modern POS implementation!");
