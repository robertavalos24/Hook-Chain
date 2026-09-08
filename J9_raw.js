function J9({ isStandalone: n = !1, onExitStandalone: e }) {
  const {
      recipes: s,
      materials: a,
      orders: i,
      addOrder: c,
      paymentLink: u,
      acceptOnlinePayments: p,
      preferredPaymentProcessor: h,
      updateMaterial: b,
      hideSoldOutReadyMadeBags: N,
      setHideSoldOutReadyMadeBags: g,
      openAdminModal: B,
      socialPosts: E,
      standardShippingFee: S,
      freeShippingThreshold: k,
      cancelAndRestockOrder: P,
      autoRestockMinutes: Q,
    } = _r(),
    { mode: X, currentColors: J, theme: Y } = Wo(),
    K = l7(),
    [te, $] = C.useState(() => {
      if (typeof window < "u") {
        const ae = window.location.pathname.toLowerCase(),
          Fe = window.location.hash.toLowerCase(),
          j = new URLSearchParams(window.location.search),
          re = j.get("tab") || j.get("view");
        if (
          ae.includes("ready-made") ||
          ae.includes("readymade") ||
          Fe.includes("ready-made") ||
          Fe.includes("readymade") ||
          re === "ready_made" ||
          re === "ready-made"
        )
          return "ready_made";
        if (
          ae.includes("lookbook") ||
          Fe.includes("lookbook") ||
          Fe.includes("inspiration") ||
          re === "lookbook" ||
          re === "inspiration"
        )
          return "lookbook";
        if (
          ae.includes("track") ||
          Fe.includes("track") ||
          re === "track" ||
          j.get("mode") === "track"
        )
          return "track";
      }
      return "commission";
    }),
    A = (ae) => {
      if (($(ae), typeof window < "u")) {
        const Fe = new URL(window.location.href);
        let j = "";
        (ae === "ready_made"
          ? (j = "#ready-made")
          : ae === "lookbook"
            ? (j = "#inspiration")
            : ae === "track"
              ? (j = "#track")
              : (j = "#custom"),
          window.location.hash !== j &&
            window.history.replaceState(
              null,
              "",
              `${Fe.pathname}${Fe.search}${j}`,
            ));
      }
    };
  C.useEffect(() => {
    const ae = () => {
      const Fe = window.location.pathname.toLowerCase(),
        j = window.location.hash.toLowerCase(),
        re = new URLSearchParams(window.location.search),
        oe = re.get("tab") || re.get("view");
      Fe.includes("ready-made") ||
      Fe.includes("readymade") ||
      j.includes("ready-made") ||
      j.includes("readymade") ||
      oe === "ready_made" ||
      oe === "ready-made"
        ? $("ready_made")
        : Fe.includes("lookbook") ||
            j.includes("lookbook") ||
            j.includes("inspiration") ||
            oe === "lookbook" ||
            oe === "inspiration"
          ? $("lookbook")
          : Fe.includes("track") ||
              j.includes("track") ||
              oe === "track" ||
              re.get("mode") === "track"
            ? $("track")
            : (j.includes("custom") ||
                j.includes("commission") ||
                oe === "custom") &&
              $("commission");
    };
    return (
      window.addEventListener("hashchange", ae),
      window.addEventListener("popstate", ae),
      () => {
        (window.removeEventListener("hashchange", ae),
          window.removeEventListener("popstate", ae));
      }
    );
  }, []);
  const [O, L] = C.useState(1),
    [W, U] = C.useState(null),
    [F, Se] = C.useState(null),
    [Ie, be] = C.useState("pickup"),
    [Me, Pe] = C.useState(""),
    [fe, Ue] = C.useState("all"),
    G = C.useMemo(
      () =>
        a
          .filter((ae) => {
            if (!ae || !ae.category) return !1;
            const Fe = ae.category.toLowerCase().replace(/[^a-z]/g, "");
            return (
              Fe === "readymadebags" ||
              Fe === "readymadebag" ||
              Fe === "readymade" ||
              (Fe === "bags" && ae.unit === "bags")
            );
          })
          .sort((ae, Fe) => {
            const j = (ae.stock || 0) > 0 ? 1 : 0,
              re = (Fe.stock || 0) > 0 ? 1 : 0;
            return j !== re
              ? re - j
              : ae.name.localeCompare(Fe.name, void 0, { sensitivity: "base" });
          }),
      [a],
    ),
    we = C.useMemo(() => G.filter((ae) => (ae.stock || 0) <= 0).length, [G]),
    Ae = C.useMemo(() => {
      const ae = new Set();
      return (
        G.forEach((Fe) => {
          const j = io(Fe, a);
          j.hasColor &&
            j.displayName &&
            j.displayName !== "As Shown" &&
            j.displayName !== "Standard" &&
            ae.add(j.displayName);
        }),
        Array.from(ae).sort((Fe, j) => Fe.localeCompare(j))
      );
    }, [G, a]),
    [ze, Le] = C.useState(0);
  C.useEffect(() => {
    let ae = null;
    const Fe = () => {
      (ae && clearTimeout(ae),
        (ae = setTimeout(() => {
          Le((j) => j + 1);
        }, 150)));
    };
    return (
      window.addEventListener("hc-bag-photos-updated", Fe),
      window.addEventListener("hc-ready-made-photos-updated", Fe),
      () => {
        (ae && clearTimeout(ae),
          window.removeEventListener("hc-bag-photos-updated", Fe),
          window.removeEventListener("hc-ready-made-photos-updated", Fe));
      }
    );
  }, []);
  const pt = C.useMemo(() => {
      let ae = G;
      return (
        N && (ae = ae.filter((Fe) => (Fe.stock || 0) > 0)),
        fe !== "all" &&
          (ae = ae.filter(
            (Fe) => io(Fe, a).displayName.toLowerCase() === fe.toLowerCase(),
          )),
        ae
      );
    }, [G, N, fe, a, ze]),
    nt = C.useMemo(() => {
      const ae = s.filter((j) => !Av(j) && !j.isHidden),
        Fe = new Map();
      for (const j of ae) {
        const re = (j.name || "").trim().toLowerCase();
        Fe.has(re)
          ? j.imageUrl && !Fe.get(re).imageUrl && Fe.set(re, j)
          : Fe.set(re, j);
      }
      return Array.from(Fe.values()).sort((j, re) =>
        (j.name || "").localeCompare(re.name || "", void 0, {
          sensitivity: "base",
        }),
      );
    }, [s]),
    Ne = C.useMemo(() => {
      const ae = new Map();
      for (const Fe of nt) {
        let j = "Other";
        const re = Fe.name.toLowerCase();
        (re.includes("chelsea")
          ? (j = "Chelsea")
          : re.includes("sam") || re.includes("clutch")
            ? (j = "Sam Clutch")
            : (j = Fe.name.split(/(w\/|with)/i)[0].trim()),
          ae.has(j) || ae.set(j, { baseName: j, recipes: [], mainImage: "" }));
        const oe = ae.get(j);
        (oe.recipes.push(Fe),
          re === j.toLowerCase() &&
            Fe.imageUrl &&
            (oe.mainImage = gs(Fe.imageUrl)));
      }
      for (const Fe of ae.values()) {
        if (!Fe.mainImage && Fe.recipes.length > 0) {
          const j = Fe.recipes.find((re) => re.imageUrl);
          j && (Fe.mainImage = gs(j.imageUrl) || "");
        }
        (Fe.mainImage ||
          (Fe.baseName === "Chelsea"
            ? (Fe.mainImage = Jg("standard") || kh)
            : Fe.baseName === "Sam Clutch" &&
              (Fe.mainImage = fR({ handle: !0 }) || DE)),
          Fe.recipes.sort((j, re) =>
            j.name.toLowerCase() === Fe.baseName.toLowerCase()
              ? -1
              : re.name.toLowerCase() === Fe.baseName.toLowerCase()
                ? 1
                : j.name.localeCompare(re.name),
          ));
      }
      return Array.from(ae.values()).sort((Fe, j) =>
        Fe.baseName.localeCompare(j.baseName),
      );
    }, [nt, ze]),
    [Re, ft] = C.useState(""),
    [Ve, yt] = C.useState(""),
    [rt, xt] = C.useState("handle"),
    [lt, Dt] = C.useState(!1),
    [bt, Ft] = C.useState(!1),
    [Te, $e] = C.useState("preset"),
    [ms, Wt] = C.useState("all"),
    [jt, At] = C.useState(""),
    [qe, ts] = C.useState(""),
    [Yt, ss] = C.useState(""),
    [gt, Ss] = C.useState(""),
    [Z, ne] = C.useState(""),
    [ge, Be] = C.useState(""),
    [He, z] = C.useState(""),
    [ye, _] = C.useState("shipping"),
    [H, de] = C.useState(() => (S !== void 0 ? S : 10));
  C.useEffect(() => {
    de(ye === "shipping" ? (S !== void 0 ? S : 10) : 0);
  }, [S, ye]);
  const [ee, xe] = C.useState(""),
    [Ze, Ye] = C.useState(""),
    [Qe, Nt] = C.useState(null),
    [wt, Kt] = C.useState(""),
    [cs, Hs] = C.useState(!1),
    [an, Ys] = C.useState(!1),
    [St, Sn] = C.useState(null),
    [rr, zn] = C.useState(!1),
    [me, Bt] = C.useState(!1),
    [Jt, es] = C.useState(!1),
    [Js, ks] = C.useState(!0),
    Qs = C.useRef(0),
    dn = C.useRef(0),
    Pn = C.useRef("up");
  C.useEffect(() => {
    let ae = !1;
    const Fe = 100,
      j = 20,
      re = (oe) => {
        ae ||
          (window.requestAnimationFrame(() => {
            const ct = oe == null ? void 0 : oe.target;
            let Et = window.scrollY || document.documentElement.scrollTop || 0;
            ct &&
              "scrollTop" in ct &&
              typeof ct.scrollTop == "number" &&
              ct.scrollTop > 0 &&
              (Et = ct.scrollTop);
            const _t = Qs.current,
              rs = Et - _t;
            if (Et <= Fe) (ks(!0), (dn.current = Et), (Pn.current = "up"));
            else {
              const Rt = rs > 0 ? "down" : "up";
              Rt !== Pn.current && ((dn.current = Et), (Pn.current = Rt));
              const Xt = Et - dn.current;
              Rt === "down" && Xt >= j
                ? ks(!1)
                : Rt === "up" && Xt <= -j && ks(!0);
            }
            ((Qs.current = Math.max(0, Et)), (ae = !1));
          }),
          (ae = !0));
      };
    return (
      window.addEventListener("scroll", re, { passive: !0 }),
      document.addEventListener("scroll", re, { passive: !0, capture: !0 }),
      () => {
        (window.removeEventListener("scroll", re),
          document.removeEventListener("scroll", re, { capture: !0 }));
      }
    );
  }, []);
  const Ms = () => {
      Bt(!0);
    },
    Es = (ae, Fe) => {
      if (($("commission"), ae)) {
        const j = ae.toLowerCase(),
          re = Ne.find(
            (oe) =>
              j.includes(oe.baseName.toLowerCase()) ||
              oe.recipes.some((ct) => ct.name.toLowerCase().includes(j)),
          );
        if (re) {
          ft(re.baseName);
          const oe = re.recipes.find((ct) => ct.name.toLowerCase().includes(j));
          oe && yt(oe.id);
        }
      }
      if (Fe) {
        const j = a.find(
          (re) =>
            (re.category === "Yarn" || re.unit === "skeins") &&
            (re.name.toLowerCase().includes(Fe.toLowerCase()) ||
              Fe.toLowerCase().includes(re.name.toLowerCase())),
        );
        j
          ? ($e("preset"), At(j.id))
          : ($e("custom"), ts(`Inspired by lookbook style: ${Fe}`));
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  C.useEffect(() => {
    const ae = new URLSearchParams(window.location.search);
    if (ae.get("mode") === "track") {
      $("track");
      const Fe = ae.get("orderId");
      Fe && xe(Fe);
    }
  }, []);
  const Os = (ae, Fe, j) => {
      const re = nt.find((oe) => {
        const ct = oe.name.toLowerCase();
        if (!ct.includes("clutch") && !ct.includes("sam")) return !1;
        const Et = ct.includes("no handle") || ct.includes("pouch"),
          _t = ct.includes("sequin"),
          rs = ct.includes("fringe");
        return !(Et !== ae || _t !== Fe || rs !== j);
      });
      if (re && re.imageUrl && re.imageUrl.trim() !== "") {
        const oe = gs(re.imageUrl);
        if (oe) return oe;
      }
      return ae
        ? (Fe && j) || Fe
          ? Vg
          : j
            ? jg
            : qT
        : (Fe && j) || Fe
          ? wg
          : j
            ? jg
            : DE;
    },
    as = C.useMemo(() => {
      const ae = (Re || "").toLowerCase();
      return ae.includes("clutch") || ae.includes("sam");
    }, [Re]),
    $t = C.useMemo(() => {
      const ae = (Fe, j) => {
        const re = a.filter(
          (ct) =>
            ct && ct.name && ct.name.toLowerCase().includes(Fe.toLowerCase()),
        );
        if (re.length === 0) return j;
        const oe = re.map((ct) => uo(ct));
        return Math.max(...oe);
      };
      return { sequins: ae("sequins", 20), fringe: ae("fringe", 10) };
    }, [a]),
    ln = C.useMemo(() => {
      if (!as) return 0;
      let ae = 0;
      return (lt && (ae += $t.sequins), bt && (ae += $t.fringe), ae);
    }, [as, lt, bt, $t]),
    Ds = C.useMemo(() => {
      if (!as) return [];
      const ae = [];
      return (
        lt && ae.push({ name: "Sequins", price: $t.sequins, icon: "✨" }),
        bt && ae.push({ name: "Fringe", price: $t.fringe, icon: "🌿" }),
        ae
      );
    }, [as, lt, bt, $t]);
  C.useEffect(() => {
    if (!Re && Ne.length > 0) {
      const ae = Ne[0];
      (ft(ae.baseName), ae.recipes.length > 0 && yt(ae.recipes[0].id));
    }
  }, [Ne, Re]);
  const hr = (ae) => {
      ft(ae);
      const Fe = Ne.find((j) => j.baseName === ae);
      Fe && Fe.recipes.length > 0 && yt(Fe.recipes[0].id);
    },
    Bs = C.useMemo(() => Ne.find((ae) => ae.baseName === Re) || null, [Ne, Re]),
    As = C.useMemo(() => nt.find((ae) => ae.id === Ve) || null, [nt, Ve]),
    Jn = C.useMemo(() => {
      if (!As) return "Select a Model";
      if (as) {
        const ae = (Bs == null ? void 0 : Bs.baseName) || "Sam Clutch",
          Fe = rt === "no-handle" ? " (No Handle)" : "";
        if (Ds.length === 0) return `${ae}${Fe}`;
        const j = Ds.map((re) =>
          re.name.replace("Sparkle ", "").replace("Boho ", ""),
        ).join(" + ");
        return `${ae}${Fe} (w/ ${j})`;
      }
      return As.name;
    }, [As, as, Bs, Ds, rt]),
    hs = C.useMemo(
      () =>
        a
          .filter(
            (ae) =>
              ae.category === "Yarn" ||
              ae.unit === "skeins" ||
              ae.name.toLowerCase().includes("yarn"),
          )
          .sort((ae, Fe) =>
            qi(ae.name).localeCompare(qi(Fe.name), void 0, {
              sensitivity: "base",
            }),
          ),
      [a],
    ),
    hn = hs,
    { basicYarns: Qn, premiumYarns: Wn } = C.useMemo(() => {
      const ae = [],
        Fe = [];
      return (
        hn.forEach((j) => {
          xm(j) ? Fe.push(j) : ae.push(j);
        }),
        { basicYarns: ae, premiumYarns: Fe }
      );
    }, [hn]),
    fn = C.useMemo(() => hs.find((ae) => ae.id === jt) || null, [hs, jt]),
    ar = C.useMemo(() => (Te === "custom" || !fn ? 0 : uo(fn)), [Te, fn]),
    fr = C.useMemo(() => (fn ? xm(fn) : !1), [fn]);
  C.useEffect(() => {
    !jt && hs.length > 0 && At(hs[0].id);
  }, [hs, jt]);
  const Hn = C.useMemo(() => {
      if (Te === "custom") return `Custom Request: ${qe}`;
      const ae = fn;
      return ae ? qi(ae.name) : "Standard";
    }, [Te, qe, fn]),
    qt = C.useMemo(
      () =>
        !As || !As.galleryImages || As.galleryImages.length === 0
          ? []
          : As.galleryImages
              .map((ae, Fe) => ({
                id: `gallery-${As.id}-${Fe}`,
                url: gs(ae) || ae,
                label: `${As.name} - Example ${Fe + 1}`,
                angle: "detail",
              }))
              .filter((ae) => ae.url),
      [As],
    ),
    Dn = C.useMemo(() => {
      if (!As) return "";
      if (as) {
        const Fe = rt === "no-handle",
          j = nt.find((re) => {
            const oe = re.name.toLowerCase();
            if (!oe.includes("clutch") && !oe.includes("sam")) return !1;
            const ct = oe.includes("no handle") || oe.includes("pouch"),
              Et = oe.includes("sequin"),
              _t = oe.includes("fringe");
            return !(ct !== Fe || Et !== lt || _t !== bt);
          });
        if (j && j.imageUrl && j.imageUrl.trim() !== "") {
          const re = gs(j.imageUrl);
          if (re) return re;
        }
        if (As.imageUrl && As.imageUrl.trim() !== "") {
          const re = gs(As.imageUrl);
          if (re) return re;
        }
        return rt === "no-handle"
          ? (lt && bt) || lt
            ? Vg
            : bt
              ? jg
              : qT
          : (lt && bt) || lt
            ? wg
            : bt
              ? jg
              : DE;
      }
      if (As.imageUrl && As.imageUrl.trim() !== "") {
        const Fe = gs(As.imageUrl);
        if (Fe) return Fe;
      }
      const ae = As.name.toLowerCase();
      return ae.includes("chelsea")
        ? ae.includes("mini")
          ? jD
          : ae.includes("double")
            ? SD
            : kh
        : gs(As.imageUrl) || "";
    }, [As, nt, as, lt, bt, rt]),
    xs = C.useMemo(() => {
      if (Te === "preset" && jt) {
        const ae = hs.find((Fe) => Fe.id === jt);
        if (ae)
          return ae.imageUrl
            ? {
                bg: `url("${gs(ae.imageUrl)}")`,
                border: "#d6d3d1",
                isPattern: !0,
              }
            : Ph(ae.name);
      }
      return { bg: "", border: "" };
    }, [Te, jt, hs]),
    or = C.useMemo(
      () =>
        As
          ? typeof As.retailPrice == "number"
            ? As.retailPrice
            : parseFloat(String(As.retailPrice)) || 0
          : 0,
      [As],
    ),
    br = C.useMemo(() => or + (as ? ln : 0) + ar, [or, as, ln, ar]),
    Aa = () => {
      const ae = new URL(window.location.href);
      (ae.searchParams.delete("mode"),
        te === "ready_made"
          ? (ae.hash = "ready-made")
          : te === "lookbook"
            ? (ae.hash = "inspiration")
            : te === "track"
              ? (ae.hash = "track")
              : (ae.hash = "custom"),
        navigator.clipboard.writeText(ae.toString()),
        zn(!0),
        setTimeout(() => zn(!1), 2500));
    },
    ho = async (ae, Fe, j, chosenProvider) => {
      try {
        const provider =
          chosenProvider || window.__hcSelectedPaymentProvider || h || "square";
        if (provider === "klarna" || provider === "stripe") {
          const oe = await (
            await fetch("/api/create-checkout-session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                items: [{ name: ae, price: Fe, quantity: 1, image: j || "" }],
                customerName: Yt,
                customerEmail: gt,
                paymentMethod: "klarna",
                successUrl: window.location.href,
                cancelUrl: window.location.href,
              }),
            })
          ).json();
          return oe.url ? ((window.location.href = oe.url), !0) : !1;
        } else {
          const oe = await (
            await fetch("/api/square/create-checkout-link", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                items: [{ name: ae, price: Fe, quantity: 1, image: j || "" }],
                customerName: Yt,
                customerEmail: gt,
                successUrl: window.location.href,
                cancelUrl: window.location.href,
              }),
            })
          ).json();
          return oe.url ? ((window.location.href = oe.url), !0) : !1;
        }
      } catch (re) {
        return (console.error("Payment Checkout Error:", re), !1);
      }
    },
    ha = async (ae) => {
      if ((ae.preventDefault(), !As)) return;
      if (!Yt.trim()) {
        alert("Please provide your full name before proceeding.");
        return;
      }
      if (!gt.trim()) {
        alert(
          "Please provide an email address for your order confirmation and tracking.",
        );
        return;
      }
      if (ye === "shipping" && !ge.trim()) {
        alert("Please provide a shipping address.");
        return;
      }
      let Fe = "",
        j = "Basic (Standard)";
      if (Te === "custom")
        ((Fe = `Custom: ${qe.trim()}`), (j = "Custom Yarn Request"));
      else {
        const Rt = fn;
        if (((Fe = Rt ? qi(Rt.name) : "Standard"), Rt)) {
          const Xt = uo(Rt),
            Zt = Rt.brand || fi(Rt);
          j =
            Xt > 0
              ? `Premium Tier (+${Xt.toFixed(2)}${Zt ? ` | ${Zt}` : ""})`
              : `Basic Tier (Included${Zt ? ` | ${Zt}` : ""})`;
        }
      }
      const re = [];
      if (as) {
        const Rt =
          rt === "no-handle"
            ? "Handle: No Handle (Pouch)"
            : "Handle: Top Handle";
        re.push(Rt);
        const Xt =
          Ds.length > 0
            ? `Add-ons: ${Ds.map((Zt) => `${Zt.name} (+${Zt.price})`).join(", ")}`
            : "Add-ons: None";
        re.push(Xt);
      }
      re.push(`Yarn Tier: ${j}`);
      let oe = re.join(" | ");
      He.trim() && (oe = `${oe} | Notes: ${He.trim()}`);
      const ct = As.materials.map((Rt) => {
          var it;
          const Xt = a.find((Xe) => Xe.id === Rt.materialId),
            Zt = Xt
              ? Xt.category === "Yarn" ||
                Xt.unit === "skeins" ||
                Xt.name.toLowerCase().includes("yarn")
              : (it = Rt.roleName) == null
                ? void 0
                : it.toLowerCase().includes("yarn");
          let Pt = Rt.materialId;
          Zt && fn && Te !== "custom" && (Pt = fn.id);
          let Ot = Number(Rt.quantity) || 1;
          const R = a.find((Xe) => Xe.id === Pt),
            _e = a.find((Xe) => Xe.id === Rt.materialId);
          if (
            R &&
            (R.category === "Yarn" ||
              R.unit === "skeins" ||
              R.name.toLowerCase().includes("yarn"))
          ) {
            const Xe = ((_e == null ? void 0 : _e.name) || "").toLowerCase(),
              Ct =
                (_e == null ? void 0 : _e.gramsPerUnit) ||
                (Xe.includes("leopard") || Xe.includes("800g")
                  ? 800
                  : Xe.includes("burgundy") ||
                      Xe.includes("burgandy") ||
                      Xe.includes("400g")
                    ? 400
                    : 200),
              It = Ot * Ct,
              Is = (R.name || "").toLowerCase(),
              tn =
                R.gramsPerUnit ||
                (Is.includes("leopard") || Is.includes("800g")
                  ? 800
                  : Is.includes("burgundy") ||
                      Is.includes("burgandy") ||
                      Is.includes("400g")
                    ? 400
                    : 200);
            Ot = Number((It / tn).toFixed(2));
          }
          return { materialId: Pt, quantity: Ot, roleName: Rt.roleName };
        }),
        Et = Z.trim() || gt.trim() || "Not Provided",
        _t = [
          oe,
          ye === "shipping" && ge.trim()
            ? `Shipping Address: ${ge.trim()}`
            : "",
          ye === "pickup" ? "Delivery: Local Pickup" : "",
        ]
          .filter(Boolean)
          .join(" | "),
        rs = c({
          recipeId: As.id,
          status: "Placed",
          customerName: Yt.trim() || "Anonymous Customer",
          customerContact: Et,
          customerEmail: gt.trim() || (Z.includes("@") ? Z.trim() : void 0),
          shippingAddress: ye === "shipping" ? ge.trim() : void 0,
          yarnColorName: Fe,
          actualMaterials: ct,
          notes: _t,
          customPrice: br,
          appliedPremium: ar,
          yarnType: fn == null ? void 0 : fn.yarnType,
          source: "online",
          deliveryMethod: ye,
          shippingFee: H,
        });
      (p && (await ho(`${Jn} (Commission)`, br + H, Dn))) ||
        (Sn({
          orderId: rs.id,
          recipeName: Jn,
          basePrice: or,
          yarnPremium: ar,
          yarnTier: fr ? "Premium" : "Basic",
          price: br + H,
          yarnColor: Fe,
          customerName: Yt.trim(),
          customerContact: Et,
          customerEmail: gt.trim(),
          shippingAddress: ye === "shipping" ? ge.trim() : void 0,
          imageUrl: Dn,
          addons: Ds,
          deliveryMethod: ye,
          shippingFee: H,
          status: "Placed",
        }),
        window.scrollTo({ top: 0, behavior: "smooth" }));
    },
    Fn = async (ae) => {
      if ((ae.preventDefault(), !W)) return;
      if (!Yt.trim()) {
        alert("Please provide your full name before proceeding.");
        return;
      }
      if (!gt.trim()) {
        alert("Please provide an email address for your order receipt.");
        return;
      }
      if (ye === "shipping" && !ge.trim()) {
        alert("Please provide your shipping address.");
        return;
      }
      const Fe =
          ((W == null ? void 0 : W.retailSurcharge) || 0) > 0
            ? (W == null ? void 0 : W.retailSurcharge) || 0
            : (W == null ? void 0 : W.unitCost) || 0,
        j = ye === "pickup" ? "Unpaid Complete" : "Placed",
        re = Z.trim() || gt.trim() || "Not Provided",
        oe =
          ye === "pickup"
            ? `Ready-Made Bag Purchase: ${W.name} (Local Pickup - Ready for Pickup)`
            : `Ready-Made Bag Purchase: ${W.name} (Ship to: ${ge.trim()})`,
        ct = io(W, a),
        Et = Q || 10,
        _t = new Date(Date.now() + Et * 60 * 1e3).toISOString(),
        rs = c({
          recipeId: W.id,
          status: j,
          customerName: Yt.trim() || "Anonymous Customer",
          customerContact: re,
          customerEmail: gt.trim() || (Z.includes("@") ? Z.trim() : void 0),
          shippingAddress: ye === "shipping" ? ge.trim() : void 0,
          yarnColorName: ct.displayName || "As Shown",
          notes: oe,
          customPrice: Fe,
          source: "online",
          deliveryMethod: ye,
          shippingFee: H,
          isCheckoutHold: !0,
          checkoutHoldExpiresAt: _t,
          checkoutHoldStatus: "active",
        });
      b(W.id, { stock: Math.max(0, W.stock - 1) });
      const Rt = Wi(W, s, a);
      (p && (await ho(`${W.name} (Ready-Made)`, Fe + H, Rt.imageUrl))) ||
        (Sn({
          orderId: rs.id,
          recipeName: W.name,
          basePrice: Fe,
          yarnPremium: 0,
          yarnTier: "Basic",
          price: Fe + H,
          yarnColor: "As Shown",
          customerName: Yt.trim(),
          customerContact: re,
          customerEmail: gt.trim(),
          shippingAddress: ye === "shipping" ? ge.trim() : void 0,
          imageUrl: Rt.imageUrl,
          addons: [],
          deliveryMethod: ye,
          shippingFee: H,
          status: j,
          isCheckoutHold: !0,
          checkoutHoldExpiresAt: _t,
          checkoutHoldMinutes: Et,
          bagId: W.id,
        }),
        U(null),
        window.scrollTo({ top: 0, behavior: "smooth" }));
    },
    On = async (ae) => {
      if ((ae.preventDefault(), !F)) return;
      if (!Yt.trim()) {
        alert("Please enter your full name to reserve this bag.");
        return;
      }
      const Fe = Z.trim() || gt.trim();
      if (!Fe) {
        alert(
          "Please provide an email or phone / Instagram handle so we can hold this bag for you.",
        );
        return;
      }
      const j =
          ((F == null ? void 0 : F.retailSurcharge) || 0) > 0
            ? (F == null ? void 0 : F.retailSurcharge) || 0
            : (F == null ? void 0 : F.unitCost) || 0,
        re = cse(48),
        oe = io(F, a),
        ct =
          Ie === "shipping"
            ? `Delivery Preference: Shipping (${ge.trim() || "Address to be confirmed"})`
            : Ie === "pickup"
              ? "Delivery Preference: Free Local Pickup"
              : "Delivery Preference: Undecided / Discuss during hold",
        Et = [
          `⏳ 48-HOUR HOLD RESERVATION: Exclusively reserved for ${Yt.trim()} until ${new Date(re).toLocaleString()}`,
          ct,
          Me.trim() ? `Customer Note: ${Me.trim()}` : "",
        ].filter(Boolean),
        _t = Ie === "shipping" ? 10 : 0,
        rs = c({
          recipeId: F.id,
          status: "Unpaid Complete",
          customerName: Yt.trim(),
          customerContact: Fe,
          customerEmail: gt.trim() || (Z.includes("@") ? Z.trim() : void 0),
          shippingAddress: Ie === "shipping" && ge.trim() ? ge.trim() : void 0,
          yarnColorName: oe.displayName || "As Shown",
          notes: Et.join(" | "),
          customPrice: j,
          source: "online",
          deliveryMethod: Ie === "shipping" ? "shipping" : "pickup",
          shippingFee: _t,
          isReservation: !0,
          reservationExpiresAt: re,
          reservationStatus: "active",
          reservationNotes: Me.trim() || void 0,
        });
      b(F.id, { stock: Math.max(0, (F.stock || 1) - 1) });
      const Rt = Wi(F, s, a);
      (Sn({
        orderId: rs.id,
        recipeName: F.name,
        basePrice: j,
        yarnPremium: 0,
        yarnTier: "Basic",
        price: j + _t,
        yarnColor: oe.displayName || "As Shown",
        customerName: Yt.trim(),
        customerContact: Fe,
        customerEmail: gt.trim(),
        shippingAddress: Ie === "shipping" ? ge.trim() : void 0,
        imageUrl: Rt.imageUrl,
        addons: [],
        deliveryMethod: Ie === "shipping" ? "shipping" : "pickup",
        shippingFee: _t,
        status: "Unpaid Complete",
        isReservation: !0,
        reservationExpiresAt: re,
      }),
        Se(null),
        window.scrollTo({ top: 0, behavior: "smooth" }));
    };
  if (St) {
    const ae =
        typeof window < "u"
          ? `${window.location.origin}${window.location.pathname}?mode=track&orderId=${St.orderId}`
          : "",
      Fe = St.isReservation ? Uv(St) : null;
    return t.jsxDEV(
      "div",
      {
        className:
          "min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-4 sm:p-6 transition-colors",
        children: t.jsxDEV(
          "div",
          {
            className:
              "bg-white rounded-2xl shadow-xl border border-stone-200/80 max-w-md w-full p-6 sm:p-8 text-center space-y-6",
            children: [
              t.jsxDEV(
                "div",
                {
                  className: "flex justify-end -mt-2 -mr-2",
                  children: t.jsxDEV(
                    Jh,
                    {},
                    void 0,
                    !1,
                    {
                      fileName:
                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                      lineNumber: 1192,
                      columnNumber: 13,
                    },
                    this,
                  ),
                },
                void 0,
                !1,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1191,
                  columnNumber: 11,
                },
                this,
              ),
              t.jsxDEV(
                "div",
                {
                  className: "flex justify-center mb-2",
                  children: t.jsxDEV(
                    Pw,
                    { variant: "full", size: "md" },
                    void 0,
                    !1,
                    {
                      fileName:
                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                      lineNumber: 1196,
                      columnNumber: 13,
                    },
                    this,
                  ),
                },
                void 0,
                !1,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1195,
                  columnNumber: 11,
                },
                this,
              ),
              St.isReservation
                ? t.jsxDEV(
                    "div",
                    {
                      className:
                        "w-16 h-16 bg-amber-500/15 text-amber-600 rounded-full flex items-center justify-center mx-auto shadow-sm ring-8 ring-amber-500/10",
                      children: t.jsxDEV(
                        Ca,
                        { size: 34, className: "text-amber-600 animate-pulse" },
                        void 0,
                        !1,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1201,
                          columnNumber: 15,
                        },
                        this,
                      ),
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                      lineNumber: 1200,
                      columnNumber: 13,
                    },
                    this,
                  )
                : t.jsxDEV(
                    "div",
                    {
                      className:
                        "w-16 h-16 bg-emerald-500/15 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-sm ring-8 ring-emerald-500/10",
                      children: t.jsxDEV(
                        rn,
                        { size: 36, className: "text-emerald-500" },
                        void 0,
                        !1,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1205,
                          columnNumber: 15,
                        },
                        this,
                      ),
                    },
                    void 0,
                    !1,
                    {
                      fileName:
                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                      lineNumber: 1204,
                      columnNumber: 13,
                    },
                    this,
                  ),
              t.jsxDEV(
                "div",
                {
                  children: [
                    t.jsxDEV(
                      "h2",
                      {
                        className:
                          "text-3xl font-serif tracking-tight text-stone-900 mb-2",
                        children: St.isReservation
                          ? "Bag Reserved for 48 Hours!"
                          : "Order Received!",
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1210,
                        columnNumber: 13,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "p",
                      {
                        className: "text-stone-500 text-sm",
                        children: St.isReservation
                          ? `Thank you, ${St.customerName || "friend"}! We have set aside your ${St.recipeName} on exclusive hold.`
                          : `Thank you, ${St.customerName || "friend"}. We have received your request for a ${St.recipeName}.`,
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1213,
                        columnNumber: 13,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1209,
                  columnNumber: 11,
                },
                this,
              ),
              St.isReservation &&
                t.jsxDEV(
                  "div",
                  {
                    className:
                      "bg-amber-50/90 border border-amber-300/80 rounded-xl p-4 text-left space-y-2 shadow-xs",
                    children: [
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "flex items-center gap-2 text-amber-900 font-bold text-sm",
                          children: [
                            t.jsxDEV(
                              a1,
                              {
                                size: 16,
                                className: "text-amber-700 shrink-0",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1223,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "span",
                              { children: "Complimentary 48-Hour Hold Active" },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1224,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1222,
                          columnNumber: 15,
                        },
                        this,
                      ),
                      t.jsxDEV(
                        "p",
                        {
                          className: "text-xs text-amber-800 leading-relaxed",
                          children:
                            "This one-of-a-kind bag is held exclusively under your name. No upfront payment was required today.",
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1226,
                          columnNumber: 15,
                        },
                        this,
                      ),
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "mt-2 pt-2 border-t border-amber-200/70 flex items-center justify-between text-xs font-semibold text-amber-950",
                          children: [
                            t.jsxDEV(
                              "span",
                              { children: "Hold Expires:" },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1230,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "span",
                              {
                                className:
                                  "bg-white/80 px-2 py-0.5 rounded border border-amber-300/60 font-mono",
                                children:
                                  (Fe == null
                                    ? void 0
                                    : Fe.formattedExpiryDate) ||
                                  "48 Hours from now",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1231,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1229,
                          columnNumber: 15,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 1221,
                    columnNumber: 13,
                  },
                  this,
                ),
              t.jsxDEV(
                "div",
                {
                  className:
                    "bg-stone-50 p-5 rounded-xl border border-stone-200/70 text-left space-y-3 shadow-inner",
                  children: [
                    St.imageUrl &&
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "w-full h-48 rounded-xl overflow-hidden mb-4 bg-stone-100/60 border border-stone-200/80",
                          children: t.jsxDEV(
                            "img",
                            {
                              src: St.imageUrl || void 0,
                              alt: St.recipeName,
                              loading: "lazy",
                              decoding: "async",
                              className:
                                "w-full h-full object-contain object-center scale-[1.15]",
                              referrerPolicy: "no-referrer",
                              onError: Rn,
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1241,
                              columnNumber: 19,
                            },
                            this,
                          ),
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1240,
                          columnNumber: 17,
                        },
                        this,
                      ),
                    t.jsxDEV(
                      "div",
                      {
                        className: "flex justify-between items-center text-sm",
                        children: [
                          t.jsxDEV(
                            "span",
                            {
                              className: "text-stone-500 font-medium",
                              children: St.isReservation
                                ? "Hold Reference #"
                                : "Order Number",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1253,
                              columnNumber: 17,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            {
                              className:
                                "font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200/70 text-xs",
                              children: [
                                "#",
                                St.orderId
                                  ? St.orderId.slice(-6).toUpperCase()
                                  : "PENDING",
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1254,
                              columnNumber: 17,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1252,
                        columnNumber: 14,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "div",
                      {
                        className: "flex justify-between items-center text-sm",
                        children: [
                          t.jsxDEV(
                            "span",
                            {
                              className: "text-stone-500 font-medium",
                              children: "Model",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1259,
                              columnNumber: 17,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            {
                              className: "font-semibold text-stone-900",
                              children: St.recipeName,
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1260,
                              columnNumber: 17,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1258,
                        columnNumber: 14,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "div",
                      {
                        className: "flex justify-between items-center text-sm",
                        children: [
                          t.jsxDEV(
                            "span",
                            {
                              className: "text-stone-500 font-medium",
                              children: "Colorway",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1263,
                              columnNumber: 17,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "div",
                            {
                              className: "text-right",
                              children: [
                                t.jsxDEV(
                                  "span",
                                  {
                                    className:
                                      "font-semibold text-stone-900 block truncate max-w-[170px]",
                                    children: St.yarnColor,
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1265,
                                    columnNumber: 19,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "span",
                                  {
                                    className: `text-[11px] font-medium inline-block ${St.yarnTier === "Premium" ? "text-amber-600 font-bold" : "text-stone-500"}`,
                                    children:
                                      St.yarnTier === "Premium"
                                        ? `✨ Premium Tier (+${St.yarnPremium.toFixed(2)})`
                                        : "🧶 Basic Tier (Included)",
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1266,
                                    columnNumber: 19,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1264,
                              columnNumber: 17,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1262,
                        columnNumber: 14,
                      },
                      this,
                    ),
                    St.addons &&
                      St.addons.length > 0 &&
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "flex justify-between items-start text-sm pt-1 border-t border-stone-200/60",
                          children: [
                            t.jsxDEV(
                              "span",
                              {
                                className: "text-stone-500 font-medium",
                                children: "Add-ons",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1273,
                                columnNumber: 18,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "span",
                              {
                                className:
                                  "font-medium text-stone-800 text-right text-xs",
                                children: St.addons
                                  .map((j) => `${j.name} (+${j.price})`)
                                  .join(", "),
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1274,
                                columnNumber: 18,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1272,
                          columnNumber: 16,
                        },
                        this,
                      ),
                    t.jsxDEV(
                      "div",
                      {
                        className:
                          "flex justify-between items-center text-sm pt-1 border-t border-stone-200/60",
                        children: [
                          t.jsxDEV(
                            "span",
                            {
                              className: "text-stone-500 font-medium",
                              children: "Fulfillment",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1280,
                              columnNumber: 16,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            {
                              className:
                                "font-semibold text-stone-900 flex items-center gap-1 text-xs",
                              children:
                                St.deliveryMethod === "pickup"
                                  ? t.jsxDEV(
                                      "span",
                                      {
                                        className:
                                          "text-emerald-700 font-bold flex items-center gap-1",
                                        children: [
                                          t.jsxDEV(
                                            $s,
                                            { size: 13 },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 1284,
                                              columnNumber: 22,
                                            },
                                            this,
                                          ),
                                          " Local Pickup (Free)",
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 1283,
                                        columnNumber: 20,
                                      },
                                      this,
                                    )
                                  : t.jsxDEV(
                                      "span",
                                      {
                                        className:
                                          "text-stone-800 flex items-center gap-1",
                                        children: [
                                          t.jsxDEV(
                                            Vo,
                                            { size: 13 },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 1288,
                                              columnNumber: 22,
                                            },
                                            this,
                                          ),
                                          " Shipping (+$10.00)",
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 1287,
                                        columnNumber: 20,
                                      },
                                      this,
                                    ),
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1281,
                              columnNumber: 16,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1279,
                        columnNumber: 14,
                      },
                      this,
                    ),
                    St.shippingAddress &&
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "text-xs text-stone-600 bg-white p-2.5 rounded-lg border border-stone-200/70",
                          children: [
                            t.jsxDEV(
                              "span",
                              {
                                className:
                                  "font-bold text-stone-700 block mb-0.5",
                                children: "Shipping To:",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1295,
                                columnNumber: 18,
                              },
                              this,
                            ),
                            St.shippingAddress,
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1294,
                          columnNumber: 16,
                        },
                        this,
                      ),
                    t.jsxDEV(
                      "div",
                      {
                        className:
                          "flex justify-between items-center text-sm pt-1 border-t border-stone-200/60",
                        children: [
                          t.jsxDEV(
                            "span",
                            {
                              className: "text-stone-500 font-medium",
                              children: St.isReservation
                                ? "Hold Status"
                                : "Order Status",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1300,
                              columnNumber: 16,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            {
                              className: `px-2 py-0.5 rounded text-xs font-bold ${St.isReservation || St.status === "Unpaid Complete" ? "bg-amber-100 text-amber-900 border border-amber-300" : "bg-blue-50 text-blue-800 border border-blue-200"}`,
                              children: St.isReservation
                                ? "Active 48h Hold"
                                : St.status || "Placed",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1301,
                              columnNumber: 16,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1299,
                        columnNumber: 14,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "div",
                      {
                        className:
                          "flex justify-between items-center text-sm pt-2 border-t border-stone-200",
                        children: [
                          t.jsxDEV(
                            "span",
                            {
                              className: "text-stone-700 font-bold",
                              children: St.isReservation
                                ? "Amount Due Upon Pickup/Checkout"
                                : "Total",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1312,
                              columnNumber: 17,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            {
                              className: "text-base font-bold text-stone-900",
                              children: ["$", St.price.toFixed(2)],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1313,
                              columnNumber: 17,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1311,
                        columnNumber: 14,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1238,
                  columnNumber: 11,
                },
                this,
              ),
              St.isCheckoutHold &&
                St.checkoutHoldExpiresAt &&
                t.jsxDEV(
                  Sse,
                  {
                    expiresAt: St.checkoutHoldExpiresAt,
                    minutes: St.checkoutHoldMinutes || Q || 10,
                    onCancel: () => {
                      (function () {
                        return true;
                      })(
                        "Are you sure you want to back out of this order? The bag will immediately return to active inventory for other shoppers.",
                      ) && (P(St.orderId), Sn(null), U(null), $("ready_made"));
                    },
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 1318,
                    columnNumber: 13,
                  },
                  this,
                ),
              St.status === "Unpaid Complete" &&
                !St.isReservation &&
                t.jsxDEV(
                  "div",
                  {
                    className:
                      "bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs text-left",
                    children: [
                      t.jsxDEV(
                        "strong",
                        { children: "📍 Ready for Pickup:" },
                        void 0,
                        !1,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1334,
                          columnNumber: 15,
                        },
                        this,
                      ),
                      " Your ready-made bag is handcrafted and set aside! You can pay in person upon pickup or via the link below.",
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 1333,
                    columnNumber: 13,
                  },
                  this,
                ),
              t.jsxDEV(
                "div",
                {
                  className: "space-y-2.5",
                  children: [
                    p && u
                      ? t.jsxDEV(
                          "a",
                          {
                            href: u,
                            target: "_blank",
                            rel: "noopener noreferrer",
                            className:
                              "w-full py-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer no-underline block",
                            children: [
                              t.jsxDEV(
                                "span",
                                {
                                  children: St.isReservation
                                    ? "Pay Online Now (Optional)"
                                    : "Pay to Complete Order",
                                },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 1346,
                                  columnNumber: 17,
                                },
                                this,
                              ),
                              t.jsxDEV(
                                Ya,
                                { size: 16 },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 1347,
                                  columnNumber: 17,
                                },
                                this,
                              ),
                            ],
                          },
                          void 0,
                          !0,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 1340,
                            columnNumber: 15,
                          },
                          this,
                        )
                      : t.jsxDEV(
                          "div",
                          {
                            className:
                              "text-xs text-stone-500 bg-stone-100/70 p-3 rounded-lg border border-stone-200 leading-relaxed text-center",
                            children: St.isReservation
                              ? "Payment is not required now. You can pay upon pickup or finalize details directly with the artist."
                              : p
                                ? "Payment is not collected here. We will contact you to confirm details and finalize!"
                                : "Payment is handled via manual invoice. We will reach out to you directly to confirm payment details before beginning your order.",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 1350,
                            columnNumber: 15,
                          },
                          this,
                        ),
                    t.jsxDEV(
                      Vn.button,
                      {
                        whileHover: { scale: 1.02 },
                        whileTap: { scale: 0.98 },
                        layout: !0,
                        onClick: () => {
                          if (window.history && window.history.pushState) {
                            const j = new URL(window.location.href);
                            (j.searchParams.set("mode", "track"),
                              j.searchParams.set("orderId", St.orderId),
                              window.history.pushState({}, "", j.toString()),
                              window.dispatchEvent(new Event("popstate")));
                          }
                        },
                        className:
                          "w-full py-3.5 rounded-xl bg-purple-700 hover:bg-purple-600 text-white font-semibold shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer",
                        children: [
                          t.jsxDEV(
                            "span",
                            {
                              children: St.isReservation
                                ? "View Live Hold Countdown & Tracker"
                                : "Track Order Status",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1371,
                              columnNumber: 15,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            ad,
                            { size: 16 },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1372,
                              columnNumber: 15,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1359,
                        columnNumber: 13,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      Vn.button,
                      {
                        whileHover: { scale: 1.02 },
                        whileTap: { scale: 0.98 },
                        layout: !0,
                        onClick: () => {
                          (navigator.clipboard.writeText(ae),
                            zn(!0),
                            setTimeout(() => zn(!1), 2500));
                        },
                        className:
                          "w-full py-2.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs",
                        children: rr
                          ? t.jsxDEV(
                              t.Fragment,
                              {
                                children: [
                                  t.jsxDEV(
                                    us,
                                    { size: 15, className: "text-emerald-500" },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1385,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "span",
                                    {
                                      className:
                                        "text-emerald-600 font-semibold",
                                      children: "Hold Link Copied!",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1386,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1384,
                                columnNumber: 17,
                              },
                              this,
                            )
                          : t.jsxDEV(
                              t.Fragment,
                              {
                                children: [
                                  t.jsxDEV(
                                    hu,
                                    { size: 15, className: "text-stone-400" },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1390,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "span",
                                    { children: "Copy Reference Link" },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1391,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1389,
                                columnNumber: 17,
                              },
                              this,
                            ),
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1375,
                        columnNumber: 13,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1338,
                  columnNumber: 11,
                },
                this,
              ),
              t.jsxDEV(
                Vn.button,
                {
                  whileHover: { scale: 1.02 },
                  whileTap: { scale: 0.98 },
                  layout: !0,
                  onClick: () => Sn(null),
                  className:
                    "w-full py-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-medium text-sm transition-colors cursor-pointer",
                  children: "Return to Boutique",
                },
                void 0,
                !1,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1397,
                  columnNumber: 11,
                },
                this,
              ),
            ],
          },
          void 0,
          !0,
          {
            fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
            lineNumber: 1190,
            columnNumber: 9,
          },
          this,
        ),
      },
      void 0,
      !1,
      {
        fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
        lineNumber: 1189,
        columnNumber: 7,
      },
      this,
    );
  }
  return t.jsxDEV(
    "div",
    {
      className:
        "min-h-screen bg-stone-50 pb-20 font-sans selection:bg-stone-200",
      children: [
        t.jsxDEV(
          "header",
          {
            className: `bg-white/80 dark:bg-stone-900/90 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 sticky top-0 z-40 shadow-sm transition-transform duration-300 ease-in-out will-change-transform ${Js ? "translate-y-0" : "-translate-y-full"}`,
            children: [
              t.jsxDEV(
                "div",
                {
                  className:
                    "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-2",
                  children: [
                    t.jsxDEV(
                      "div",
                      {
                        className: "flex items-center gap-3",
                        children: [
                          t.jsxDEV(
                            Pp,
                            { size: 42 },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1418,
                              columnNumber: 13,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "div",
                            {
                              children: [
                                t.jsxDEV(
                                  "div",
                                  {
                                    className: "flex items-center gap-2",
                                    children: [
                                      t.jsxDEV(
                                        "h1",
                                        {
                                          className:
                                            "text-lg font-serif tracking-tight text-stone-900 leading-tight",
                                          children: "Hook & Chain",
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 1421,
                                          columnNumber: 17,
                                        },
                                        this,
                                      ),
                                      K.isIPad &&
                                        t.jsxDEV(
                                          "span",
                                          {
                                            className:
                                              "hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-bold border border-purple-200",
                                            children: [
                                              t.jsxDEV(
                                                o7,
                                                { size: 10 },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1424,
                                                  columnNumber: 21,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                { children: "iPad Mode" },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1425,
                                                  columnNumber: 21,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1423,
                                            columnNumber: 19,
                                          },
                                          this,
                                        ),
                                    ],
                                  },
                                  void 0,
                                  !0,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1420,
                                    columnNumber: 15,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "p",
                                  {
                                    className:
                                      "text-xs text-stone-500 font-medium",
                                    children:
                                      "Custom Bag Builder & Ready-Made Collection",
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1429,
                                    columnNumber: 15,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1419,
                              columnNumber: 13,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1417,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "div",
                      {
                        className:
                          "hidden sm:flex bg-stone-200/70 dark:bg-stone-900 p-1 rounded-xl shadow-inner border border-stone-300/60 dark:border-stone-800",
                        children: [
                          t.jsxDEV(
                            Vn.button,
                            {
                              whileHover: { scale: 1.02 },
                              whileTap: { scale: 0.98 },
                              layout: !0,
                              type: "button",
                              onClick: () => A("commission"),
                              className: `px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${te === "commission" ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"}`,
                              children: [
                                t.jsxDEV(
                                  "span",
                                  { children: "🧶" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1443,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "span",
                                  { children: "Commissioned Bags" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1444,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1434,
                              columnNumber: 14,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            Vn.button,
                            {
                              whileHover: { scale: 1.02 },
                              whileTap: { scale: 0.98 },
                              layout: !0,
                              type: "button",
                              onClick: () => A("ready_made"),
                              className: `px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${te === "ready_made" ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"}`,
                              children: [
                                t.jsxDEV(
                                  "span",
                                  { children: "🛍️" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1455,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "span",
                                  { children: "Ready-Made Bags" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1456,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                                G.length > 0 &&
                                  t.jsxDEV(
                                    "span",
                                    {
                                      className: `ml-1 text-xs px-1.5 py-0.2 rounded-full font-bold ${te === "ready_made" ? "bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-200" : "bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-400"}`,
                                      children: G.length,
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1458,
                                      columnNumber: 18,
                                    },
                                    this,
                                  ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1446,
                              columnNumber: 14,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            Vn.button,
                            {
                              whileHover: { scale: 1.02 },
                              whileTap: { scale: 0.98 },
                              layout: !0,
                              type: "button",
                              onClick: () => A("lookbook"),
                              className: `px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${te === "lookbook" ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"}`,
                              children: [
                                t.jsxDEV(
                                  "span",
                                  { children: "✨" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1477,
                                    columnNumber: 18,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "span",
                                  { children: "Inspiration" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1478,
                                    columnNumber: 18,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1468,
                              columnNumber: 16,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "button",
                            {
                              type: "button",
                              onClick: () => A("track"),
                              className: `px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${te === "track" ? "bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-stone-700" : "text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"}`,
                              children: [
                                t.jsxDEV(
                                  "span",
                                  { children: "📦" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1490,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "span",
                                  { children: "Track Order" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1491,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1481,
                              columnNumber: 14,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1433,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "div",
                      {
                        className: "flex items-center gap-2 sm:gap-3",
                        children: [
                          t.jsxDEV(
                            "button",
                            {
                              type: "button",
                              onClick: B,
                              className:
                                "w-10 h-10 flex items-center justify-center rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-300 transition-colors cursor-pointer",
                              title: "Studio Access",
                              children: t.jsxDEV(
                                Yp,
                                { size: 18 },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 1503,
                                  columnNumber: 16,
                                },
                                this,
                              ),
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1497,
                              columnNumber: 14,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "button",
                            {
                              type: "button",
                              onClick: () => Ms(),
                              className:
                                "inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-900 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md active:scale-95 cursor-pointer min-h-[40px]",
                              title: "Join Mailing List",
                              children: [
                                t.jsxDEV(
                                  Pm,
                                  { size: 15 },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1511,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "span",
                                  { children: "Mailing List" },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1512,
                                    columnNumber: 16,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1505,
                              columnNumber: 14,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            Jh,
                            {},
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1515,
                              columnNumber: 14,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "button",
                            {
                              onClick: Aa,
                              className:
                                "hidden sm:flex items-center gap-2 px-3.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer shadow-sm min-h-[40px]",
                              title: "Copy customer storefront link",
                              children: [
                                rr
                                  ? t.jsxDEV(
                                      us,
                                      {
                                        size: 16,
                                        className: "text-emerald-500",
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 1522,
                                        columnNumber: 31,
                                      },
                                      this,
                                    )
                                  : t.jsxDEV(
                                      ca,
                                      { size: 16 },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 1522,
                                        columnNumber: 82,
                                      },
                                      this,
                                    ),
                                t.jsxDEV(
                                  "span",
                                  {
                                    children: rr
                                      ? "Link Copied!"
                                      : "Share Store",
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1523,
                                    columnNumber: 17,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1517,
                              columnNumber: 14,
                            },
                            this,
                          ),
                          !n &&
                            t.jsxDEV(
                              "div",
                              {
                                className:
                                  "text-xs font-semibold px-2.5 py-1 bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-700 rounded-lg hidden lg:block",
                                children: "Admin Preview Mode",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1527,
                                columnNumber: 16,
                              },
                              this,
                            ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1495,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1416,
                  columnNumber: 9,
                },
                this,
              ),
              t.jsxDEV(
                "div",
                {
                  className:
                    "sm:hidden px-3 py-2 bg-stone-100 dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 flex gap-2 overflow-x-auto snap-x no-scrollbar",
                  children: [
                    t.jsxDEV(
                      "button",
                      {
                        type: "button",
                        onClick: () => A("commission"),
                        className: `flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${te === "commission" ? "bg-stone-900 text-white shadow-sm" : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50"}`,
                        children: [
                          t.jsxDEV(
                            "span",
                            { children: "🧶" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1545,
                              columnNumber: 13,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            { children: "Custom Commission" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1546,
                              columnNumber: 13,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1536,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "button",
                      {
                        type: "button",
                        onClick: () => A("ready_made"),
                        className: `flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${te === "ready_made" ? "bg-stone-900 text-white shadow-sm" : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50"}`,
                        children: [
                          t.jsxDEV(
                            "span",
                            { children: "🛍️" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1557,
                              columnNumber: 13,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            { children: ["Ready-Made (", G.length, ")"] },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1558,
                              columnNumber: 13,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1548,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "button",
                      {
                        type: "button",
                        onClick: () => A("lookbook"),
                        className: `flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${te === "lookbook" ? "bg-stone-900 text-white shadow-sm" : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50"}`,
                        children: [
                          t.jsxDEV(
                            "span",
                            { children: "✨" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1569,
                              columnNumber: 13,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            { children: "Inspiration" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1570,
                              columnNumber: 13,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1560,
                        columnNumber: 11,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "button",
                      {
                        type: "button",
                        onClick: () => A("track"),
                        className: `flex-1 min-w-fit px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] cursor-pointer snap-start ${te === "track" ? "bg-stone-900 text-white shadow-sm" : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-50"}`,
                        children: [
                          t.jsxDEV(
                            "span",
                            { children: "📦" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1581,
                              columnNumber: 13,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            { children: "Track Order" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1582,
                              columnNumber: 13,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1572,
                        columnNumber: 11,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 1535,
                  columnNumber: 9,
                },
                this,
              ),
            ],
          },
          void 0,
          !0,
          {
            fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
            lineNumber: 1411,
            columnNumber: 7,
          },
          this,
        ),
        te === "commission" &&
          t.jsxDEV(
            "form",
            {
              id: "commission-form",
              onSubmit: ha,
              className:
                "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-8 lg:gap-12 relative",
              children: [
                t.jsxDEV(
                  "div",
                  {
                    className:
                      "w-full lg:w-[42%] lg:max-w-md shrink-0 space-y-4",
                    children: t.jsxDEV(
                      "div",
                      {
                        className:
                          "relative lg:sticky lg:top-24 flex flex-col space-y-4",
                        children: [
                          t.jsxDEV(
                            "div",
                            {
                              className: O === 4 ? "block" : "hidden lg:block",
                              children: t.jsxDEV(
                                Vse,
                                {
                                  photoUrl: Dn,
                                  bagTitle: Jn || "Custom Bag",
                                  baseFamilyName:
                                    (Bs == null ? void 0 : Bs.baseName) ||
                                    "Studio Model",
                                  colorwayName: Hn,
                                  colorHex:
                                    Te === "preset"
                                      ? fn == null
                                        ? void 0
                                        : fn.colorHex
                                      : void 0,
                                  yarnType:
                                    (fn == null ? void 0 : fn.name) ||
                                    "Recycled T-Shirt Yarn",
                                  handleStyle: rt,
                                  hasSequins: lt,
                                  hasFringe: bt,
                                  totalPrice: br,
                                  isCustomBuild: !0,
                                  estimatedDays: "5–7 business days",
                                  onImageError: Rn,
                                },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 1596,
                                  columnNumber: 17,
                                },
                                this,
                              ),
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1595,
                              columnNumber: 15,
                            },
                            this,
                          ),
                          qt.length > 0 &&
                            t.jsxDEV(
                              "button",
                              {
                                type: "button",
                                onClick: () => es(!0),
                                className:
                                  "w-full py-3 px-4 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold text-xs hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors flex items-center justify-center gap-2 shadow-sm border border-stone-200 dark:border-stone-700",
                                children: [
                                  t.jsxDEV(
                                    tl,
                                    { size: 16 },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1620,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "span",
                                    {
                                      children:
                                        "View Authentic Real-World Photos",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1621,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "span",
                                    {
                                      className:
                                        "bg-stone-200 dark:bg-stone-900 px-2 py-0.5 rounded-full text-[10px] ml-1",
                                      children: qt.length,
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1622,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1615,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          t.jsxDEV(
                            "div",
                            {
                              className:
                                "p-5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-3.5",
                              children: [
                                t.jsxDEV(
                                  "div",
                                  {
                                    children: [
                                      t.jsxDEV(
                                        "h2",
                                        {
                                          className:
                                            "text-xl font-serif tracking-tight text-stone-900 dark:text-stone-100 mb-1 leading-tight",
                                          children: Jn,
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 1631,
                                          columnNumber: 19,
                                        },
                                        this,
                                      ),
                                      t.jsxDEV(
                                        "p",
                                        {
                                          className:
                                            "text-xs text-stone-500 dark:text-stone-400 font-medium uppercase tracking-wider",
                                          children:
                                            (Bs == null
                                              ? void 0
                                              : Bs.baseName) || "Custom Build",
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 1632,
                                          columnNumber: 19,
                                        },
                                        this,
                                      ),
                                    ],
                                  },
                                  void 0,
                                  !0,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1630,
                                    columnNumber: 17,
                                  },
                                  this,
                                ),
                                as &&
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "bg-stone-50 dark:bg-stone-800/60 rounded-xl p-3 border border-stone-200/70 dark:border-stone-700 space-y-2",
                                      children: [
                                        t.jsxDEV(
                                          "div",
                                          {
                                            className:
                                              "flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 font-medium",
                                            children: [
                                              t.jsxDEV(
                                                "span",
                                                { children: "Configuration" },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1641,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "font-semibold text-stone-900 dark:text-stone-100",
                                                  children:
                                                    Ds.length > 0
                                                      ? `+ $${ln.toFixed(2)} Add-ons`
                                                      : "Standard Base",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1642,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1640,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "div",
                                          {
                                            className: "flex flex-wrap gap-1.5",
                                            children: [
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-stone-700 border border-stone-200 dark:border-stone-600 text-stone-800 dark:text-stone-200 text-xs font-semibold shadow-2xs",
                                                  children: [
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        children:
                                                          rt === "no-handle"
                                                            ? "👛"
                                                            : "🧶",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1650,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        children:
                                                          rt === "no-handle"
                                                            ? "No Handle (Pouch)"
                                                            : "Top Handle",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1651,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        className:
                                                          "text-stone-400 font-normal",
                                                        children: "($0)",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1652,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1649,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              Ds.map((ae) =>
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    className:
                                                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-stone-700 border border-stone-200 dark:border-stone-600 text-stone-800 dark:text-stone-200 text-xs font-semibold shadow-2xs",
                                                    children: [
                                                      t.jsxDEV(
                                                        "span",
                                                        { children: ae.icon },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 1661,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "span",
                                                        { children: ae.name },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 1662,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "span",
                                                        {
                                                          className:
                                                            "text-stone-400 font-normal",
                                                          children: [
                                                            "(+$",
                                                            ae.price,
                                                            ")",
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 1663,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  ae.name,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1657,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1647,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "div",
                                          {
                                            className:
                                              "pt-2 border-t border-stone-200/60 dark:border-stone-700 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400",
                                            children: [
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  children: [
                                                    "Base ($",
                                                    or.toFixed(2),
                                                    ") + Add-ons ($",
                                                    ln.toFixed(2),
                                                    ")",
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1669,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "font-bold text-stone-900 dark:text-stone-100",
                                                  children: [
                                                    "$",
                                                    br.toFixed(2),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1670,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1668,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1639,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                t.jsxDEV(
                                  "div",
                                  {
                                    className:
                                      "bg-stone-50 dark:bg-stone-800/60 rounded-xl p-3 border border-stone-200/70 dark:border-stone-700 space-y-1.5 text-xs",
                                    children: [
                                      t.jsxDEV(
                                        "div",
                                        {
                                          className:
                                            "flex justify-between items-center text-stone-600 dark:text-stone-400",
                                          children: [
                                            t.jsxDEV(
                                              "span",
                                              { children: "Base Bag Model" },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 1678,
                                                columnNumber: 21,
                                              },
                                              this,
                                            ),
                                            t.jsxDEV(
                                              "span",
                                              {
                                                className:
                                                  "font-semibold text-stone-900 dark:text-stone-100",
                                                children: ["$", or.toFixed(2)],
                                              },
                                              void 0,
                                              !0,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 1679,
                                                columnNumber: 21,
                                              },
                                              this,
                                            ),
                                          ],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 1677,
                                          columnNumber: 19,
                                        },
                                        this,
                                      ),
                                      ar > 0 &&
                                        t.jsxDEV(
                                          "div",
                                          {
                                            className:
                                              "flex justify-between items-center text-amber-900 dark:text-amber-300 font-medium",
                                            children: [
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "flex items-center gap-1",
                                                  children: [
                                                    t.jsxDEV(
                                                      Us,
                                                      {
                                                        size: 12,
                                                        className:
                                                          "text-amber-600 dark:text-amber-400",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1684,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        children:
                                                          "Premium Yarn Upgrade",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1685,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1683,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className: "font-bold",
                                                  children: [
                                                    "+$",
                                                    ar.toFixed(2),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1687,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1682,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      as &&
                                        ln > 0 &&
                                        t.jsxDEV(
                                          "div",
                                          {
                                            className:
                                              "flex justify-between items-center text-stone-600 dark:text-stone-400",
                                            children: [
                                              t.jsxDEV(
                                                "span",
                                                { children: "Clutch Add-ons" },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1692,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "font-semibold text-stone-900 dark:text-stone-100",
                                                  children: [
                                                    "+$",
                                                    ln.toFixed(2),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1693,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1691,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      t.jsxDEV(
                                        "div",
                                        {
                                          className:
                                            "pt-2 border-t border-stone-200 dark:border-stone-700 flex justify-between items-center text-stone-900 dark:text-stone-100 font-bold text-sm",
                                          children: [
                                            t.jsxDEV(
                                              "span",
                                              { children: "Estimated Total" },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 1697,
                                                columnNumber: 21,
                                              },
                                              this,
                                            ),
                                            t.jsxDEV(
                                              "span",
                                              {
                                                children: ["$", br.toFixed(2)],
                                              },
                                              void 0,
                                              !0,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 1698,
                                                columnNumber: 21,
                                              },
                                              this,
                                            ),
                                          ],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 1696,
                                          columnNumber: 19,
                                        },
                                        this,
                                      ),
                                    ],
                                  },
                                  void 0,
                                  !0,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1676,
                                    columnNumber: 17,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "div",
                                  {
                                    className: "pt-1 hidden lg:block",
                                    children: [
                                      O < 4
                                        ? t.jsxDEV(
                                            "button",
                                            {
                                              type: "button",
                                              onClick: () => {
                                                (L(4),
                                                  window.scrollTo({
                                                    top: 0,
                                                    behavior: "smooth",
                                                  }));
                                              },
                                              className:
                                                "w-full py-3.5 px-4 bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 text-white dark:text-stone-900 rounded-xl font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer",
                                              children: [
                                                t.jsxDEV(
                                                  $s,
                                                  { size: 18 },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1713,
                                                    columnNumber: 23,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    children:
                                                      "Proceed to Checkout",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1714,
                                                    columnNumber: 23,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 1705,
                                              columnNumber: 21,
                                            },
                                            this,
                                          )
                                        : t.jsxDEV(
                                            "button",
                                            {
                                              type: "submit",
                                              className:
                                                "w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer",
                                              children: [
                                                t.jsxDEV(
                                                  rn,
                                                  { size: 18 },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1721,
                                                    columnNumber: 23,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    children: p
                                                      ? "Place Order"
                                                      : "Request Commission",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1722,
                                                    columnNumber: 23,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 1717,
                                              columnNumber: 21,
                                            },
                                            this,
                                          ),
                                      t.jsxDEV(
                                        "p",
                                        {
                                          className:
                                            "text-[11px] text-center text-stone-400 mt-2 font-medium",
                                          children:
                                            O < 4
                                              ? "You will review shipping details on the next step."
                                              : "Instant order confirmation will be sent to your email.",
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 1725,
                                          columnNumber: 19,
                                        },
                                        this,
                                      ),
                                    ],
                                  },
                                  void 0,
                                  !0,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 1703,
                                    columnNumber: 17,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1629,
                              columnNumber: 15,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "div",
                            {
                              className: O === 4 ? "block" : "hidden lg:block",
                              children: t.jsxDEV(
                                x2,
                                {
                                  bagName: Jn,
                                  yarnType:
                                    (fn == null ? void 0 : fn.name) ||
                                    "Recycled T-Shirt Yarn",
                                  yarnColor: Hn,
                                  isReadyMade: !1,
                                  defaultExpanded: !1,
                                },
                                void 0,
                                !1,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 1734,
                                  columnNumber: 17,
                                },
                                this,
                              ),
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 1733,
                              columnNumber: 15,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 1592,
                        columnNumber: 13,
                      },
                      this,
                    ),
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 1591,
                    columnNumber: 11,
                  },
                  this,
                ),
                t.jsxDEV(
                  "div",
                  {
                    className: "w-full lg:w-[58%] flex-1",
                    children: [
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "flex items-center gap-1 mb-8 p-1.5 bg-white border border-stone-200/80 rounded-xl overflow-x-auto no-scrollbar shrink-0 shadow-sm relative",
                          children: [
                            { step: 1, label: "1. Model" },
                            { step: 2, label: "2. Variations" },
                            { step: 3, label: "3. Yarn Color" },
                            { step: 4, label: "4. Checkout 🛍️" },
                          ].map((ae) =>
                            t.jsxDEV(
                              "button",
                              {
                                type: "button",
                                onClick: () => L(ae.step),
                                className: `flex-1 min-w-[90px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${O === ae.step ? "bg-stone-900 text-white shadow-sm ring-1 ring-stone-900/5" : "text-stone-500 hover:text-stone-700 hover:bg-stone-50"}`,
                                children: [
                                  t.jsxDEV(
                                    "span",
                                    {
                                      className: `flex items-center justify-center w-5 h-5 rounded-full text-[10px] shrink-0 ${O === ae.step ? "bg-white/20 text-white" : "bg-stone-200 text-stone-600"}`,
                                      children: ae.step,
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1766,
                                      columnNumber: 17,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "span",
                                    { children: ae.label },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 1767,
                                      columnNumber: 17,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              ae.step,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 1756,
                                columnNumber: 15,
                              },
                              this,
                            ),
                          ),
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1749,
                          columnNumber: 11,
                        },
                        this,
                      ),
                      t.jsxDEV(
                        $b,
                        {
                          mode: "wait",
                          initial: !1,
                          children: [
                            O === 1 &&
                              t.jsxDEV(
                                Vn.div,
                                {
                                  initial: { opacity: 0, y: 15 },
                                  animate: { opacity: 1, y: 0 },
                                  exit: { opacity: 0, y: -15 },
                                  transition: {
                                    duration: 0.3,
                                    ease: "easeOut",
                                  },
                                  className: "w-full",
                                  children: [
                                    t.jsxDEV(
                                      "section",
                                      {
                                        className: "scroll-mt-32",
                                        children: [
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "flex items-center gap-3 mb-6",
                                              children: [
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    className:
                                                      "w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md",
                                                    children: "1",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1786,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "h3",
                                                  {
                                                    className:
                                                      "text-xl font-serif tracking-tight text-stone-900",
                                                    children:
                                                      "Choose Base Model",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1787,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 1785,
                                              columnNumber: 13,
                                            },
                                            this,
                                          ),
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "grid grid-cols-1 sm:grid-cols-2 gap-4",
                                              children: Ne.map((ae) =>
                                                t.jsxDEV(
                                                  Vn.button,
                                                  {
                                                    whileHover: { scale: 1.02 },
                                                    whileTap: { scale: 0.98 },
                                                    layout: !0,
                                                    type: "button",
                                                    onClick: () =>
                                                      hr(ae.baseName),
                                                    className: `relative p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden ${Re === ae.baseName ? "border-stone-900 bg-stone-900/5 ring-4 ring-stone-900/10 shadow-md" : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50"}`,
                                                    children: [
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "flex justify-between items-start mb-2",
                                                          children: [
                                                            t.jsxDEV(
                                                              "h4",
                                                              {
                                                                className:
                                                                  "font-bold text-stone-900 text-lg",
                                                                children:
                                                                  ae.baseName,
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 1802,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                            Re ===
                                                              ae.baseName &&
                                                              t.jsxDEV(
                                                                rn,
                                                                {
                                                                  className:
                                                                    "text-stone-900",
                                                                  size: 20,
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 1803,
                                                                  columnNumber: 64,
                                                                },
                                                                this,
                                                              ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 1801,
                                                          columnNumber: 19,
                                                        },
                                                        this,
                                                      ),
                                                      ae.mainImage &&
                                                        t.jsxDEV(
                                                          "div",
                                                          {
                                                            className:
                                                              "mt-2 w-full h-36 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/50",
                                                            children: t.jsxDEV(
                                                              "img",
                                                              {
                                                                src:
                                                                  gs(
                                                                    ae.mainImage,
                                                                  ) || void 0,
                                                                alt: ae.baseName,
                                                                loading: "lazy",
                                                                decoding:
                                                                  "async",
                                                                className:
                                                                  "w-full h-full object-contain object-center scale-[1.15]",
                                                                referrerPolicy:
                                                                  "no-referrer",
                                                                onError: Rn,
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 1807,
                                                                columnNumber: 23,
                                                              },
                                                              this,
                                                            ),
                                                          },
                                                          void 0,
                                                          !1,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 1806,
                                                            columnNumber: 21,
                                                          },
                                                          this,
                                                        ),
                                                    ],
                                                  },
                                                  ae.baseName,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 1791,
                                                    columnNumber: 17,
                                                  },
                                                  this,
                                                ),
                                              ),
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 1789,
                                              columnNumber: 13,
                                            },
                                            this,
                                          ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 1784,
                                        columnNumber: 11,
                                      },
                                      this,
                                    ),
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className:
                                          "mt-8 flex justify-end border-t border-stone-200 pt-6",
                                        children: t.jsxDEV(
                                          Vn.button,
                                          {
                                            whileHover: { scale: 1.02 },
                                            whileTap: { scale: 0.98 },
                                            layout: !0,
                                            type: "button",
                                            onClick: () => {
                                              (window.scrollTo({
                                                top: 0,
                                                behavior: "smooth",
                                              }),
                                                L(2));
                                            },
                                            className:
                                              "bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98]",
                                            children:
                                              "Continue to Variations →",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1824,
                                            columnNumber: 17,
                                          },
                                          this,
                                        ),
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 1823,
                                        columnNumber: 24,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                "step1",
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 1774,
                                  columnNumber: 11,
                                },
                                this,
                              ),
                            O === 2 &&
                              t.jsxDEV(
                                Vn.div,
                                {
                                  initial: { opacity: 0, y: 15 },
                                  animate: { opacity: 1, y: 0 },
                                  exit: { opacity: 0, y: -15 },
                                  transition: {
                                    duration: 0.3,
                                    ease: "easeOut",
                                  },
                                  className: "w-full",
                                  children: [
                                    as
                                      ? t.jsxDEV(
                                          "section",
                                          {
                                            className: "scroll-mt-32 space-y-6",
                                            children: [
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "flex items-center justify-between",
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "flex items-center gap-3",
                                                        children: [
                                                          t.jsxDEV(
                                                            "div",
                                                            {
                                                              className:
                                                                "w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md",
                                                              children: "2",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 1843,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "div",
                                                            {
                                                              children: [
                                                                t.jsxDEV(
                                                                  "h3",
                                                                  {
                                                                    className:
                                                                      "text-xl font-serif tracking-tight text-stone-900",
                                                                    children:
                                                                      "Customization & Add-ons",
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 1845,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                                t.jsxDEV(
                                                                  "p",
                                                                  {
                                                                    className:
                                                                      "text-xs text-stone-500 font-medium",
                                                                    children:
                                                                      "Fine-tune handle style, sparkle sequins, and boho fringe trim",
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 1846,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 1844,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1842,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    Ds.length > 0 &&
                                                      t.jsxDEV(
                                                        "span",
                                                        {
                                                          className:
                                                            "text-xs font-semibold px-2.5 py-1 bg-stone-900 text-white rounded-full",
                                                          children: [
                                                            Ds.length,
                                                            " Add-on",
                                                            Ds.length > 1
                                                              ? "s"
                                                              : "",
                                                            " (+$",
                                                            ln.toFixed(2),
                                                            ")",
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 1850,
                                                          columnNumber: 19,
                                                        },
                                                        this,
                                                      ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1841,
                                                  columnNumber: 15,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "flex flex-wrap items-center gap-2",
                                                  children: [
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        className:
                                                          "text-xs font-semibold text-stone-400 uppercase tracking-wider mr-1",
                                                        children: "Presets:",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1858,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      Vn.button,
                                                      {
                                                        whileHover: {
                                                          scale: 1.02,
                                                        },
                                                        whileTap: {
                                                          scale: 0.98,
                                                        },
                                                        layout: !0,
                                                        type: "button",
                                                        onClick: () => {
                                                          (xt("handle"),
                                                            Dt(!1),
                                                            Ft(!1));
                                                        },
                                                        className: `px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${rt === "handle" && !lt && !bt ? "bg-stone-900 text-white shadow-xs" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"}`,
                                                        children:
                                                          "Classic Top Handle",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1859,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      Vn.button,
                                                      {
                                                        whileHover: {
                                                          scale: 1.02,
                                                        },
                                                        whileTap: {
                                                          scale: 0.98,
                                                        },
                                                        layout: !0,
                                                        type: "button",
                                                        onClick: () => {
                                                          (xt("no-handle"),
                                                            Dt(!1),
                                                            Ft(!1));
                                                        },
                                                        className: `px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${rt === "no-handle" && !lt && !bt ? "bg-stone-900 text-white shadow-xs" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"}`,
                                                        children:
                                                          "No Handle (Pouch)",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1870,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      Vn.button,
                                                      {
                                                        whileHover: {
                                                          scale: 1.02,
                                                        },
                                                        whileTap: {
                                                          scale: 0.98,
                                                        },
                                                        layout: !0,
                                                        type: "button",
                                                        onClick: () => {
                                                          (xt("handle"),
                                                            Dt(!0),
                                                            Ft(!1));
                                                        },
                                                        className: `px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${lt && !bt ? "bg-stone-900 text-white shadow-xs" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"}`,
                                                        children: "Sequins",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1881,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      Vn.button,
                                                      {
                                                        whileHover: {
                                                          scale: 1.02,
                                                        },
                                                        whileTap: {
                                                          scale: 0.98,
                                                        },
                                                        layout: !0,
                                                        type: "button",
                                                        onClick: () => {
                                                          (xt("handle"),
                                                            Dt(!1),
                                                            Ft(!0));
                                                        },
                                                        className: `px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${!lt && bt ? "bg-stone-900 text-white shadow-xs" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"}`,
                                                        children: "Fringe",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1892,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      Vn.button,
                                                      {
                                                        whileHover: {
                                                          scale: 1.02,
                                                        },
                                                        whileTap: {
                                                          scale: 0.98,
                                                        },
                                                        layout: !0,
                                                        type: "button",
                                                        onClick: () => {
                                                          (xt("handle"),
                                                            Dt(!0),
                                                            Ft(!0));
                                                        },
                                                        className: `px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${lt && bt ? "bg-stone-900 text-white shadow-xs" : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-50"}`,
                                                        children: "Full Deluxe",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1903,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1857,
                                                  columnNumber: 15,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  className: "space-y-2.5",
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "flex items-center justify-between",
                                                        children: [
                                                          t.jsxDEV(
                                                            "div",
                                                            {
                                                              className:
                                                                "flex items-center gap-2",
                                                              children: [
                                                                t.jsxDEV(
                                                                  "span",
                                                                  {
                                                                    className:
                                                                      "text-sm font-bold text-stone-900",
                                                                    children:
                                                                      "1. Handle Style",
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 1920,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                                t.jsxDEV(
                                                                  "span",
                                                                  {
                                                                    className:
                                                                      "text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60",
                                                                    children:
                                                                      "No Price Change ($0.00)",
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 1921,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 1919,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "span",
                                                            {
                                                              className:
                                                                "text-xs text-stone-400",
                                                              children:
                                                                "Choose preferred carrying style",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 1925,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1918,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
                                                        children: [
                                                          t.jsxDEV(
                                                            Vn.button,
                                                            {
                                                              whileHover: {
                                                                scale: 1.02,
                                                              },
                                                              whileTap: {
                                                                scale: 0.98,
                                                              },
                                                              layout: !0,
                                                              type: "button",
                                                              onClick: () =>
                                                                xt("handle"),
                                                              className: `p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${rt === "handle" ? "border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10" : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50"}`,
                                                              children: [
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "flex justify-between items-start mb-2",
                                                                          children:
                                                                            [
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className:
                                                                                    "flex items-center gap-2",
                                                                                  children:
                                                                                    [
                                                                                      t.jsxDEV(
                                                                                        "span",
                                                                                        {
                                                                                          className:
                                                                                            "text-xl",
                                                                                          children:
                                                                                            "🧶",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 1942,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                      t.jsxDEV(
                                                                                        "h4",
                                                                                        {
                                                                                          className:
                                                                                            "font-bold text-stone-900 text-base",
                                                                                          children:
                                                                                            "Top Handle",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 1943,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                    ],
                                                                                },
                                                                                void 0,
                                                                                !0,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 1941,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className: `w-6 h-6 rounded-full flex items-center justify-center transition-colors ${rt === "handle" ? "bg-stone-900 text-white" : "border border-stone-300 bg-white"}`,
                                                                                  children:
                                                                                    rt ===
                                                                                      "handle" &&
                                                                                    t.jsxDEV(
                                                                                      us,
                                                                                      {
                                                                                        size: 14,
                                                                                        strokeWidth: 3,
                                                                                      },
                                                                                      void 0,
                                                                                      !1,
                                                                                      {
                                                                                        fileName:
                                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                        lineNumber: 1948,
                                                                                        columnNumber: 62,
                                                                                      },
                                                                                      this,
                                                                                    ),
                                                                                },
                                                                                void 0,
                                                                                !1,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 1945,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                            ],
                                                                        },
                                                                        void 0,
                                                                        !0,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 1940,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1",
                                                                          children:
                                                                            Os(
                                                                              !1,
                                                                              lt,
                                                                              bt,
                                                                            )
                                                                              ? t.jsxDEV(
                                                                                  "img",
                                                                                  {
                                                                                    src:
                                                                                      Os(
                                                                                        !1,
                                                                                        lt,
                                                                                        bt,
                                                                                      ) ||
                                                                                      void 0,
                                                                                    alt: "Top Handle Clutch",
                                                                                    loading:
                                                                                      "lazy",
                                                                                    decoding:
                                                                                      "async",
                                                                                    className:
                                                                                      "w-full h-full object-contain object-center scale-[1.15]",
                                                                                    referrerPolicy:
                                                                                      "no-referrer",
                                                                                    onError:
                                                                                      Rn,
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 1954,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                )
                                                                              : t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg",
                                                                                    children:
                                                                                      [
                                                                                        t.jsxDEV(
                                                                                          $s,
                                                                                          {
                                                                                            size: 24,
                                                                                            className:
                                                                                              "mb-1 opacity-40",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 1965,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                        t.jsxDEV(
                                                                                          "span",
                                                                                          {
                                                                                            className:
                                                                                              "text-[10px] font-medium uppercase tracking-wider opacity-60",
                                                                                            children:
                                                                                              "Custom Built",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 1966,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                      ],
                                                                                  },
                                                                                  void 0,
                                                                                  !0,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 1964,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 1952,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "p",
                                                                        {
                                                                          className:
                                                                            "text-xs text-stone-500 leading-relaxed",
                                                                          children:
                                                                            "Classic crocheted top loop handle for comfortable hand or forearm carry",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 1971,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 1939,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    className:
                                                                      "mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between",
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-xs font-medium text-stone-400",
                                                                          children:
                                                                            "Included Choice",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 1977,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md",
                                                                          children:
                                                                            "Included ($0)",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 1978,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 1976,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 1930,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            Vn.button,
                                                            {
                                                              whileHover: {
                                                                scale: 1.02,
                                                              },
                                                              whileTap: {
                                                                scale: 0.98,
                                                              },
                                                              layout: !0,
                                                              type: "button",
                                                              onClick: () =>
                                                                xt("no-handle"),
                                                              className: `p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${rt === "no-handle" ? "border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10" : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50"}`,
                                                              children: [
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "flex justify-between items-start mb-2",
                                                                          children:
                                                                            [
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className:
                                                                                    "flex items-center gap-2",
                                                                                  children:
                                                                                    [
                                                                                      t.jsxDEV(
                                                                                        "span",
                                                                                        {
                                                                                          className:
                                                                                            "text-xl",
                                                                                          children:
                                                                                            "👛",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 1995,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                      t.jsxDEV(
                                                                                        "h4",
                                                                                        {
                                                                                          className:
                                                                                            "font-bold text-stone-900 text-base",
                                                                                          children:
                                                                                            "No Handle (Pouch)",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 1996,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                    ],
                                                                                },
                                                                                void 0,
                                                                                !0,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 1994,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className: `w-6 h-6 rounded-full flex items-center justify-center transition-colors ${rt === "no-handle" ? "bg-stone-900 text-white" : "border border-stone-300 bg-white"}`,
                                                                                  children:
                                                                                    rt ===
                                                                                      "no-handle" &&
                                                                                    t.jsxDEV(
                                                                                      us,
                                                                                      {
                                                                                        size: 14,
                                                                                        strokeWidth: 3,
                                                                                      },
                                                                                      void 0,
                                                                                      !1,
                                                                                      {
                                                                                        fileName:
                                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                        lineNumber: 2001,
                                                                                        columnNumber: 65,
                                                                                      },
                                                                                      this,
                                                                                    ),
                                                                                },
                                                                                void 0,
                                                                                !1,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 1998,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                            ],
                                                                        },
                                                                        void 0,
                                                                        !0,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 1993,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1",
                                                                          children:
                                                                            Os(
                                                                              !0,
                                                                              lt,
                                                                              bt,
                                                                            )
                                                                              ? t.jsxDEV(
                                                                                  "img",
                                                                                  {
                                                                                    src:
                                                                                      Os(
                                                                                        !0,
                                                                                        lt,
                                                                                        bt,
                                                                                      ) ||
                                                                                      void 0,
                                                                                    alt: "No Handle Clutch Pouch",
                                                                                    loading:
                                                                                      "lazy",
                                                                                    decoding:
                                                                                      "async",
                                                                                    className:
                                                                                      "w-full h-full object-contain object-center scale-[1.15]",
                                                                                    referrerPolicy:
                                                                                      "no-referrer",
                                                                                    onError:
                                                                                      Rn,
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2007,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                )
                                                                              : t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg",
                                                                                    children:
                                                                                      [
                                                                                        t.jsxDEV(
                                                                                          $s,
                                                                                          {
                                                                                            size: 24,
                                                                                            className:
                                                                                              "mb-1 opacity-40",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2018,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                        t.jsxDEV(
                                                                                          "span",
                                                                                          {
                                                                                            className:
                                                                                              "text-[10px] font-medium uppercase tracking-wider opacity-60",
                                                                                            children:
                                                                                              "Custom Built",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2019,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                      ],
                                                                                  },
                                                                                  void 0,
                                                                                  !0,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2017,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2005,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "p",
                                                                        {
                                                                          className:
                                                                            "text-xs text-stone-500 leading-relaxed",
                                                                          children:
                                                                            "Sleek minimalist handheld pouch design with smooth uninterrupted lines",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2024,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 1992,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    className:
                                                                      "mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between",
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-xs font-medium text-stone-400",
                                                                          children:
                                                                            "Included Choice",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2030,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md",
                                                                          children:
                                                                            "Included ($0)",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2031,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2029,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 1983,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 1928,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 1917,
                                                  columnNumber: 15,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  className: "space-y-2.5 pt-2",
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "flex items-center justify-between",
                                                        children: [
                                                          t.jsxDEV(
                                                            "div",
                                                            {
                                                              className:
                                                                "flex items-center gap-2",
                                                              children: [
                                                                t.jsxDEV(
                                                                  "span",
                                                                  {
                                                                    className:
                                                                      "text-sm font-bold text-stone-900",
                                                                    children:
                                                                      "2. Embellishments & Trims",
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2041,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                                t.jsxDEV(
                                                                  "span",
                                                                  {
                                                                    className:
                                                                      "text-xs text-stone-500",
                                                                    children:
                                                                      "Combine any options below",
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2042,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2040,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "span",
                                                            {
                                                              className:
                                                                "text-xs text-stone-400",
                                                              children:
                                                                "Tap to toggle",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2044,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2039,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "grid grid-cols-1 sm:grid-cols-2 gap-3.5",
                                                        children: [
                                                          t.jsxDEV(
                                                            Vn.button,
                                                            {
                                                              whileHover: {
                                                                scale: 1.02,
                                                              },
                                                              whileTap: {
                                                                scale: 0.98,
                                                              },
                                                              layout: !0,
                                                              type: "button",
                                                              onClick: () =>
                                                                Dt(!lt),
                                                              className: `p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${lt ? "border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10" : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50"}`,
                                                              children: [
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "flex justify-between items-start mb-2",
                                                                          children:
                                                                            [
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className:
                                                                                    "flex items-center gap-2",
                                                                                  children:
                                                                                    [
                                                                                      t.jsxDEV(
                                                                                        "span",
                                                                                        {
                                                                                          className:
                                                                                            "text-xl",
                                                                                          children:
                                                                                            "✨",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2061,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                      t.jsxDEV(
                                                                                        "h4",
                                                                                        {
                                                                                          className:
                                                                                            "font-bold text-stone-900 text-base",
                                                                                          children:
                                                                                            "Sequins",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2062,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                    ],
                                                                                },
                                                                                void 0,
                                                                                !0,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 2060,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className: `w-6 h-6 rounded-full flex items-center justify-center transition-colors ${lt ? "bg-stone-900 text-white" : "border border-stone-300 bg-white"}`,
                                                                                  children:
                                                                                    lt &&
                                                                                    t.jsxDEV(
                                                                                      us,
                                                                                      {
                                                                                        size: 14,
                                                                                        strokeWidth: 3,
                                                                                      },
                                                                                      void 0,
                                                                                      !1,
                                                                                      {
                                                                                        fileName:
                                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                        lineNumber: 2067,
                                                                                        columnNumber: 45,
                                                                                      },
                                                                                      this,
                                                                                    ),
                                                                                },
                                                                                void 0,
                                                                                !1,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 2064,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                            ],
                                                                        },
                                                                        void 0,
                                                                        !0,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2059,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1",
                                                                          children:
                                                                            Os(
                                                                              rt ===
                                                                                "no-handle",
                                                                              !0,
                                                                              bt,
                                                                            )
                                                                              ? t.jsxDEV(
                                                                                  "img",
                                                                                  {
                                                                                    src:
                                                                                      Os(
                                                                                        rt ===
                                                                                          "no-handle",
                                                                                        !0,
                                                                                        bt,
                                                                                      ) ||
                                                                                      void 0,
                                                                                    alt: "Sequins Clutch",
                                                                                    loading:
                                                                                      "lazy",
                                                                                    decoding:
                                                                                      "async",
                                                                                    className:
                                                                                      "w-full h-full object-contain object-center scale-[1.15]",
                                                                                    referrerPolicy:
                                                                                      "no-referrer",
                                                                                    onError:
                                                                                      Rn,
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2073,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                )
                                                                              : t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg",
                                                                                    children:
                                                                                      [
                                                                                        t.jsxDEV(
                                                                                          $s,
                                                                                          {
                                                                                            size: 24,
                                                                                            className:
                                                                                              "mb-1 opacity-40",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2084,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                        t.jsxDEV(
                                                                                          "span",
                                                                                          {
                                                                                            className:
                                                                                              "text-[10px] font-medium uppercase tracking-wider opacity-60",
                                                                                            children:
                                                                                              "Custom Built",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2085,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                      ],
                                                                                  },
                                                                                  void 0,
                                                                                  !0,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2083,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2071,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "p",
                                                                        {
                                                                          className:
                                                                            "text-xs text-stone-500 leading-relaxed",
                                                                          children:
                                                                            "Hand-woven shimmering metallic sequins woven delicately into the body",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2090,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2058,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    className:
                                                                      "mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between",
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-xs font-medium text-stone-400",
                                                                          children:
                                                                            "Add-on",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2096,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-sm font-bold text-stone-900",
                                                                          children:
                                                                            $t.sequins >
                                                                            0
                                                                              ? `+$${$t.sequins.toFixed(2)}`
                                                                              : "Included",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2097,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2095,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2049,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            Vn.button,
                                                            {
                                                              whileHover: {
                                                                scale: 1.02,
                                                              },
                                                              whileTap: {
                                                                scale: 0.98,
                                                              },
                                                              layout: !0,
                                                              type: "button",
                                                              onClick: () =>
                                                                Ft(!bt),
                                                              className: `p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group ${bt ? "border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10" : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/50"}`,
                                                              children: [
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "flex justify-between items-start mb-2",
                                                                          children:
                                                                            [
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className:
                                                                                    "flex items-center gap-2",
                                                                                  children:
                                                                                    [
                                                                                      t.jsxDEV(
                                                                                        "span",
                                                                                        {
                                                                                          className:
                                                                                            "text-xl",
                                                                                          children:
                                                                                            "🌿",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2114,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                      t.jsxDEV(
                                                                                        "h4",
                                                                                        {
                                                                                          className:
                                                                                            "font-bold text-stone-900 text-base",
                                                                                          children:
                                                                                            "Fringe",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2115,
                                                                                          columnNumber: 27,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                    ],
                                                                                },
                                                                                void 0,
                                                                                !0,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 2113,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className: `w-6 h-6 rounded-full flex items-center justify-center transition-colors ${bt ? "bg-stone-900 text-white" : "border border-stone-300 bg-white"}`,
                                                                                  children:
                                                                                    bt &&
                                                                                    t.jsxDEV(
                                                                                      us,
                                                                                      {
                                                                                        size: 14,
                                                                                        strokeWidth: 3,
                                                                                      },
                                                                                      void 0,
                                                                                      !1,
                                                                                      {
                                                                                        fileName:
                                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                        lineNumber: 2120,
                                                                                        columnNumber: 44,
                                                                                      },
                                                                                      this,
                                                                                    ),
                                                                                },
                                                                                void 0,
                                                                                !1,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 2117,
                                                                                  columnNumber: 25,
                                                                                },
                                                                                this,
                                                                              ),
                                                                            ],
                                                                        },
                                                                        void 0,
                                                                        !0,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2112,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "div",
                                                                        {
                                                                          className:
                                                                            "w-full h-44 rounded-xl overflow-hidden bg-stone-50 border border-stone-200/60 mb-2.5 p-1",
                                                                          children:
                                                                            Os(
                                                                              rt ===
                                                                                "no-handle",
                                                                              lt,
                                                                              !0,
                                                                            )
                                                                              ? t.jsxDEV(
                                                                                  "img",
                                                                                  {
                                                                                    src:
                                                                                      Os(
                                                                                        rt ===
                                                                                          "no-handle",
                                                                                        lt,
                                                                                        !0,
                                                                                      ) ||
                                                                                      void 0,
                                                                                    alt: "Fringe Clutch",
                                                                                    loading:
                                                                                      "lazy",
                                                                                    decoding:
                                                                                      "async",
                                                                                    className:
                                                                                      "w-full h-full object-contain object-center scale-[1.15]",
                                                                                    referrerPolicy:
                                                                                      "no-referrer",
                                                                                    onError:
                                                                                      Rn,
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2126,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                )
                                                                              : t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "w-full h-full flex flex-col items-center justify-center text-stone-300 bg-stone-100/50 rounded-lg",
                                                                                    children:
                                                                                      [
                                                                                        t.jsxDEV(
                                                                                          $s,
                                                                                          {
                                                                                            size: 24,
                                                                                            className:
                                                                                              "mb-1 opacity-40",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2137,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                        t.jsxDEV(
                                                                                          "span",
                                                                                          {
                                                                                            className:
                                                                                              "text-[10px] font-medium uppercase tracking-wider opacity-60",
                                                                                            children:
                                                                                              "Custom Built",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2138,
                                                                                            columnNumber: 29,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                      ],
                                                                                  },
                                                                                  void 0,
                                                                                  !0,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2136,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2124,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "p",
                                                                        {
                                                                          className:
                                                                            "text-xs text-stone-500 leading-relaxed",
                                                                          children:
                                                                            "Handcrafted cascading fringe along the bottom edge for a boho statement",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2143,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2111,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                                t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    className:
                                                                      "mt-3 pt-2 border-t border-stone-200/60 flex items-center justify-between",
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-xs font-medium text-stone-400",
                                                                          children:
                                                                            "Add-on",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2149,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-sm font-bold text-stone-900",
                                                                          children:
                                                                            $t.fringe >
                                                                            0
                                                                              ? `+$${$t.fringe.toFixed(2)}`
                                                                              : "Included",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2150,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2148,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2102,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2047,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2038,
                                                  columnNumber: 15,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 1840,
                                            columnNumber: 13,
                                          },
                                          this,
                                        )
                                      : Bs &&
                                        Bs.recipes.length > 1 &&
                                        t.jsxDEV(
                                          "section",
                                          {
                                            className: "scroll-mt-32",
                                            children: [
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "flex items-center gap-3 mb-6",
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md",
                                                        children: "2",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2160,
                                                        columnNumber: 19,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "h3",
                                                      {
                                                        className:
                                                          "text-xl font-serif tracking-tight text-stone-900",
                                                        children:
                                                          "Select Variation",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2161,
                                                        columnNumber: 19,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2159,
                                                  columnNumber: 17,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "grid grid-cols-1 sm:grid-cols-2 gap-4",
                                                  children: Bs.recipes.map(
                                                    (ae) =>
                                                      t.jsxDEV(
                                                        Vn.button,
                                                        {
                                                          whileHover: {
                                                            scale: 1.02,
                                                          },
                                                          whileTap: {
                                                            scale: 0.98,
                                                          },
                                                          layout: !0,
                                                          type: "button",
                                                          onClick: () =>
                                                            yt(ae.id),
                                                          className: `p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${Ve === ae.id ? "border-stone-900 bg-stone-900/5 shadow-md ring-2 ring-stone-900/10" : "border-stone-200 bg-white hover:border-stone-300"}`,
                                                          children: [
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "flex justify-between items-start mb-2",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "h4",
                                                                    {
                                                                      className:
                                                                        "font-bold text-stone-900 pr-4 leading-tight",
                                                                      children:
                                                                        ae.name,
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2177,
                                                                      columnNumber: 25,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  Ve ===
                                                                    ae.id &&
                                                                    t.jsxDEV(
                                                                      rn,
                                                                      {
                                                                        className:
                                                                          "text-stone-900 shrink-0",
                                                                        size: 20,
                                                                      },
                                                                      void 0,
                                                                      !1,
                                                                      {
                                                                        fileName:
                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                        lineNumber: 2178,
                                                                        columnNumber: 60,
                                                                      },
                                                                      this,
                                                                    ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2176,
                                                                columnNumber: 23,
                                                              },
                                                              this,
                                                            ),
                                                            (() => {
                                                              const Fe =
                                                                gs(
                                                                  ae.imageUrl,
                                                                ) ||
                                                                (ae.name
                                                                  .toLowerCase()
                                                                  .includes(
                                                                    "chelsea",
                                                                  )
                                                                  ? ae.name
                                                                      .toLowerCase()
                                                                      .includes(
                                                                        "double",
                                                                      )
                                                                    ? SD
                                                                    : ae.name
                                                                          .toLowerCase()
                                                                          .includes(
                                                                            "mini",
                                                                          )
                                                                      ? jD
                                                                      : kh
                                                                  : "");
                                                              return Fe
                                                                ? t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "mt-2 mb-3 w-full h-44 rounded-lg overflow-hidden bg-stone-50 border border-stone-200/50",
                                                                      children:
                                                                        t.jsxDEV(
                                                                          "img",
                                                                          {
                                                                            src:
                                                                              Fe ||
                                                                              void 0,
                                                                            alt: ae.name,
                                                                            loading:
                                                                              "lazy",
                                                                            decoding:
                                                                              "async",
                                                                            className:
                                                                              "w-full h-full object-contain object-center scale-[1.15]",
                                                                            referrerPolicy:
                                                                              "no-referrer",
                                                                            onError:
                                                                              Rn,
                                                                          },
                                                                          void 0,
                                                                          !1,
                                                                          {
                                                                            fileName:
                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                            lineNumber: 2186,
                                                                            columnNumber: 29,
                                                                          },
                                                                          this,
                                                                        ),
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2185,
                                                                      columnNumber: 27,
                                                                    },
                                                                    this,
                                                                  )
                                                                : t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "mt-2 mb-3 w-full h-44 rounded-lg bg-stone-100/50 flex flex-col items-center justify-center text-stone-300 border border-stone-200/50 border-dashed",
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            $s,
                                                                            {
                                                                              size: 32,
                                                                              className:
                                                                                "mb-2 opacity-40",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2198,
                                                                              columnNumber: 29,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "span",
                                                                            {
                                                                              className:
                                                                                "text-[10px] font-medium uppercase tracking-wider opacity-60",
                                                                              children:
                                                                                "No Photo",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2199,
                                                                              columnNumber: 29,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2197,
                                                                      columnNumber: 27,
                                                                    },
                                                                    this,
                                                                  );
                                                            })(),
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "mt-auto pt-3 border-t border-stone-200/60 flex justify-between items-center",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "span",
                                                                    {
                                                                      className:
                                                                        "text-xs font-semibold text-stone-500 uppercase tracking-wider",
                                                                      children:
                                                                        ae.name.toLowerCase() ===
                                                                        Bs.baseName.toLowerCase()
                                                                          ? "Base Model"
                                                                          : "Variation",
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2205,
                                                                      columnNumber: 25,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "span",
                                                                    {
                                                                      className:
                                                                        "font-semibold text-stone-900",
                                                                      children:
                                                                        [
                                                                          "$",
                                                                          (typeof ae.retailPrice ==
                                                                          "number"
                                                                            ? ae.retailPrice
                                                                            : parseFloat(
                                                                                String(
                                                                                  ae.retailPrice,
                                                                                ),
                                                                              ) ||
                                                                              0
                                                                          ).toFixed(
                                                                            2,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2208,
                                                                      columnNumber: 25,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2204,
                                                                columnNumber: 23,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        ae.id,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2166,
                                                          columnNumber: 21,
                                                        },
                                                        this,
                                                      ),
                                                  ),
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2164,
                                                  columnNumber: 17,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 2158,
                                            columnNumber: 15,
                                          },
                                          this,
                                        ),
                                    !as &&
                                      (!Bs || Bs.recipes.length <= 1) &&
                                      t.jsxDEV(
                                        "div",
                                        {
                                          className:
                                            "text-center py-16 bg-white rounded-xl border border-stone-200 shadow-sm",
                                          children: [
                                            t.jsxDEV(
                                              "div",
                                              {
                                                className:
                                                  "w-14 h-14 bg-stone-50 border border-stone-100 rounded-full flex items-center justify-center mx-auto mb-4 text-stone-400",
                                                children: t.jsxDEV(
                                                  rn,
                                                  {
                                                    size: 24,
                                                    className: "text-stone-300",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2222,
                                                    columnNumber: 22,
                                                  },
                                                  this,
                                                ),
                                              },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2221,
                                                columnNumber: 20,
                                              },
                                              this,
                                            ),
                                            t.jsxDEV(
                                              "h4",
                                              {
                                                className:
                                                  "text-stone-900 font-bold mb-1 text-lg",
                                                children: "Standard Model",
                                              },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2224,
                                                columnNumber: 20,
                                              },
                                              this,
                                            ),
                                            t.jsxDEV(
                                              "p",
                                              {
                                                className:
                                                  "text-stone-500 font-medium text-sm",
                                                children:
                                                  "This bag model does not require additional structural variations.",
                                              },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2225,
                                                columnNumber: 20,
                                              },
                                              this,
                                            ),
                                          ],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 2220,
                                          columnNumber: 17,
                                        },
                                        this,
                                      ),
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className:
                                          "mt-8 flex justify-between items-center border-t border-stone-200 pt-6",
                                        children: [
                                          t.jsxDEV(
                                            Vn.button,
                                            {
                                              whileHover: { scale: 1.02 },
                                              whileTap: { scale: 0.98 },
                                              layout: !0,
                                              type: "button",
                                              onClick: () => {
                                                (window.scrollTo({
                                                  top: 0,
                                                  behavior: "smooth",
                                                }),
                                                  L(1));
                                              },
                                              className:
                                                "px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors",
                                              children: "← Back",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2229,
                                              columnNumber: 17,
                                            },
                                            this,
                                          ),
                                          t.jsxDEV(
                                            Vn.button,
                                            {
                                              whileHover: { scale: 1.02 },
                                              whileTap: { scale: 0.98 },
                                              layout: !0,
                                              type: "button",
                                              onClick: () => {
                                                (window.scrollTo({
                                                  top: 0,
                                                  behavior: "smooth",
                                                }),
                                                  L(3));
                                              },
                                              className:
                                                "bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98]",
                                              children: "Continue to Color →",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2230,
                                              columnNumber: 17,
                                            },
                                            this,
                                          ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2228,
                                        columnNumber: 14,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                "step2",
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 1830,
                                  columnNumber: 11,
                                },
                                this,
                              ),
                            O === 3 &&
                              t.jsxDEV(
                                Vn.div,
                                {
                                  initial: { opacity: 0, y: 15 },
                                  animate: { opacity: 1, y: 0 },
                                  exit: { opacity: 0, y: -15 },
                                  transition: {
                                    duration: 0.3,
                                    ease: "easeOut",
                                  },
                                  className: "w-full",
                                  children: [
                                    t.jsxDEV(
                                      "section",
                                      {
                                        className: "scroll-mt-32",
                                        children: [
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "flex items-center justify-between mb-4",
                                              children: t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "flex items-center gap-3",
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md",
                                                        children: "3",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2248,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        children: [
                                                          t.jsxDEV(
                                                            "h3",
                                                            {
                                                              className:
                                                                "text-xl font-serif tracking-tight text-stone-900",
                                                              children:
                                                                "Select Color & Yarn Tier",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2250,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "p",
                                                            {
                                                              className:
                                                                "text-xs text-stone-500 font-medium",
                                                              children:
                                                                "Choose from our curated basic colorways or upgrade to a luxury premium yarn",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2251,
                                                              columnNumber: 19,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2249,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2247,
                                                  columnNumber: 15,
                                                },
                                                this,
                                              ),
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2246,
                                              columnNumber: 13,
                                            },
                                            this,
                                          ),
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "bg-white p-1.5 rounded-xl border border-stone-200 shadow-sm flex items-center mb-4 overflow-hidden",
                                              children: [
                                                t.jsxDEV(
                                                  Vn.button,
                                                  {
                                                    whileHover: { scale: 1.02 },
                                                    whileTap: { scale: 0.98 },
                                                    layout: !0,
                                                    type: "button",
                                                    onClick: () => $e("preset"),
                                                    className: `flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${Te === "preset" ? "bg-stone-900 text-white shadow-md" : "text-stone-600 hover:bg-stone-50"}`,
                                                    children:
                                                      "Curated Yarn Catalog",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2258,
                                                    columnNumber: 16,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  Vn.button,
                                                  {
                                                    whileHover: { scale: 1.02 },
                                                    whileTap: { scale: 0.98 },
                                                    layout: !0,
                                                    type: "button",
                                                    onClick: () => $e("custom"),
                                                    className: `flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all cursor-pointer ${Te === "custom" ? "bg-stone-900 text-white shadow-md" : "text-stone-600 hover:bg-stone-50"}`,
                                                    children: "Custom Request",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2265,
                                                    columnNumber: 16,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2257,
                                              columnNumber: 13,
                                            },
                                            this,
                                          ),
                                          Te === "preset"
                                            ? t.jsxDEV(
                                                "div",
                                                {
                                                  className: "space-y-6",
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-100/60 p-2.5 rounded-xl border border-stone-200/80",
                                                        children: t.jsxDEV(
                                                          "div",
                                                          {
                                                            className:
                                                              "flex flex-wrap items-center gap-2",
                                                            children: [
                                                              t.jsxDEV(
                                                                "span",
                                                                {
                                                                  className:
                                                                    "text-xs font-semibold text-stone-400 mr-1 uppercase tracking-wider",
                                                                  children:
                                                                    "Filter:",
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2279,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                              t.jsxDEV(
                                                                Vn.button,
                                                                {
                                                                  whileHover: {
                                                                    scale: 1.02,
                                                                  },
                                                                  whileTap: {
                                                                    scale: 0.98,
                                                                  },
                                                                  layout: !0,
                                                                  type: "button",
                                                                  onClick: () =>
                                                                    Wt("all"),
                                                                  className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${ms === "all" ? "bg-stone-900 text-white shadow-sm ring-2 ring-stone-900/20" : "bg-white text-stone-600 border border-stone-200 hover:border-stone-300 hover:bg-stone-50"}`,
                                                                  children: [
                                                                    "All Colors (",
                                                                    hn.length,
                                                                    ")",
                                                                  ],
                                                                },
                                                                void 0,
                                                                !0,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2281,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                              Qn.length > 0 &&
                                                                t.jsxDEV(
                                                                  Vn.button,
                                                                  {
                                                                    whileHover:
                                                                      {
                                                                        scale: 1.02,
                                                                      },
                                                                    whileTap: {
                                                                      scale: 0.98,
                                                                    },
                                                                    layout: !0,
                                                                    type: "button",
                                                                    onClick:
                                                                      () =>
                                                                        Wt(
                                                                          "basic",
                                                                        ),
                                                                    className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${ms === "basic" ? "bg-stone-800 text-white shadow-sm ring-2 ring-stone-800/20" : "bg-white text-stone-700 border border-stone-200 hover:border-stone-300 hover:bg-stone-50"}`,
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          children:
                                                                            [
                                                                              "🧶 Basic (",
                                                                              Qn.length,
                                                                              ")",
                                                                            ],
                                                                        },
                                                                        void 0,
                                                                        !0,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2302,
                                                                          columnNumber: 25,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          className:
                                                                            "text-[10px] opacity-80 font-normal",
                                                                          children:
                                                                            "($0)",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2303,
                                                                          columnNumber: 25,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2293,
                                                                    columnNumber: 23,
                                                                  },
                                                                  this,
                                                                ),
                                                              Wn.length > 0 &&
                                                                t.jsxDEV(
                                                                  Vn.button,
                                                                  {
                                                                    whileHover:
                                                                      {
                                                                        scale: 1.02,
                                                                      },
                                                                    whileTap: {
                                                                      scale: 0.98,
                                                                    },
                                                                    layout: !0,
                                                                    type: "button",
                                                                    onClick:
                                                                      () =>
                                                                        Wt(
                                                                          "premium",
                                                                        ),
                                                                    className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${ms === "premium" ? "bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/20" : "bg-amber-50/70 text-amber-900 border border-amber-200 hover:bg-amber-100/70"}`,
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        Us,
                                                                        {
                                                                          size: 12,
                                                                          className:
                                                                            ms ===
                                                                            "premium"
                                                                              ? "text-amber-200"
                                                                              : "text-amber-600",
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2316,
                                                                          columnNumber: 25,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      t.jsxDEV(
                                                                        "span",
                                                                        {
                                                                          children:
                                                                            [
                                                                              "✨ Premium (",
                                                                              Wn.length,
                                                                              ")",
                                                                            ],
                                                                        },
                                                                        void 0,
                                                                        !0,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2317,
                                                                          columnNumber: 25,
                                                                        },
                                                                        this,
                                                                      ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2307,
                                                                    columnNumber: 23,
                                                                  },
                                                                  this,
                                                                ),
                                                            ],
                                                          },
                                                          void 0,
                                                          !0,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 2278,
                                                            columnNumber: 19,
                                                          },
                                                          this,
                                                        ),
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2277,
                                                        columnNumber: 17,
                                                      },
                                                      this,
                                                    ),
                                                    (ms === "all" ||
                                                      ms === "premium") &&
                                                      Wn.length > 0 &&
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "space-y-3 bg-amber-50/40 rounded-xl p-4 sm:p-5 border border-amber-200/60 shadow-2xs",
                                                          children: [
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "flex items-center justify-between",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "flex items-center gap-2",
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              className:
                                                                                "w-6 h-6 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs shadow-2xs",
                                                                              children:
                                                                                t.jsxDEV(
                                                                                  Us,
                                                                                  {
                                                                                    size: 13,
                                                                                    className:
                                                                                      "text-amber-700",
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2330,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2329,
                                                                              columnNumber: 25,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              children:
                                                                                [
                                                                                  t.jsxDEV(
                                                                                    "h4",
                                                                                    {
                                                                                      className:
                                                                                        "text-sm font-bold text-stone-900 font-serif",
                                                                                      children:
                                                                                        "✨ Premium & Luxury Yarns",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2333,
                                                                                      columnNumber: 27,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-[11px] text-amber-800 font-medium",
                                                                                      children:
                                                                                        "Includes luxury yarn upgrades",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2334,
                                                                                      columnNumber: 27,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                ],
                                                                            },
                                                                            void 0,
                                                                            !0,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2332,
                                                                              columnNumber: 25,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2328,
                                                                      columnNumber: 23,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "span",
                                                                    {
                                                                      className:
                                                                        "text-[11px] font-bold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-full border border-amber-300/60",
                                                                      children:
                                                                        [
                                                                          Wn.length,
                                                                          " Premium Options",
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2337,
                                                                      columnNumber: 23,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2327,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1",
                                                                children:
                                                                  Wn.map(
                                                                    (ae) => {
                                                                      const Fe =
                                                                          jt ===
                                                                          ae.id,
                                                                        j = qi(
                                                                          ae.name,
                                                                        ),
                                                                        re =
                                                                          Ph(j),
                                                                        oe =
                                                                          ae.imageUrl
                                                                            ? gs(
                                                                                ae.imageUrl,
                                                                              )
                                                                            : "",
                                                                        ct =
                                                                          uo(
                                                                            ae,
                                                                          ),
                                                                        Et =
                                                                          ae.brand ||
                                                                          fi(
                                                                            ae,
                                                                          );
                                                                      return t.jsxDEV(
                                                                        Vn.button,
                                                                        {
                                                                          whileHover:
                                                                            {
                                                                              scale: 1.02,
                                                                            },
                                                                          whileTap:
                                                                            {
                                                                              scale: 0.98,
                                                                            },
                                                                          layout:
                                                                            !0,
                                                                          type: "button",
                                                                          onClick:
                                                                            () =>
                                                                              At(
                                                                                ae.id,
                                                                              ),
                                                                          className: `relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between group ${Fe ? "border-amber-600 bg-white shadow-md ring-4 ring-amber-500/15" : "border-amber-200/80 bg-white hover:border-amber-400 hover:shadow-sm"}`,
                                                                          children:
                                                                            [
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  children:
                                                                                    [
                                                                                      t.jsxDEV(
                                                                                        "div",
                                                                                        {
                                                                                          className:
                                                                                            "w-full aspect-square rounded-xl shadow-inner border border-amber-100 mb-2.5 relative overflow-hidden ",
                                                                                          style:
                                                                                            oe
                                                                                              ? void 0
                                                                                              : re.isPattern
                                                                                                ? {
                                                                                                    backgroundImage:
                                                                                                      re.bg,
                                                                                                    backgroundSize:
                                                                                                      "cover",
                                                                                                  }
                                                                                                : {
                                                                                                    backgroundColor:
                                                                                                      re.bg,
                                                                                                  },
                                                                                          children:
                                                                                            [
                                                                                              oe &&
                                                                                                t.jsxDEV(
                                                                                                  "img",
                                                                                                  {
                                                                                                    src: oe,
                                                                                                    alt: j,
                                                                                                    loading:
                                                                                                      "lazy",
                                                                                                    decoding:
                                                                                                      "async",
                                                                                                    className:
                                                                                                      "absolute inset-0 w-full h-full object-cover",
                                                                                                    referrerPolicy:
                                                                                                      "no-referrer",
                                                                                                    onError:
                                                                                                      (
                                                                                                        _t,
                                                                                                      ) => {
                                                                                                        (Rn(
                                                                                                          _t,
                                                                                                        ),
                                                                                                          _t
                                                                                                            .currentTarget
                                                                                                            .style
                                                                                                            .display ===
                                                                                                            "none" &&
                                                                                                            ((_t.currentTarget.parentElement.style.background =
                                                                                                              (re.isPattern,
                                                                                                              re.bg)),
                                                                                                            re.isPattern &&
                                                                                                              (_t.currentTarget.parentElement.style.backgroundSize =
                                                                                                                "cover")));
                                                                                                      },
                                                                                                  },
                                                                                                  void 0,
                                                                                                  !1,
                                                                                                  {
                                                                                                    fileName:
                                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                                    lineNumber: 2368,
                                                                                                    columnNumber: 35,
                                                                                                  },
                                                                                                  this,
                                                                                                ),
                                                                                              t.jsxDEV(
                                                                                                "div",
                                                                                                {
                                                                                                  className:
                                                                                                    "absolute top-1.5 left-1.5 bg-amber-900/90 text-amber-100 backdrop-blur-xs text-[10px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1 shadow-2xs z-10",
                                                                                                  children:
                                                                                                    [
                                                                                                      t.jsxDEV(
                                                                                                        Us,
                                                                                                        {
                                                                                                          size: 9,
                                                                                                        },
                                                                                                        void 0,
                                                                                                        !1,
                                                                                                        {
                                                                                                          fileName:
                                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                                          lineNumber: 2385,
                                                                                                          columnNumber: 35,
                                                                                                        },
                                                                                                        this,
                                                                                                      ),
                                                                                                      t.jsxDEV(
                                                                                                        "span",
                                                                                                        {
                                                                                                          children:
                                                                                                            [
                                                                                                              "+$",
                                                                                                              ct.toFixed(
                                                                                                                2,
                                                                                                              ),
                                                                                                            ],
                                                                                                        },
                                                                                                        void 0,
                                                                                                        !0,
                                                                                                        {
                                                                                                          fileName:
                                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                                          lineNumber: 2386,
                                                                                                          columnNumber: 35,
                                                                                                        },
                                                                                                        this,
                                                                                                      ),
                                                                                                    ],
                                                                                                },
                                                                                                void 0,
                                                                                                !0,
                                                                                                {
                                                                                                  fileName:
                                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                                  lineNumber: 2384,
                                                                                                  columnNumber: 33,
                                                                                                },
                                                                                                this,
                                                                                              ),
                                                                                            ],
                                                                                        },
                                                                                        void 0,
                                                                                        !0,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2363,
                                                                                          columnNumber: 31,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                      t.jsxDEV(
                                                                                        "p",
                                                                                        {
                                                                                          className:
                                                                                            "text-sm font-bold text-stone-900 leading-snug line-clamp-2",
                                                                                          children:
                                                                                            j,
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2389,
                                                                                          columnNumber: 31,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                      Et &&
                                                                                        t.jsxDEV(
                                                                                          "p",
                                                                                          {
                                                                                            className:
                                                                                              "text-[11px] text-stone-400 font-medium truncate mt-0.5",
                                                                                            children:
                                                                                              Et,
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2391,
                                                                                            columnNumber: 33,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                    ],
                                                                                },
                                                                                void 0,
                                                                                !0,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 2362,
                                                                                  columnNumber: 29,
                                                                                },
                                                                                this,
                                                                              ),
                                                                              t.jsxDEV(
                                                                                "div",
                                                                                {
                                                                                  className:
                                                                                    "mt-2 pt-2 border-t border-amber-100/70 flex items-center justify-between",
                                                                                  children:
                                                                                    [
                                                                                      t.jsxDEV(
                                                                                        "span",
                                                                                        {
                                                                                          className:
                                                                                            "text-[10px] font-bold text-amber-900 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200",
                                                                                          children:
                                                                                            "Upgrade",
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2396,
                                                                                          columnNumber: 31,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                      t.jsxDEV(
                                                                                        "span",
                                                                                        {
                                                                                          className:
                                                                                            "text-xs font-bold text-amber-950",
                                                                                          children:
                                                                                            [
                                                                                              "+$",
                                                                                              ct.toFixed(
                                                                                                2,
                                                                                              ),
                                                                                            ],
                                                                                        },
                                                                                        void 0,
                                                                                        !0,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2399,
                                                                                          columnNumber: 31,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                    ],
                                                                                },
                                                                                void 0,
                                                                                !0,
                                                                                {
                                                                                  fileName:
                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                  lineNumber: 2395,
                                                                                  columnNumber: 29,
                                                                                },
                                                                                this,
                                                                              ),
                                                                              Fe &&
                                                                                t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "absolute top-2 right-2 bg-amber-600 text-white rounded-full p-0.5 shadow-sm",
                                                                                    children:
                                                                                      t.jsxDEV(
                                                                                        rn,
                                                                                        {
                                                                                          size: 16,
                                                                                        },
                                                                                        void 0,
                                                                                        !1,
                                                                                        {
                                                                                          fileName:
                                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                          lineNumber: 2406,
                                                                                          columnNumber: 33,
                                                                                        },
                                                                                        this,
                                                                                      ),
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2405,
                                                                                    columnNumber: 31,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                            ],
                                                                        },
                                                                        ae.id,
                                                                        !0,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2352,
                                                                          columnNumber: 27,
                                                                        },
                                                                        this,
                                                                      );
                                                                    },
                                                                  ),
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2342,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2326,
                                                          columnNumber: 19,
                                                        },
                                                        this,
                                                      ),
                                                    (ms === "all" ||
                                                      ms === "basic") &&
                                                      Qn.length > 0 &&
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "space-y-3 bg-white rounded-xl p-4 sm:p-5 border border-stone-200 shadow-2xs",
                                                          children: [
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "flex items-center justify-between",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "flex items-center gap-2",
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              className:
                                                                                "w-6 h-6 rounded-lg bg-stone-100 text-stone-800 flex items-center justify-center font-bold text-xs shadow-2xs",
                                                                              children:
                                                                                "🧶",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2421,
                                                                              columnNumber: 25,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              children:
                                                                                [
                                                                                  t.jsxDEV(
                                                                                    "h4",
                                                                                    {
                                                                                      className:
                                                                                        "text-sm font-bold text-stone-900 font-serif",
                                                                                      children:
                                                                                        "Basic & Classic Colorways",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2425,
                                                                                      columnNumber: 27,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-[11px] text-stone-500 font-medium",
                                                                                      children:
                                                                                        "Standard yarn colors included in the base price ($0 surcharge)",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2426,
                                                                                      columnNumber: 27,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                ],
                                                                            },
                                                                            void 0,
                                                                            !0,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2424,
                                                                              columnNumber: 25,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2420,
                                                                      columnNumber: 23,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "span",
                                                                    {
                                                                      className:
                                                                        "text-[11px] font-semibold text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full border border-stone-200",
                                                                      children:
                                                                        [
                                                                          Qn.length,
                                                                          " Included Colors",
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2429,
                                                                      columnNumber: 23,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2419,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1",
                                                                children:
                                                                  Qn.map(
                                                                    (ae) => {
                                                                      const Fe =
                                                                          jt ===
                                                                          ae.id,
                                                                        j = qi(
                                                                          ae.name,
                                                                        ),
                                                                        re =
                                                                          Ph(j),
                                                                        oe =
                                                                          ae.imageUrl
                                                                            ? gs(
                                                                                ae.imageUrl,
                                                                              )
                                                                            : "";
                                                                      return (
                                                                        ae.brand ||
                                                                          fi(
                                                                            ae,
                                                                          ),
                                                                        t.jsxDEV(
                                                                          Vn.button,
                                                                          {
                                                                            whileHover:
                                                                              {
                                                                                scale: 1.02,
                                                                              },
                                                                            whileTap:
                                                                              {
                                                                                scale: 0.98,
                                                                              },
                                                                            layout:
                                                                              !0,
                                                                            type: "button",
                                                                            onClick:
                                                                              () =>
                                                                                At(
                                                                                  ae.id,
                                                                                ),
                                                                            className: `relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${Fe ? "border-stone-900 bg-stone-900/5 shadow-md ring-4 ring-stone-900/10" : "border-stone-200 bg-white hover:border-stone-300 hover:shadow-2xs"}`,
                                                                            children:
                                                                              [
                                                                                t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    children:
                                                                                      [
                                                                                        t.jsxDEV(
                                                                                          "div",
                                                                                          {
                                                                                            className:
                                                                                              "w-full aspect-square rounded-xl shadow-inner border border-stone-200/50 mb-2.5 relative overflow-hidden ",
                                                                                            style:
                                                                                              oe
                                                                                                ? void 0
                                                                                                : re.isPattern
                                                                                                  ? {
                                                                                                      backgroundImage:
                                                                                                        re.bg,
                                                                                                      backgroundSize:
                                                                                                        "cover",
                                                                                                    }
                                                                                                  : {
                                                                                                      backgroundColor:
                                                                                                        re.bg,
                                                                                                    },
                                                                                            children:
                                                                                              oe &&
                                                                                              t.jsxDEV(
                                                                                                "img",
                                                                                                {
                                                                                                  src: oe,
                                                                                                  alt: j,
                                                                                                  loading:
                                                                                                    "lazy",
                                                                                                  decoding:
                                                                                                    "async",
                                                                                                  className:
                                                                                                    "absolute inset-0 w-full h-full object-cover",
                                                                                                  referrerPolicy:
                                                                                                    "no-referrer",
                                                                                                  onError:
                                                                                                    (
                                                                                                      ct,
                                                                                                    ) => {
                                                                                                      (Rn(
                                                                                                        ct,
                                                                                                      ),
                                                                                                        ct
                                                                                                          .currentTarget
                                                                                                          .style
                                                                                                          .display ===
                                                                                                          "none" &&
                                                                                                          ((ct.currentTarget.parentElement.style.background =
                                                                                                            (re.isPattern,
                                                                                                            re.bg)),
                                                                                                          re.isPattern &&
                                                                                                            (ct.currentTarget.parentElement.style.backgroundSize =
                                                                                                              "cover")));
                                                                                                    },
                                                                                                },
                                                                                                void 0,
                                                                                                !1,
                                                                                                {
                                                                                                  fileName:
                                                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                                  lineNumber: 2459,
                                                                                                  columnNumber: 35,
                                                                                                },
                                                                                                this,
                                                                                              ),
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2454,
                                                                                            columnNumber: 31,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                        t.jsxDEV(
                                                                                          "p",
                                                                                          {
                                                                                            className:
                                                                                              "text-sm font-bold text-stone-900 leading-snug line-clamp-2",
                                                                                            children:
                                                                                              j,
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2476,
                                                                                            columnNumber: 31,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                      ],
                                                                                  },
                                                                                  void 0,
                                                                                  !0,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2453,
                                                                                    columnNumber: 29,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                                t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "mt-2 pt-2 border-t border-stone-100 flex items-center justify-between",
                                                                                    children:
                                                                                      [
                                                                                        t.jsxDEV(
                                                                                          "span",
                                                                                          {
                                                                                            className:
                                                                                              "text-[10px] font-medium text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200",
                                                                                            children:
                                                                                              "Included",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2480,
                                                                                            columnNumber: 31,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                        t.jsxDEV(
                                                                                          "span",
                                                                                          {
                                                                                            className:
                                                                                              "text-xs font-semibold text-stone-600",
                                                                                            children:
                                                                                              "$0.00",
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2483,
                                                                                            columnNumber: 31,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                      ],
                                                                                  },
                                                                                  void 0,
                                                                                  !0,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2479,
                                                                                    columnNumber: 29,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                                Fe &&
                                                                                  t.jsxDEV(
                                                                                    "div",
                                                                                    {
                                                                                      className:
                                                                                        "absolute top-2 right-2 bg-stone-900 text-white rounded-full p-0.5 shadow-sm",
                                                                                      children:
                                                                                        t.jsxDEV(
                                                                                          rn,
                                                                                          {
                                                                                            size: 16,
                                                                                          },
                                                                                          void 0,
                                                                                          !1,
                                                                                          {
                                                                                            fileName:
                                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                            lineNumber: 2490,
                                                                                            columnNumber: 33,
                                                                                          },
                                                                                          this,
                                                                                        ),
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2489,
                                                                                      columnNumber: 31,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                              ],
                                                                          },
                                                                          ae.id,
                                                                          !0,
                                                                          {
                                                                            fileName:
                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                            lineNumber: 2443,
                                                                            columnNumber: 27,
                                                                          },
                                                                          this,
                                                                        )
                                                                      );
                                                                    },
                                                                  ),
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2434,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2418,
                                                          columnNumber: 19,
                                                        },
                                                        this,
                                                      ),
                                                    hn.length === 0 &&
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "text-center py-10 bg-white rounded-xl border border-stone-200 p-6 space-y-2",
                                                          children: [
                                                            t.jsxDEV(
                                                              "p",
                                                              {
                                                                className:
                                                                  "text-sm font-semibold text-stone-700",
                                                                children:
                                                                  "No yarn colors match your current filter.",
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2502,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "p",
                                                              {
                                                                className:
                                                                  "text-xs text-stone-400",
                                                                children:
                                                                  'Try turning off "Hiding Sold Out Yarns" or switching your filter tier.',
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2503,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "button",
                                                              {
                                                                type: "button",
                                                                onClick: () => {
                                                                  Wt("all");
                                                                },
                                                                className:
                                                                  "mt-2 text-xs font-bold text-stone-900 underline cursor-pointer",
                                                                children: [
                                                                  "Show All ",
                                                                  hs.length,
                                                                  " Colors",
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2504,
                                                                columnNumber: 21,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2501,
                                                          columnNumber: 19,
                                                        },
                                                        this,
                                                      ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2275,
                                                  columnNumber: 15,
                                                },
                                                this,
                                              )
                                            : t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "bg-white p-6 rounded-xl border border-stone-200 shadow-sm",
                                                  children: t.jsxDEV(
                                                    "label",
                                                    {
                                                      className: "block mb-4",
                                                      children: [
                                                        t.jsxDEV(
                                                          "span",
                                                          {
                                                            className:
                                                              "block text-sm font-bold text-stone-900 mb-1",
                                                            children:
                                                              "Describe Your Custom Colorway or Blend",
                                                          },
                                                          void 0,
                                                          !1,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 2519,
                                                            columnNumber: 19,
                                                          },
                                                          this,
                                                        ),
                                                        t.jsxDEV(
                                                          "p",
                                                          {
                                                            className:
                                                              "text-sm text-stone-500 mb-4",
                                                            children:
                                                              "Looking for a specific shade, multi-color mix, or unique yarn composition? Let us know what you have in mind.",
                                                          },
                                                          void 0,
                                                          !1,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 2520,
                                                            columnNumber: 19,
                                                          },
                                                          this,
                                                        ),
                                                        t.jsxDEV(
                                                          "textarea",
                                                          {
                                                            value: qe,
                                                            onChange: (ae) =>
                                                              ts(
                                                                ae.target.value,
                                                              ),
                                                            placeholder:
                                                              "E.g., A deep emerald green, or a mix of black and gold with subtle metallic sparkle...",
                                                            rows: 4,
                                                            className:
                                                              "w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all resize-none shadow-inner text-sm",
                                                          },
                                                          void 0,
                                                          !1,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 2521,
                                                            columnNumber: 19,
                                                          },
                                                          this,
                                                        ),
                                                      ],
                                                    },
                                                    void 0,
                                                    !0,
                                                    {
                                                      fileName:
                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                      lineNumber: 2518,
                                                      columnNumber: 17,
                                                    },
                                                    this,
                                                  ),
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2517,
                                                  columnNumber: 15,
                                                },
                                                this,
                                              ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2245,
                                        columnNumber: 11,
                                      },
                                      this,
                                    ),
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className:
                                          "mt-8 flex justify-between items-center border-t border-stone-200 pt-6",
                                        children: [
                                          t.jsxDEV(
                                            "button",
                                            {
                                              type: "button",
                                              onClick: () => {
                                                (window.scrollTo({
                                                  top: 0,
                                                  behavior: "smooth",
                                                }),
                                                  L(2));
                                              },
                                              className:
                                                "px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors cursor-pointer",
                                              children: "← Back",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2534,
                                              columnNumber: 17,
                                            },
                                            this,
                                          ),
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "flex items-center gap-3",
                                              children: t.jsxDEV(
                                                "button",
                                                {
                                                  type: "button",
                                                  onClick: () => {
                                                    (window.scrollTo({
                                                      top: 0,
                                                      behavior: "smooth",
                                                    }),
                                                      L(4));
                                                  },
                                                  className:
                                                    "bg-stone-900 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-stone-800 shadow-md transition-all active:scale-[0.98] flex items-center gap-2 cursor-pointer",
                                                  children: [
                                                    t.jsxDEV(
                                                      $s,
                                                      { size: 17 },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2537,
                                                        columnNumber: 21,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        children:
                                                          "Proceed to Checkout →",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2538,
                                                        columnNumber: 21,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2536,
                                                  columnNumber: 19,
                                                },
                                                this,
                                              ),
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2535,
                                              columnNumber: 17,
                                            },
                                            this,
                                          ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2533,
                                        columnNumber: 24,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                "step3",
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 2236,
                                  columnNumber: 11,
                                },
                                this,
                              ),
                            O === 4 &&
                              t.jsxDEV(
                                Vn.div,
                                {
                                  initial: { opacity: 0, y: 15 },
                                  animate: { opacity: 1, y: 0 },
                                  exit: { opacity: 0, y: -15 },
                                  transition: {
                                    duration: 0.3,
                                    ease: "easeOut",
                                  },
                                  className: "w-full",
                                  children: [
                                    t.jsxDEV(
                                      "section",
                                      {
                                        id: "step-4-details",
                                        className: "scroll-mt-32",
                                        children: [
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "flex items-center gap-3 mb-6",
                                              children: [
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    className:
                                                      "w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center text-sm font-bold shadow-md",
                                                    children: "4",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2557,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    children: [
                                                      t.jsxDEV(
                                                        "h3",
                                                        {
                                                          className:
                                                            "text-xl font-serif tracking-tight text-stone-900",
                                                          children:
                                                            "Checkout & Delivery Details",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2559,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "p",
                                                        {
                                                          className:
                                                            "text-xs text-stone-500 font-medium",
                                                          children:
                                                            "Provide your contact and delivery info to finalize your purchase.",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2560,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2558,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2556,
                                              columnNumber: 13,
                                            },
                                            this,
                                          ),
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "bg-white p-6 sm:p-8 rounded-xl border border-stone-200 shadow-sm space-y-5",
                                              children: [
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    children: [
                                                      t.jsxDEV(
                                                        "label",
                                                        {
                                                          className:
                                                            "block text-sm font-bold text-stone-900 mb-2",
                                                          children:
                                                            "Full Name *",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2566,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className: "relative",
                                                          children: [
                                                            t.jsxDEV(
                                                              o1,
                                                              {
                                                                className:
                                                                  "absolute left-4 top-1/2 -translate-y-1/2 text-stone-400",
                                                                size: 18,
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2568,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "input",
                                                              {
                                                                type: "text",
                                                                required: !0,
                                                                value: Yt,
                                                                onChange: (
                                                                  ae,
                                                                ) =>
                                                                  ss(
                                                                    ae.target
                                                                      .value,
                                                                  ),
                                                                placeholder:
                                                                  "Jane Doe",
                                                                className:
                                                                  "w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3.5 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all font-medium",
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2569,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2567,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2565,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    children: [
                                                      t.jsxDEV(
                                                        "label",
                                                        {
                                                          className:
                                                            "block text-sm font-bold text-stone-900 mb-2",
                                                          children:
                                                            "Delivery Method",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2581,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "grid grid-cols-2 gap-3",
                                                          children: [
                                                            t.jsxDEV(
                                                              "button",
                                                              {
                                                                type: "button",
                                                                onClick: () => {
                                                                  (_(
                                                                    "shipping",
                                                                  ),
                                                                    de(
                                                                      S !==
                                                                        void 0
                                                                        ? S
                                                                        : 10,
                                                                    ));
                                                                },
                                                                className: `p-3.5 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${ye === "shipping" ? "border-stone-900 bg-stone-50 shadow-xs" : "border-stone-200 bg-white hover:border-stone-300"}`,
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              className:
                                                                                "font-bold text-stone-900 text-sm flex items-center gap-1.5",
                                                                              children:
                                                                                [
                                                                                  t.jsxDEV(
                                                                                    Vo,
                                                                                    {
                                                                                      size: 14,
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2597,
                                                                                      columnNumber: 25,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                  t.jsxDEV(
                                                                                    "span",
                                                                                    {
                                                                                      children:
                                                                                        "Shipping",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2598,
                                                                                      columnNumber: 25,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                ],
                                                                            },
                                                                            void 0,
                                                                            !0,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2596,
                                                                              columnNumber: 23,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              className:
                                                                                "text-xs text-stone-500 mt-0.5",
                                                                              children:
                                                                                (S !==
                                                                                void 0
                                                                                  ? S
                                                                                  : 10) >
                                                                                0
                                                                                  ? `+$${(S !== void 0 ? S : 10).toFixed(2)} Flat Rate`
                                                                                  : "Free Shipping",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2600,
                                                                              columnNumber: 23,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2595,
                                                                      columnNumber: 21,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  ye ===
                                                                    "shipping" &&
                                                                    t.jsxDEV(
                                                                      rn,
                                                                      {
                                                                        size: 18,
                                                                        className:
                                                                          "text-stone-900",
                                                                      },
                                                                      void 0,
                                                                      !1,
                                                                      {
                                                                        fileName:
                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                        lineNumber: 2606,
                                                                        columnNumber: 55,
                                                                      },
                                                                      this,
                                                                    ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2583,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "button",
                                                              {
                                                                type: "button",
                                                                onClick: () => {
                                                                  (_("pickup"),
                                                                    de(0));
                                                                },
                                                                className: `p-3.5 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${ye === "pickup" ? "border-stone-900 bg-stone-50 shadow-xs" : "border-stone-200 bg-white hover:border-stone-300"}`,
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              className:
                                                                                "font-bold text-stone-900 text-sm flex items-center gap-1.5",
                                                                              children:
                                                                                [
                                                                                  t.jsxDEV(
                                                                                    $s,
                                                                                    {
                                                                                      size: 14,
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2622,
                                                                                      columnNumber: 25,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                  t.jsxDEV(
                                                                                    "span",
                                                                                    {
                                                                                      children:
                                                                                        "Local Pickup",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                      lineNumber: 2623,
                                                                                      columnNumber: 25,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                ],
                                                                            },
                                                                            void 0,
                                                                            !0,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2621,
                                                                              columnNumber: 23,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              className:
                                                                                "text-xs text-emerald-600 font-semibold mt-0.5",
                                                                              children:
                                                                                "Free",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                              lineNumber: 2625,
                                                                              columnNumber: 23,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2620,
                                                                      columnNumber: 21,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  ye ===
                                                                    "pickup" &&
                                                                    t.jsxDEV(
                                                                      rn,
                                                                      {
                                                                        size: 18,
                                                                        className:
                                                                          "text-stone-900",
                                                                      },
                                                                      void 0,
                                                                      !1,
                                                                      {
                                                                        fileName:
                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                        lineNumber: 2627,
                                                                        columnNumber: 53,
                                                                      },
                                                                      this,
                                                                    ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2608,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2582,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2580,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    children: [
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "flex items-center justify-between mb-2",
                                                          children: [
                                                            t.jsxDEV(
                                                              "label",
                                                              {
                                                                className:
                                                                  "block text-sm font-bold text-stone-900",
                                                                children: [
                                                                  "Email Address ",
                                                                  ye ===
                                                                  "shipping"
                                                                    ? "*"
                                                                    : "(Optional)",
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2634,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                            ye === "shipping" &&
                                                              t.jsxDEV(
                                                                "span",
                                                                {
                                                                  className:
                                                                    "text-xs text-stone-500 font-medium",
                                                                  children:
                                                                    "Required for order tracking & updates",
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2638,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2633,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className: "relative",
                                                          children: [
                                                            t.jsxDEV(
                                                              Ir,
                                                              {
                                                                className:
                                                                  "absolute left-4 top-1/2 -translate-y-1/2 text-stone-400",
                                                                size: 18,
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2642,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "input",
                                                              {
                                                                type: "email",
                                                                required:
                                                                  ye ===
                                                                  "shipping",
                                                                value: gt,
                                                                onChange: (
                                                                  ae,
                                                                ) =>
                                                                  Ss(
                                                                    ae.target
                                                                      .value,
                                                                  ),
                                                                placeholder:
                                                                  "jane@example.com",
                                                                className:
                                                                  "w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3.5 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all font-medium",
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2643,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2641,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2632,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    children: [
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "flex items-center justify-between mb-2",
                                                          children: [
                                                            t.jsxDEV(
                                                              "label",
                                                              {
                                                                className:
                                                                  "block text-sm font-bold text-stone-900",
                                                                children: [
                                                                  "Phone / Instagram ",
                                                                  ye ===
                                                                    "pickup" &&
                                                                  !gt
                                                                    ? "*"
                                                                    : "(Optional)",
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2656,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                            ye === "pickup" &&
                                                              t.jsxDEV(
                                                                "span",
                                                                {
                                                                  className:
                                                                    "text-xs text-stone-500 font-medium",
                                                                  children:
                                                                    "For pickup notification",
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2660,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2655,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className: "relative",
                                                          children: [
                                                            t.jsxDEV(
                                                              Qp,
                                                              {
                                                                className:
                                                                  "absolute left-4 top-1/2 -translate-y-1/2 text-stone-400",
                                                                size: 18,
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2664,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "input",
                                                              {
                                                                type: "text",
                                                                required:
                                                                  ye ===
                                                                    "pickup" &&
                                                                  !gt,
                                                                value: Z,
                                                                onChange: (
                                                                  ae,
                                                                ) =>
                                                                  ne(
                                                                    ae.target
                                                                      .value,
                                                                  ),
                                                                placeholder:
                                                                  "(555) 000-0000 or @handle",
                                                                className:
                                                                  "w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3.5 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all font-medium",
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2665,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2663,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2654,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                                ye === "shipping" &&
                                                  t.jsxDEV(
                                                    "div",
                                                    {
                                                      children: [
                                                        t.jsxDEV(
                                                          "div",
                                                          {
                                                            className:
                                                              "flex items-center justify-between mb-2",
                                                            children: [
                                                              t.jsxDEV(
                                                                "label",
                                                                {
                                                                  className:
                                                                    "block text-sm font-bold text-stone-900",
                                                                  children:
                                                                    "Shipping Address *",
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2679,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                              t.jsxDEV(
                                                                "span",
                                                                {
                                                                  className:
                                                                    "text-xs text-stone-500 font-medium",
                                                                  children:
                                                                    "Where should we deliver?",
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2680,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                            ],
                                                          },
                                                          void 0,
                                                          !0,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 2678,
                                                            columnNumber: 19,
                                                          },
                                                          this,
                                                        ),
                                                        t.jsxDEV(
                                                          "div",
                                                          {
                                                            className:
                                                              "relative",
                                                            children: [
                                                              t.jsxDEV(
                                                                Vo,
                                                                {
                                                                  className:
                                                                    "absolute left-4 top-3.5 text-stone-400",
                                                                  size: 18,
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2683,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                              t.jsxDEV(
                                                                "textarea",
                                                                {
                                                                  required: !0,
                                                                  rows: 2,
                                                                  value: ge,
                                                                  onChange: (
                                                                    ae,
                                                                  ) =>
                                                                    Be(
                                                                      ae.target
                                                                        .value,
                                                                    ),
                                                                  placeholder:
                                                                    "Street Address, Apt / Suite, City, State, ZIP code",
                                                                  className:
                                                                    "w-full bg-stone-50 border border-stone-200 rounded-xl pl-11 pr-4 py-3 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all resize-none shadow-inner text-sm font-medium",
                                                                },
                                                                void 0,
                                                                !1,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2684,
                                                                  columnNumber: 21,
                                                                },
                                                                this,
                                                              ),
                                                            ],
                                                          },
                                                          void 0,
                                                          !0,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 2682,
                                                            columnNumber: 19,
                                                          },
                                                          this,
                                                        ),
                                                      ],
                                                    },
                                                    void 0,
                                                    !0,
                                                    {
                                                      fileName:
                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                      lineNumber: 2677,
                                                      columnNumber: 17,
                                                    },
                                                    this,
                                                  ),
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    children: [
                                                      t.jsxDEV(
                                                        "label",
                                                        {
                                                          className:
                                                            "block text-sm font-bold text-stone-900 mb-2",
                                                          children:
                                                            "Additional Notes (Optional)",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2697,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "textarea",
                                                        {
                                                          value: He,
                                                          onChange: (ae) =>
                                                            z(ae.target.value),
                                                          placeholder:
                                                            "Any special requests or sizing notes...",
                                                          rows: 2,
                                                          className:
                                                            "w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-stone-900 focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 transition-all resize-none shadow-inner text-sm",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2698,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2696,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    className:
                                                      "pt-6 mt-6 border-t border-stone-100",
                                                    children: [
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "bg-stone-50/50 rounded-xl p-4 mb-6 border border-stone-200 flex items-center gap-4",
                                                          children: [
                                                            Dn
                                                              ? t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    className:
                                                                      "relative w-16 h-16 rounded-lg overflow-hidden shrink-0 border border-stone-200 shadow-sm",
                                                                    children: [
                                                                      t.jsxDEV(
                                                                        "img",
                                                                        {
                                                                          src:
                                                                            Dn ||
                                                                            void 0,
                                                                          alt: "Preview",
                                                                          loading:
                                                                            "lazy",
                                                                          decoding:
                                                                            "async",
                                                                          className:
                                                                            "absolute inset-0 w-full h-full object-cover",
                                                                          referrerPolicy:
                                                                            "no-referrer",
                                                                          onError:
                                                                            Rn,
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2711,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                      xs.bg &&
                                                                        !xs.isPattern &&
                                                                        t.jsxDEV(
                                                                          t.Fragment,
                                                                          {
                                                                            children:
                                                                              [
                                                                                t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "absolute inset-0 mix-blend-color opacity-70 pointer-events-none transition-colors duration-500",
                                                                                    style:
                                                                                      xs.isPattern
                                                                                        ? {
                                                                                            backgroundImage:
                                                                                              xs.bg,
                                                                                            backgroundSize:
                                                                                              "150px",
                                                                                          }
                                                                                        : {
                                                                                            backgroundColor:
                                                                                              xs.bg,
                                                                                          },
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2722,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                                t.jsxDEV(
                                                                                  "div",
                                                                                  {
                                                                                    className:
                                                                                      "absolute inset-0 mix-blend-multiply opacity-30 pointer-events-none transition-colors duration-500",
                                                                                    style:
                                                                                      xs.isPattern
                                                                                        ? {
                                                                                            backgroundImage:
                                                                                              xs.bg,
                                                                                            backgroundSize:
                                                                                              "150px",
                                                                                          }
                                                                                        : {
                                                                                            backgroundColor:
                                                                                              xs.bg,
                                                                                          },
                                                                                  },
                                                                                  void 0,
                                                                                  !1,
                                                                                  {
                                                                                    fileName:
                                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                                    lineNumber: 2726,
                                                                                    columnNumber: 27,
                                                                                  },
                                                                                  this,
                                                                                ),
                                                                              ],
                                                                          },
                                                                          void 0,
                                                                          !0,
                                                                          {
                                                                            fileName:
                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                            lineNumber: 2721,
                                                                            columnNumber: 25,
                                                                          },
                                                                          this,
                                                                        ),
                                                                      xs.isPattern &&
                                                                        t.jsxDEV(
                                                                          "div",
                                                                          {
                                                                            className:
                                                                              "absolute inset-0 mix-blend-overlay opacity-90 pointer-events-none transition-colors duration-500 bg-repeat ",
                                                                            style:
                                                                              xs.isPattern
                                                                                ? {
                                                                                    backgroundImage:
                                                                                      xs.bg,
                                                                                    backgroundSize:
                                                                                      "150px",
                                                                                  }
                                                                                : {
                                                                                    backgroundColor:
                                                                                      xs.bg,
                                                                                  },
                                                                          },
                                                                          void 0,
                                                                          !1,
                                                                          {
                                                                            fileName:
                                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                            lineNumber: 2733,
                                                                            columnNumber: 25,
                                                                          },
                                                                          this,
                                                                        ),
                                                                    ],
                                                                  },
                                                                  void 0,
                                                                  !0,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2710,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                )
                                                              : t.jsxDEV(
                                                                  "div",
                                                                  {
                                                                    className:
                                                                      "w-16 h-16 rounded-lg bg-stone-200 flex items-center justify-center text-stone-400",
                                                                    children:
                                                                      t.jsxDEV(
                                                                        $s,
                                                                        {
                                                                          size: 24,
                                                                        },
                                                                        void 0,
                                                                        !1,
                                                                        {
                                                                          fileName:
                                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                          lineNumber: 2741,
                                                                          columnNumber: 23,
                                                                        },
                                                                        this,
                                                                      ),
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                    lineNumber: 2740,
                                                                    columnNumber: 21,
                                                                  },
                                                                  this,
                                                                ),
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "h4",
                                                                    {
                                                                      className:
                                                                        "font-bold text-stone-900 leading-tight",
                                                                      children:
                                                                        Jn ||
                                                                        "Custom Bag",
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2745,
                                                                      columnNumber: 21,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "p",
                                                                    {
                                                                      className:
                                                                        "text-xs text-stone-500 mt-0.5",
                                                                      children:
                                                                        [
                                                                          "Color: ",
                                                                          Hn,
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2746,
                                                                      columnNumber: 21,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2744,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2708,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "bg-amber-50/80 rounded-xl p-3.5 border border-amber-200/80 flex items-start gap-2.5 shadow-2xs mb-5",
                                                          children: [
                                                            t.jsxDEV(
                                                              Ni,
                                                              {
                                                                className:
                                                                  "text-amber-700 shrink-0 mt-0.5",
                                                                size: 15,
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2751,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "text-[11px] text-amber-950/90 leading-relaxed",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "span",
                                                                    {
                                                                      className:
                                                                        "font-bold text-amber-950",
                                                                      children:
                                                                        "Handmade & AI Preview Disclaimer: ",
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2753,
                                                                      columnNumber: 21,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  "Preview colors are digitally simulated via AI to demonstrate potential color variations. Please view the Authentic Photo Gallery to see real-world examples of our handcrafted work. Each bag is uniquely handcrafted to order, so exact colors and textures may vary slightly. Materials are ordered once your commission is confirmed.",
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2752,
                                                                columnNumber: 19,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2750,
                                                          columnNumber: 17,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "button",
                                                        {
                                                          type: "submit",
                                                          onClick: () => {
                                                            window.__hcSelectedPaymentProvider =
                                                              "square";
                                                          },
                                                          className:
                                                            "w-full bg-stone-900 text-white rounded-xl py-4 font-bold shadow-md hover:bg-stone-800 transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-lg cursor-pointer",
                                                          children: [
                                                            t.jsxDEV(
                                                              $s,
                                                              { size: 20 },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "custom",
                                                                lineNumber: 1,
                                                                columnNumber: 1,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "span",
                                                              {
                                                                children: p
                                                                  ? "Place Order with Square (Apple Pay, Cards, Afterpay)"
                                                                  : "Request Commission Order",
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "custom",
                                                                lineNumber: 2,
                                                                columnNumber: 1,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName: "custom",
                                                          lineNumber: 3,
                                                          columnNumber: 1,
                                                        },
                                                        this,
                                                      ),

                                                      p
                                                        ? t.jsxDEV(
                                                            "button",
                                                            {
                                                              type: "submit",
                                                              onClick: () => {
                                                                window.__hcSelectedPaymentProvider =
                                                                  "klarna";
                                                              },
                                                              className:
                                                                "w-full mt-2 bg-[#FFB3C7] hover:bg-[#ffa2b9] text-[#0A0A0A] rounded-xl py-3.5 px-4 font-bold shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-sm cursor-pointer border border-[#f79bb3]",
                                                              children: [
                                                                t.jsxDEV(
                                                                  "span",
                                                                  {
                                                                    className:
                                                                      "bg-black text-white text-[11px] px-2 py-0.5 rounded font-black tracking-tight",
                                                                    children:
                                                                      "Klarna.",
                                                                  },
                                                                ),
                                                                t.jsxDEV(
                                                                  "span",
                                                                  {
                                                                    children: `Pay in 4 with Klarna (${((Number(br) || 0) / 4).toFixed(2)} / mo) • via Stripe`,
                                                                  },
                                                                  void 0,
                                                                  !1,
                                                                  {
                                                                    fileName:
                                                                      "custom",
                                                                    lineNumber: 4,
                                                                    columnNumber: 1,
                                                                  },
                                                                  this,
                                                                ),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "custom",
                                                              lineNumber: 5,
                                                              columnNumber: 1,
                                                            },
                                                            this,
                                                          )
                                                        : null,

                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "mt-5 p-5 rounded-2xl bg-white border border-stone-200 shadow-sm text-left space-y-3.5",
                                                          children: [
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "flex items-center justify-between border-b border-stone-100 pb-2.5",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "h4",
                                                                    {
                                                                      className:
                                                                        "text-sm font-bold text-stone-900 tracking-tight flex items-center gap-1.5",
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "span",
                                                                            {
                                                                              className:
                                                                                "w-2 h-2 rounded-full bg-stone-900",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 6,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          "Studio Policies & Payment Disclaimers",
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "custom",
                                                                      lineNumber: 7,
                                                                      columnNumber: 1,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "button",
                                                                    {
                                                                      type: "button",
                                                                      onClick: (
                                                                        e,
                                                                      ) => {
                                                                        e.preventDefault();
                                                                        if (
                                                                          typeof window.__showLegalModal ===
                                                                          "function"
                                                                        ) {
                                                                          window.__showLegalModal(
                                                                            "refund",
                                                                          );
                                                                        } else {
                                                                          window.open(
                                                                            "/policies#refund",
                                                                            "_blank",
                                                                          );
                                                                        }
                                                                      },
                                                                      className:
                                                                        "text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer flex items-center gap-1 transition-colors",
                                                                      children:
                                                                        [
                                                                          "View Policies",
                                                                          t.jsxDEV(
                                                                            "span",
                                                                            {
                                                                              className:
                                                                                "text-[8px]",
                                                                              children:
                                                                                "↗",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 8,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "custom",
                                                                      lineNumber: 8,
                                                                      columnNumber: 1,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "custom",
                                                                lineNumber: 9,
                                                                columnNumber: 1,
                                                              },
                                                              this,
                                                            ),

                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "p-3 rounded-xl bg-amber-50/70 border border-amber-200/80",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "flex items-start gap-2",
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "span",
                                                                            {
                                                                              className:
                                                                                "text-amber-800 font-bold text-sm",
                                                                              children:
                                                                                "🧶",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 10,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              children:
                                                                                [
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-xs font-bold text-amber-950",
                                                                                      children:
                                                                                        "Deposit Requirement & Material Sourcing:",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "custom",
                                                                                      lineNumber: 11,
                                                                                      columnNumber: 1,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-[11px] text-amber-900/90 leading-relaxed mt-0.5",
                                                                                      children:
                                                                                        "A deposit is strictly required in order to source materials (custom yarn, hardware, chains, and notions) and reserve workshop time. Because materials are purchased immediately upon ordering, all deposits are 100% non-refundable.",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "custom",
                                                                                      lineNumber: 12,
                                                                                      columnNumber: 1,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                ],
                                                                            },
                                                                            void 0,
                                                                            !0,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 13,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "custom",
                                                                      lineNumber: 14,
                                                                      columnNumber: 1,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "custom",
                                                                lineNumber: 15,
                                                                columnNumber: 1,
                                                              },
                                                              this,
                                                            ),

                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "p-3 rounded-xl bg-rose-50/70 border border-rose-200/80",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "flex items-start gap-2",
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "span",
                                                                            {
                                                                              className:
                                                                                "text-rose-700 font-bold text-sm",
                                                                              children:
                                                                                "🚫",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 16,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              children:
                                                                                [
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-xs font-bold text-rose-950",
                                                                                      children:
                                                                                        "Strict No-Refunds Policy:",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "custom",
                                                                                      lineNumber: 17,
                                                                                      columnNumber: 1,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-[11px] text-rose-900/90 leading-relaxed mt-0.5",
                                                                                      children:
                                                                                        "Refund policy is no refunds upon purchase. Every handcrafted crochet bag and custom commission is produced individually to order; all sales are final upon placement.",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "custom",
                                                                                      lineNumber: 18,
                                                                                      columnNumber: 1,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                ],
                                                                            },
                                                                            void 0,
                                                                            !0,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 19,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "custom",
                                                                      lineNumber: 20,
                                                                      columnNumber: 1,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "custom",
                                                                lineNumber: 21,
                                                                columnNumber: 1,
                                                              },
                                                              this,
                                                            ),

                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "p-3 rounded-xl bg-stone-50 border border-stone-200",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "flex items-start gap-2",
                                                                      children:
                                                                        [
                                                                          t.jsxDEV(
                                                                            "span",
                                                                            {
                                                                              className:
                                                                                "text-stone-700 font-bold text-sm",
                                                                              children:
                                                                                "💳",
                                                                            },
                                                                            void 0,
                                                                            !1,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 22,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                          t.jsxDEV(
                                                                            "div",
                                                                            {
                                                                              children:
                                                                                [
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-xs font-bold text-stone-900",
                                                                                      children:
                                                                                        "Credit Card Fee Notice (2%):",
                                                                                    },
                                                                                    void 0,
                                                                                    !1,
                                                                                    {
                                                                                      fileName:
                                                                                        "custom",
                                                                                      lineNumber: 23,
                                                                                      columnNumber: 1,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                  t.jsxDEV(
                                                                                    "p",
                                                                                    {
                                                                                      className:
                                                                                        "text-[11px] text-stone-600 leading-relaxed mt-0.5",
                                                                                      children:
                                                                                        [
                                                                                          "If you use a credit card, we will charge an additional ",
                                                                                          t.jsxDEV(
                                                                                            "strong",
                                                                                            {
                                                                                              className:
                                                                                                "font-bold text-stone-900",
                                                                                              children:
                                                                                                "2% fee",
                                                                                            },
                                                                                            void 0,
                                                                                            !1,
                                                                                            {
                                                                                              fileName:
                                                                                                "custom",
                                                                                              lineNumber: 24,
                                                                                              columnNumber: 1,
                                                                                            },
                                                                                            this,
                                                                                          ),
                                                                                          " and any applicable taxes to help offset processing costs. This is not more than we pay in fees.",
                                                                                        ],
                                                                                    },
                                                                                    void 0,
                                                                                    !0,
                                                                                    {
                                                                                      fileName:
                                                                                        "custom",
                                                                                      lineNumber: 25,
                                                                                      columnNumber: 1,
                                                                                    },
                                                                                    this,
                                                                                  ),
                                                                                ],
                                                                            },
                                                                            void 0,
                                                                            !0,
                                                                            {
                                                                              fileName:
                                                                                "custom",
                                                                              lineNumber: 26,
                                                                              columnNumber: 1,
                                                                            },
                                                                            this,
                                                                          ),
                                                                        ],
                                                                    },
                                                                    void 0,
                                                                    !0,
                                                                    {
                                                                      fileName:
                                                                        "custom",
                                                                      lineNumber: 27,
                                                                      columnNumber: 1,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "div",
                                                                    {
                                                                      className:
                                                                        "mt-2.5 pt-2.5 border-t border-stone-200/60 flex justify-center",
                                                                      children:
                                                                        t.jsxDEV(
                                                                          "img",
                                                                          {
                                                                            src: "/payment-methods-and-klarna.svg",
                                                                            alt: "Square Primary & Klarna via Stripe",
                                                                            className:
                                                                              "max-w-[380px] w-full h-auto object-contain mx-auto",
                                                                          },
                                                                          void 0,
                                                                          !1,
                                                                          {
                                                                            fileName:
                                                                              "custom",
                                                                            lineNumber: 28,
                                                                            columnNumber: 1,
                                                                          },
                                                                          this,
                                                                        ),
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "custom",
                                                                      lineNumber: 29,
                                                                      columnNumber: 1,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "custom",
                                                                lineNumber: 30,
                                                                columnNumber: 1,
                                                              },
                                                              this,
                                                            ),

                                                            t.jsxDEV(
                                                              "p",
                                                              {
                                                                className:
                                                                  "text-center text-[10.5px] text-stone-400 font-medium pt-1",
                                                                children:
                                                                  "Primary Gateway: Square ( Apple Pay, G Google Pay, Afterpay, Cards). Klarna Pay-in-4 is powered via Stripe Checkout.",
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "custom",
                                                                lineNumber: 31,
                                                                columnNumber: 1,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName: "custom",
                                                          lineNumber: 32,
                                                          columnNumber: 1,
                                                        },
                                                        this,
                                                      ),

                                                      t.jsxDEV(
                                                        "p",
                                                        {
                                                          className:
                                                            "text-center text-xs text-stone-400 mt-4 font-medium",
                                                          children:
                                                            p && u
                                                              ? "Instant checkout link provided upon placement. We accept  Apple Pay (Safari/iOS), G Google Pay, Afterpay (Pay-in-4), Cash App & cards."
                                                              : "Instant order confirmation sent to your email. We accept Apple Pay, Google Pay, Afterpay (Pay-in-4), Cash App & cards.",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName: "custom",
                                                          lineNumber: 33,
                                                          columnNumber: 1,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2707,
                                                    columnNumber: 15,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2564,
                                              columnNumber: 13,
                                            },
                                            this,
                                          ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2555,
                                        columnNumber: 11,
                                      },
                                      this,
                                    ),
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className:
                                          "mt-8 flex justify-start border-t border-stone-200 pt-6",
                                        children: t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => {
                                              (window.scrollTo({
                                                top: 0,
                                                behavior: "smooth",
                                              }),
                                                L(3));
                                            },
                                            className:
                                              "px-5 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-200 bg-stone-100 transition-colors",
                                            children: "← Back to Color",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 2772,
                                            columnNumber: 17,
                                          },
                                          this,
                                        ),
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2771,
                                        columnNumber: 15,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                "step4",
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 2546,
                                  columnNumber: 11,
                                },
                                this,
                              ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 1772,
                          columnNumber: 11,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 1747,
                    columnNumber: 9,
                  },
                  this,
                ),
              ],
            },
            void 0,
            !0,
            {
              fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
              lineNumber: 1588,
              columnNumber: 9,
            },
            this,
          ),
        te === "ready_made" &&
          t.jsxDEV(
            "div",
            {
              className:
                "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6",
              children: [
                t.jsxDEV(
                  $9,
                  { onOpenModal: () => Ms(), context: "ready_made" },
                  void 0,
                  !1,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 2784,
                    columnNumber: 11,
                  },
                  this,
                ),
                t.jsxDEV(
                  "div",
                  {
                    className:
                      "flex flex-col sm:flex-row sm:items-end justify-between gap-4",
                    children: [
                      t.jsxDEV(
                        "div",
                        {
                          children: [
                            t.jsxDEV(
                              "h2",
                              {
                                className:
                                  "text-2xl font-serif tracking-tight text-stone-900 mb-2",
                                children: "Ready-Made Bags",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 2791,
                                columnNumber: 15,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "p",
                              {
                                className: "text-stone-500 max-w-2xl",
                                children:
                                  "Browse our inventory of already completed, ready-to-ship bags. These are one-of-a-kind items and ship immediately without the wait of a custom commission.",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 2792,
                                columnNumber: 15,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 2790,
                          columnNumber: 13,
                        },
                        this,
                      ),
                      G.length > 0 &&
                        t.jsxDEV(
                          "div",
                          {
                            className:
                              "flex items-center gap-3 shrink-0 flex-wrap",
                            children: [
                              Ae.length > 0 &&
                                t.jsxDEV(
                                  "div",
                                  {
                                    className:
                                      "flex items-center gap-1.5 bg-stone-100/90 px-3 py-1.5 rounded-xl border border-stone-200/80",
                                    children: [
                                      t.jsxDEV(
                                        "span",
                                        {
                                          className:
                                            "text-xs font-semibold text-stone-600",
                                          children: "Color:",
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 2800,
                                          columnNumber: 21,
                                        },
                                        this,
                                      ),
                                      t.jsxDEV(
                                        "select",
                                        {
                                          value: fe,
                                          onChange: (ae) => Ue(ae.target.value),
                                          className:
                                            "bg-white border border-stone-200 rounded-lg px-2 py-1 text-xs font-semibold text-stone-800 focus:outline-none cursor-pointer",
                                          children: [
                                            t.jsxDEV(
                                              "option",
                                              {
                                                value: "all",
                                                children: [
                                                  "All Colors (",
                                                  G.length,
                                                  ")",
                                                ],
                                              },
                                              void 0,
                                              !0,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2806,
                                                columnNumber: 23,
                                              },
                                              this,
                                            ),
                                            Ae.map((ae) =>
                                              t.jsxDEV(
                                                "option",
                                                { value: ae, children: ae },
                                                ae,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2808,
                                                  columnNumber: 25,
                                                },
                                                this,
                                              ),
                                            ),
                                          ],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 2801,
                                          columnNumber: 21,
                                        },
                                        this,
                                      ),
                                    ],
                                  },
                                  void 0,
                                  !0,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 2799,
                                    columnNumber: 19,
                                  },
                                  this,
                                ),
                              t.jsxDEV(
                                "button",
                                {
                                  type: "button",
                                  onClick: () => g(!N),
                                  className: `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-xs ${N ? "bg-stone-900 text-white shadow-sm ring-2 ring-stone-900/20" : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50"}`,
                                  children: [
                                    N
                                      ? t.jsxDEV(
                                          qp,
                                          {
                                            size: 15,
                                            className: "text-amber-400",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 2823,
                                            columnNumber: 43,
                                          },
                                          this,
                                        )
                                      : t.jsxDEV(
                                          Rv,
                                          {
                                            size: 15,
                                            className: "text-stone-500",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 2823,
                                            columnNumber: 93,
                                          },
                                          this,
                                        ),
                                    t.jsxDEV(
                                      "span",
                                      {
                                        children: N
                                          ? "Hiding Sold Out"
                                          : "Hide Sold Out",
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2824,
                                        columnNumber: 19,
                                      },
                                      this,
                                    ),
                                    we > 0 &&
                                      t.jsxDEV(
                                        "span",
                                        {
                                          className: `text-xs px-2 py-0.5 rounded-full font-bold ${N ? "bg-stone-800 text-amber-300" : "bg-stone-100 text-stone-500 border border-stone-200"}`,
                                          children: [we, " sold out"],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 2826,
                                          columnNumber: 21,
                                        },
                                        this,
                                      ),
                                  ],
                                },
                                void 0,
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 2814,
                                  columnNumber: 17,
                                },
                                this,
                              ),
                            ],
                          },
                          void 0,
                          !0,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 2796,
                            columnNumber: 15,
                          },
                          this,
                        ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 2789,
                    columnNumber: 11,
                  },
                  this,
                ),
                t.jsxDEV(
                  "div",
                  {
                    className:
                      "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6",
                    children:
                      G.length === 0
                        ? t.jsxDEV(
                            "div",
                            {
                              className:
                                "col-span-full py-16 text-center bg-white rounded-xl border border-stone-200",
                              children: [
                                t.jsxDEV(
                                  "p",
                                  {
                                    className: "text-stone-500 mb-2",
                                    children:
                                      "Our ready-made inventory is currently empty.",
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 2840,
                                    columnNumber: 17,
                                  },
                                  this,
                                ),
                                t.jsxDEV(
                                  "button",
                                  {
                                    type: "button",
                                    onClick: () => A("commission"),
                                    className:
                                      "text-stone-900 font-bold underline cursor-pointer",
                                    children: "Build a custom bag instead",
                                  },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 2841,
                                    columnNumber: 17,
                                  },
                                  this,
                                ),
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 2839,
                              columnNumber: 15,
                            },
                            this,
                          )
                        : pt.length === 0
                          ? t.jsxDEV(
                              "div",
                              {
                                className:
                                  "col-span-full py-16 text-center bg-white rounded-xl border border-stone-200 p-8 space-y-3",
                                children: [
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "w-14 h-14 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center mx-auto border border-amber-200",
                                      children: t.jsxDEV(
                                        qp,
                                        { size: 28 },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 2852,
                                          columnNumber: 19,
                                        },
                                        this,
                                      ),
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 2851,
                                      columnNumber: 17,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "h3",
                                    {
                                      className:
                                        "text-lg font-bold text-stone-900 font-serif",
                                      children: "No Bags Match Filter",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 2854,
                                      columnNumber: 17,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "p",
                                    {
                                      className:
                                        "text-stone-500 text-sm max-w-md mx-auto",
                                      children:
                                        "Try adjusting your color filter or toggling sold-out items to view more finished bags.",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 2855,
                                      columnNumber: 17,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "flex justify-center gap-3 pt-2",
                                      children: [
                                        t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => {
                                              (g(!1), Ue("all"));
                                            },
                                            className:
                                              "px-4 py-2 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-800 transition-colors cursor-pointer",
                                            children: [
                                              "Show All Bags (",
                                              G.length,
                                              ")",
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 2859,
                                            columnNumber: 19,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => A("commission"),
                                            className:
                                              "px-4 py-2 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white transition-colors cursor-pointer",
                                            children: "Build Custom Commission",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 2869,
                                            columnNumber: 19,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 2858,
                                      columnNumber: 17,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 2850,
                                columnNumber: 15,
                              },
                              this,
                            )
                          : pt.map((ae) => {
                              const Fe = Wi(ae, s, a),
                                j = io(ae, a),
                                re = iK(ae, j.displayName, s, a),
                                oe = re.length > 0 || !!Fe.imageUrl,
                                ct = f1(ae.id, i);
                              return t.jsxDEV(
                                "div",
                                {
                                  className:
                                    "bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow group",
                                  children: [
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className:
                                          "aspect-[4/5] bg-stone-100 relative overflow-hidden flex items-center justify-center",
                                        children: [
                                          oe
                                            ? t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "w-full h-full relative",
                                                  children: t.jsxDEV(
                                                    Y9,
                                                    {
                                                      photos:
                                                        re.length > 0
                                                          ? re
                                                          : [
                                                              {
                                                                id: "1",
                                                                url:
                                                                  Fe.imageUrl ||
                                                                  "",
                                                                label:
                                                                  "Front View",
                                                                angle: "front",
                                                              },
                                                            ],
                                                      bagTitle: ae.name,
                                                      colorwayName:
                                                        j.displayName,
                                                      aspectRatio: "portrait",
                                                      showThumbnails:
                                                        re.length > 1,
                                                      showAngleBadges: !0,
                                                    },
                                                    void 0,
                                                    !1,
                                                    {
                                                      fileName:
                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                      lineNumber: 2891,
                                                      columnNumber: 27,
                                                    },
                                                    this,
                                                  ),
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2890,
                                                  columnNumber: 25,
                                                },
                                                this,
                                              )
                                            : t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "w-full h-full flex flex-col items-center justify-center p-6 text-center bg-stone-100/70 text-stone-400",
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "w-16 h-16 rounded-xl bg-white flex items-center justify-center shadow-xs text-stone-400 mb-3 border border-stone-200/80",
                                                        children: t.jsxDEV(
                                                          $s,
                                                          { size: 32 },
                                                          void 0,
                                                          !1,
                                                          {
                                                            fileName:
                                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                            lineNumber: 2903,
                                                            columnNumber: 29,
                                                          },
                                                          this,
                                                        ),
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2902,
                                                        columnNumber: 27,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        className:
                                                          "text-xs font-bold text-stone-500 uppercase tracking-wider",
                                                        children:
                                                          "Photo Coming Soon",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2905,
                                                        columnNumber: 27,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "span",
                                                      {
                                                        className:
                                                          "text-[11px] text-stone-400 mt-1",
                                                        children:
                                                          "One-of-a-kind ready-to-ship bag",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2906,
                                                        columnNumber: 27,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2901,
                                                  columnNumber: 25,
                                                },
                                                this,
                                              ),
                                          j.displayName &&
                                            t.jsxDEV(
                                              "div",
                                              {
                                                className:
                                                  "absolute top-3 right-3 bg-stone-900/80 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-full border border-white/20 flex items-center gap-1.5 shadow-sm z-10 pointer-events-none",
                                                children: [
                                                  t.jsxDEV(
                                                    "span",
                                                    {
                                                      className:
                                                        "w-2.5 h-2.5 rounded-full shrink-0 border border-white/60 shadow-2xs",
                                                      style: {
                                                        backgroundColor:
                                                          j.swatch.bg,
                                                        borderColor:
                                                          j.swatch.border,
                                                      },
                                                    },
                                                    void 0,
                                                    !1,
                                                    {
                                                      fileName:
                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                      lineNumber: 2913,
                                                      columnNumber: 27,
                                                    },
                                                    this,
                                                  ),
                                                  t.jsxDEV(
                                                    "span",
                                                    { children: j.displayName },
                                                    void 0,
                                                    !1,
                                                    {
                                                      fileName:
                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                      lineNumber: 2917,
                                                      columnNumber: 27,
                                                    },
                                                    this,
                                                  ),
                                                ],
                                              },
                                              void 0,
                                              !0,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2912,
                                                columnNumber: 25,
                                              },
                                              this,
                                            ),
                                          ae.stock <= 0 &&
                                            ct &&
                                            t.jsxDEV(
                                              "div",
                                              {
                                                className:
                                                  "absolute inset-0 bg-stone-950/45 backdrop-blur-[2px] flex items-center justify-center z-20 p-4 pointer-events-none",
                                                children: t.jsxDEV(
                                                  "span",
                                                  {
                                                    className:
                                                      "bg-amber-900/90 text-amber-100 font-semibold tracking-wide px-3.5 py-2 rounded-full text-xs shadow-md border border-amber-500/40 flex items-center gap-1.5 text-center",
                                                    children: [
                                                      t.jsxDEV(
                                                        a1,
                                                        {
                                                          size: 14,
                                                          className:
                                                            "text-amber-300 shrink-0",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2924,
                                                          columnNumber: 29,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "span",
                                                        {
                                                          children:
                                                            "On 48-Hour Hold",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2925,
                                                          columnNumber: 29,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2923,
                                                    columnNumber: 27,
                                                  },
                                                  this,
                                                ),
                                              },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2922,
                                                columnNumber: 25,
                                              },
                                              this,
                                            ),
                                          ae.stock <= 0 &&
                                            !ct &&
                                            t.jsxDEV(
                                              "div",
                                              {
                                                className:
                                                  "absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center z-20 pointer-events-none",
                                                children: t.jsxDEV(
                                                  "span",
                                                  {
                                                    className:
                                                      "bg-stone-900 text-white font-semibold tracking-wide px-4 py-2 rounded-full uppercase tracking-wider text-sm shadow-md",
                                                    children: "Sold Out",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2932,
                                                    columnNumber: 27,
                                                  },
                                                  this,
                                                ),
                                              },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2931,
                                                columnNumber: 25,
                                              },
                                              this,
                                            ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2888,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className: "p-6 flex flex-col flex-1",
                                        children: [
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "flex justify-between items-start gap-4 mb-2",
                                              children: [
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    className:
                                                      "flex flex-col gap-1.5",
                                                    children: [
                                                      t.jsxDEV(
                                                        "h3",
                                                        {
                                                          className:
                                                            "font-serif tracking-tight text-lg text-stone-900 leading-tight",
                                                          children: ae.name,
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2939,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "flex items-center gap-1.5 flex-wrap",
                                                          children: [
                                                            t.jsxDEV(
                                                              "div",
                                                              {
                                                                className:
                                                                  "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-stone-100 border border-stone-200/90 text-stone-800 text-[11px] font-medium shadow-2xs",
                                                                children: [
                                                                  t.jsxDEV(
                                                                    "span",
                                                                    {
                                                                      className:
                                                                        "w-2.5 h-2.5 rounded-full shrink-0 border border-black/15 shadow-2xs",
                                                                      style: {
                                                                        backgroundColor:
                                                                          j
                                                                            .swatch
                                                                            .bg,
                                                                        borderColor:
                                                                          j
                                                                            .swatch
                                                                            .border,
                                                                      },
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2944,
                                                                      columnNumber: 31,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "span",
                                                                    {
                                                                      className:
                                                                        "text-stone-500 font-normal",
                                                                      children:
                                                                        "Color:",
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2948,
                                                                      columnNumber: 31,
                                                                    },
                                                                    this,
                                                                  ),
                                                                  t.jsxDEV(
                                                                    "strong",
                                                                    {
                                                                      className:
                                                                        "font-semibold text-stone-900",
                                                                      children:
                                                                        j.displayName,
                                                                    },
                                                                    void 0,
                                                                    !1,
                                                                    {
                                                                      fileName:
                                                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                      lineNumber: 2949,
                                                                      columnNumber: 31,
                                                                    },
                                                                    this,
                                                                  ),
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 2943,
                                                                columnNumber: 29,
                                                              },
                                                              this,
                                                            ),
                                                            j.isPremium &&
                                                              t.jsxDEV(
                                                                "span",
                                                                {
                                                                  className:
                                                                    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-200/60 bg-amber-50 text-amber-800 text-[10px] font-bold uppercase tracking-wider shadow-xs",
                                                                  children: [
                                                                    t.jsxDEV(
                                                                      Us,
                                                                      {
                                                                        size: 10,
                                                                        className:
                                                                          "text-amber-500",
                                                                      },
                                                                      void 0,
                                                                      !1,
                                                                      {
                                                                        fileName:
                                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                        lineNumber: 2953,
                                                                        columnNumber: 33,
                                                                      },
                                                                      this,
                                                                    ),
                                                                    " Premium Yarn",
                                                                  ],
                                                                },
                                                                void 0,
                                                                !0,
                                                                {
                                                                  fileName:
                                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                  lineNumber: 2952,
                                                                  columnNumber: 31,
                                                                },
                                                                this,
                                                              ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2942,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2938,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    className:
                                                      "font-bold text-stone-900 bg-stone-100 px-2 py-1 rounded border border-stone-200 whitespace-nowrap",
                                                    children: [
                                                      "$",
                                                      (((ae == null
                                                        ? void 0
                                                        : ae.retailSurcharge) ||
                                                        0) > 0
                                                        ? (ae == null
                                                            ? void 0
                                                            : ae.retailSurcharge) ||
                                                          0
                                                        : (ae == null
                                                            ? void 0
                                                            : ae.unitCost) || 0
                                                      ).toFixed(2),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2958,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2937,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                          ae.description &&
                                            t.jsxDEV(
                                              "p",
                                              {
                                                className:
                                                  "text-sm text-stone-500 mb-3 flex-1 whitespace-pre-wrap",
                                                children: ae.description,
                                              },
                                              void 0,
                                              !1,
                                              {
                                                fileName:
                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                lineNumber: 2961,
                                                columnNumber: 25,
                                              },
                                              this,
                                            ),
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className: "mb-4 space-y-2.5",
                                              children: [
                                                t.jsxDEV(
                                                  "div",
                                                  {
                                                    className:
                                                      "flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50/80 px-2.5 py-1 rounded-lg border border-emerald-200/60 font-medium",
                                                    children: [
                                                      t.jsxDEV(
                                                        Ca,
                                                        {
                                                          size: 13,
                                                          className:
                                                            "text-emerald-600 shrink-0",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2967,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "span",
                                                        {
                                                          children:
                                                            "In-Stock: Ships within 24 hours (or free local pickup)",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 2968,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2966,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  x2,
                                                  {
                                                    bagName: ae.name,
                                                    yarnType: j.displayName
                                                      ? `${j.displayName} Recycled T-Shirt Yarn`
                                                      : "Recycled T-Shirt Yarn",
                                                    isReadyMade: !0,
                                                    defaultExpanded: !1,
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 2971,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 2965,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                          ae.stock > 0
                                            ? t.jsxDEV(
                                                "div",
                                                {
                                                  className:
                                                    "mt-auto pt-2 space-y-2",
                                                  children: [
                                                    t.jsxDEV(
                                                      "button",
                                                      {
                                                        className:
                                                          "w-full py-2.5 px-3 rounded-xl font-bold text-sm bg-stone-900 text-white hover:bg-stone-800 cursor-pointer shadow-sm active:scale-95 transition-all flex items-center justify-center gap-2",
                                                        type: "button",
                                                        onClick: () => {
                                                          (ss(""),
                                                            ne(""),
                                                            U(ae));
                                                        },
                                                        children: [
                                                          t.jsxDEV(
                                                            $s,
                                                            { size: 15 },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2990,
                                                              columnNumber: 29,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "span",
                                                            {
                                                              children: [
                                                                "Buy Now — $",
                                                                (((ae == null
                                                                  ? void 0
                                                                  : ae.retailSurcharge) ||
                                                                  0) > 0
                                                                  ? (ae == null
                                                                      ? void 0
                                                                      : ae.retailSurcharge) ||
                                                                    0
                                                                  : (ae == null
                                                                      ? void 0
                                                                      : ae.unitCost) ||
                                                                    0
                                                                ).toFixed(2),
                                                              ],
                                                            },
                                                            void 0,
                                                            !0,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 2991,
                                                              columnNumber: 29,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2981,
                                                        columnNumber: 27,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "button",
                                                      {
                                                        className:
                                                          "w-full py-2 px-3 rounded-xl font-semibold text-xs bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100 hover:border-amber-400 cursor-pointer transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-2xs",
                                                        type: "button",
                                                        onClick: () => {
                                                          (ss(""),
                                                            ne(""),
                                                            Ss(""),
                                                            Be(""),
                                                            be("pickup"),
                                                            Pe(""),
                                                            Se(ae));
                                                        },
                                                        children: [
                                                          t.jsxDEV(
                                                            Qc,
                                                            {
                                                              size: 13,
                                                              className:
                                                                "text-amber-700",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 3007,
                                                              columnNumber: 29,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "span",
                                                            {
                                                              children:
                                                                "Reserve (48h Hold)",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 3008,
                                                              columnNumber: 29,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 2994,
                                                        columnNumber: 27,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 2980,
                                                  columnNumber: 25,
                                                },
                                                this,
                                              )
                                            : ct
                                              ? t.jsxDEV(
                                                  "div",
                                                  {
                                                    className:
                                                      "mt-auto pt-2 space-y-2",
                                                    children: [
                                                      t.jsxDEV(
                                                        "div",
                                                        {
                                                          className:
                                                            "w-full py-2.5 px-3 rounded-xl bg-amber-50/90 border border-amber-300/80 text-amber-900 text-xs font-semibold flex items-center justify-center gap-1.5 text-center shadow-2xs",
                                                          children: [
                                                            t.jsxDEV(
                                                              Ca,
                                                              {
                                                                size: 14,
                                                                className:
                                                                  "text-amber-700 shrink-0",
                                                              },
                                                              void 0,
                                                              !1,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 3014,
                                                                columnNumber: 29,
                                                              },
                                                              this,
                                                            ),
                                                            t.jsxDEV(
                                                              "span",
                                                              {
                                                                children: [
                                                                  "Reserved on Hold (",
                                                                  ct.details
                                                                    .formattedRemaining,
                                                                  ")",
                                                                ],
                                                              },
                                                              void 0,
                                                              !0,
                                                              {
                                                                fileName:
                                                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                                lineNumber: 3015,
                                                                columnNumber: 29,
                                                              },
                                                              this,
                                                            ),
                                                          ],
                                                        },
                                                        void 0,
                                                        !0,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 3013,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                      t.jsxDEV(
                                                        "button",
                                                        {
                                                          type: "button",
                                                          onClick: () => Ms(),
                                                          className:
                                                            "w-full py-1.5 text-[11px] font-semibold text-stone-600 hover:text-stone-900 transition-colors underline cursor-pointer text-center",
                                                          children:
                                                            "Notify me if hold expires or bag restocks",
                                                        },
                                                        void 0,
                                                        !1,
                                                        {
                                                          fileName:
                                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                          lineNumber: 3017,
                                                          columnNumber: 27,
                                                        },
                                                        this,
                                                      ),
                                                    ],
                                                  },
                                                  void 0,
                                                  !0,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3012,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                )
                                              : t.jsxDEV(
                                                  "button",
                                                  {
                                                    className:
                                                      "w-full py-3 rounded-xl font-bold text-sm bg-stone-100 text-stone-400 cursor-not-allowed mt-auto flex items-center justify-center",
                                                    disabled: !0,
                                                    type: "button",
                                                    children: "Sold Out",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3026,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 2936,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                ae.id,
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 2887,
                                  columnNumber: 19,
                                },
                                this,
                              );
                            }),
                  },
                  void 0,
                  !1,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 2837,
                    columnNumber: 11,
                  },
                  this,
                ),
              ],
            },
            void 0,
            !0,
            {
              fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
              lineNumber: 2782,
              columnNumber: 9,
            },
            this,
          ),
        te === "lookbook" &&
          t.jsxDEV(
            "div",
            {
              className:
                "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8",
              children: [
                t.jsxDEV(
                  Dse,
                  { onCustomizeBag: Es, onOpenVipModal: () => Ms() },
                  void 0,
                  !1,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 3045,
                    columnNumber: 11,
                  },
                  this,
                ),
                t.jsxDEV(
                  $9,
                  { onOpenModal: () => Ms(), context: "general" },
                  void 0,
                  !1,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 3050,
                    columnNumber: 11,
                  },
                  this,
                ),
              ],
            },
            void 0,
            !0,
            {
              fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
              lineNumber: 3044,
              columnNumber: 9,
            },
            this,
          ),
        te === "track" &&
          t.jsxDEV(
            WP,
            {
              orderId: ee || "",
              onExit: () => {
                (A("commission"), xe(""), Nt(null));
              },
            },
            void 0,
            !1,
            {
              fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
              lineNumber: 3058,
              columnNumber: 9,
            },
            this,
          ),
        te === "commission" &&
          !St &&
          t.jsxDEV(
            "div",
            {
              className:
                "lg:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-stone-200 px-4 py-3 z-30 shadow-md flex items-center justify-between gap-3",
              children: [
                t.jsxDEV(
                  "div",
                  {
                    className: "flex items-center gap-2.5 min-w-0",
                    children: [
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "w-8 h-8 rounded-full shadow-inner border border-stone-300 shrink-0 ",
                          style:
                            Te === "preset" && xs.isPattern
                              ? {
                                  backgroundImage: xs.bg,
                                  backgroundSize: "cover",
                                }
                              : {
                                  backgroundColor:
                                    (Te === "preset" && xs.bg) || "#d6d3d1",
                                },
                        },
                        void 0,
                        !1,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 3072,
                          columnNumber: 13,
                        },
                        this,
                      ),
                      t.jsxDEV(
                        "div",
                        {
                          className: "min-w-0",
                          children: [
                            t.jsxDEV(
                              "p",
                              {
                                className:
                                  "text-xs font-bold text-stone-900 truncate leading-tight",
                                children: Jn || "Custom Bag",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3077,
                                columnNumber: 15,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "p",
                              {
                                className:
                                  "text-[11px] text-stone-500 font-medium leading-tight",
                                children: ["$", br.toFixed(2), " total"],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3078,
                                columnNumber: 15,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 3076,
                          columnNumber: 13,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 3071,
                    columnNumber: 11,
                  },
                  this,
                ),
                O < 4
                  ? t.jsxDEV(
                      "button",
                      {
                        type: "button",
                        onClick: () => {
                          (L(4),
                            window.scrollTo({ top: 0, behavior: "smooth" }));
                        },
                        className:
                          "px-4 py-2.5 bg-stone-900 text-white rounded-xl text-xs font-bold shadow-md hover:bg-stone-800 active:scale-95 transition-all flex items-center gap-1.5 shrink-0 min-h-[44px] cursor-pointer",
                        children: [
                          t.jsxDEV(
                            "span",
                            { children: "Proceed to Checkout" },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 3091,
                              columnNumber: 15,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            ad,
                            { size: 14 },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 3092,
                              columnNumber: 15,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 3083,
                        columnNumber: 13,
                      },
                      this,
                    )
                  : t.jsxDEV(
                      "button",
                      {
                        type: "submit",
                        form: "commission-form",
                        className:
                          "px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-md active:scale-95 transition-all flex items-center gap-1.5 shrink-0 min-h-[44px] cursor-pointer",
                        children: [
                          t.jsxDEV(
                            rn,
                            { size: 14 },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 3100,
                              columnNumber: 15,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "span",
                            {
                              children: p
                                ? "Place Order"
                                : "Request Commission",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 3101,
                              columnNumber: 15,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 3095,
                        columnNumber: 13,
                      },
                      this,
                    ),
              ],
            },
            void 0,
            !0,
            {
              fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
              lineNumber: 3070,
              columnNumber: 9,
            },
            this,
          ),
        W &&
          (() => {
            const ae = Wi(W, s, a),
              Fe = io(W, a);
            return t.jsxDEV(
              "div",
              {
                className:
                  "fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/50 backdrop-blur-sm overflow-y-auto",
                children: t.jsxDEV(
                  "div",
                  {
                    className:
                      "bg-white rounded-lg shadow-sm border border-stone-200/60 w-full max-w-md my-auto relative overflow-hidden flex flex-col",
                    children: [
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-50/50",
                          children: [
                            t.jsxDEV(
                              "div",
                              {
                                className: "flex items-center gap-3",
                                children: [
                                  ae.imageUrl
                                    ? t.jsxDEV(
                                        "img",
                                        {
                                          src: ae.imageUrl || void 0,
                                          alt: W.name,
                                          loading: "lazy",
                                          decoding: "async",
                                          className: `w-12 h-12 rounded-xl object-contain p-1.5 bg-white border border-stone-200 shadow-sm ${ae.filterClass}`,
                                          referrerPolicy: "no-referrer",
                                          onError: Rn,
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 3117,
                                          columnNumber: 21,
                                        },
                                        this,
                                      )
                                    : t.jsxDEV(
                                        "div",
                                        {
                                          className:
                                            "w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shadow-sm border border-purple-200/50",
                                          children: t.jsxDEV(
                                            $s,
                                            { size: 20 },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3128,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 3127,
                                          columnNumber: 21,
                                        },
                                        this,
                                      ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      children: [
                                        t.jsxDEV(
                                          "h2",
                                          {
                                            className:
                                              "text-xl font-serif tracking-tight text-stone-900",
                                            children: "Checkout",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3132,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "p",
                                          {
                                            className:
                                              "text-xs font-medium text-stone-500",
                                            children: W.name,
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3133,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        Fe.displayName &&
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-medium",
                                              children: [
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    className:
                                                      "w-2.5 h-2.5 rounded-full shrink-0 border border-stone-300 shadow-2xs",
                                                    style: {
                                                      backgroundColor:
                                                        Fe.swatch.bg,
                                                      borderColor:
                                                        Fe.swatch.border,
                                                    },
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3136,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    className: "text-stone-500",
                                                    children: "Color:",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3140,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "strong",
                                                  {
                                                    className:
                                                      "font-semibold text-stone-900",
                                                    children: Fe.displayName,
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3141,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3135,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3131,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3115,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "button",
                              {
                                onClick: () => U(null),
                                className:
                                  "p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors cursor-pointer",
                                children: t.jsxDEV(
                                  on,
                                  { size: 20 },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 3147,
                                    columnNumber: 19,
                                  },
                                  this,
                                ),
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3146,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 3114,
                          columnNumber: 15,
                        },
                        this,
                      ),
                      t.jsxDEV(
                        "form",
                        {
                          onSubmit: Fn,
                          className: "p-6 space-y-4",
                          children: [
                            t.jsxDEV(
                              "div",
                              {
                                className:
                                  "flex items-center justify-between p-4 bg-stone-50 rounded-xl border border-stone-200/60 mb-2",
                                children: [
                                  t.jsxDEV(
                                    "div",
                                    {
                                      children: [
                                        t.jsxDEV(
                                          "span",
                                          {
                                            className:
                                              "text-xs font-semibold text-stone-500 uppercase tracking-wider block",
                                            children: "Total Price",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3154,
                                            columnNumber: 22,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "span",
                                          {
                                            className:
                                              "text-[11px] text-stone-400",
                                            children:
                                              ye === "shipping"
                                                ? "Includes $10.00 flat rate shipping"
                                                : "Free local pickup",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3155,
                                            columnNumber: 22,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3153,
                                      columnNumber: 20,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "span",
                                    {
                                      className:
                                        "text-2xl font-bold text-stone-900",
                                      children: [
                                        "$",
                                        (
                                          (((W == null
                                            ? void 0
                                            : W.retailSurcharge) || 0) > 0
                                            ? (W == null
                                                ? void 0
                                                : W.retailSurcharge) || 0
                                            : (W == null
                                                ? void 0
                                                : W.unitCost) || 0) + H
                                        ).toFixed(2),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3159,
                                      columnNumber: 20,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3152,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "label",
                                    {
                                      className:
                                        "block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5",
                                      children: "Delivery Method *",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3163,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "grid grid-cols-2 gap-3",
                                      children: [
                                        t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => {
                                              (_("shipping"),
                                                de(S !== void 0 ? S : 10));
                                            },
                                            className: `p-3 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${ye === "shipping" ? "border-purple-600 bg-purple-50/80 shadow-xs" : "border-stone-200 bg-white hover:border-stone-300"}`,
                                            children: [
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "font-bold text-stone-900 text-xs flex items-center gap-1.5",
                                                        children: [
                                                          t.jsxDEV(
                                                            Vo,
                                                            {
                                                              size: 13,
                                                              className:
                                                                "text-purple-600",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 3179,
                                                              columnNumber: 27,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "span",
                                                            {
                                                              children:
                                                                "Shipping",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 3180,
                                                              columnNumber: 27,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 3178,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "text-[11px] text-stone-500 mt-0.5",
                                                        children:
                                                          (S !== void 0
                                                            ? S
                                                            : 10) > 0
                                                            ? `+$${(S !== void 0 ? S : 10).toFixed(2)} Flat Rate`
                                                            : "Free Shipping",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 3182,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3177,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              ye === "shipping" &&
                                                t.jsxDEV(
                                                  rn,
                                                  {
                                                    size: 16,
                                                    className:
                                                      "text-purple-600 shrink-0",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3188,
                                                    columnNumber: 57,
                                                  },
                                                  this,
                                                ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3165,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => {
                                              (_("pickup"), de(0));
                                            },
                                            className: `p-3 rounded-xl border-2 text-left transition-colors flex items-center justify-between cursor-pointer ${ye === "pickup" ? "border-purple-600 bg-purple-50/80 shadow-xs" : "border-stone-200 bg-white hover:border-stone-300"}`,
                                            children: [
                                              t.jsxDEV(
                                                "div",
                                                {
                                                  children: [
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "font-bold text-stone-900 text-xs flex items-center gap-1.5",
                                                        children: [
                                                          t.jsxDEV(
                                                            $s,
                                                            {
                                                              size: 13,
                                                              className:
                                                                "text-purple-600",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 3204,
                                                              columnNumber: 27,
                                                            },
                                                            this,
                                                          ),
                                                          t.jsxDEV(
                                                            "span",
                                                            {
                                                              children:
                                                                "Local Pickup",
                                                            },
                                                            void 0,
                                                            !1,
                                                            {
                                                              fileName:
                                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                              lineNumber: 3205,
                                                              columnNumber: 27,
                                                            },
                                                            this,
                                                          ),
                                                        ],
                                                      },
                                                      void 0,
                                                      !0,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 3203,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                    t.jsxDEV(
                                                      "div",
                                                      {
                                                        className:
                                                          "text-[11px] text-emerald-600 font-semibold mt-0.5",
                                                        children: "Free",
                                                      },
                                                      void 0,
                                                      !1,
                                                      {
                                                        fileName:
                                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                        lineNumber: 3207,
                                                        columnNumber: 25,
                                                      },
                                                      this,
                                                    ),
                                                  ],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3202,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              ye === "pickup" &&
                                                t.jsxDEV(
                                                  rn,
                                                  {
                                                    size: 16,
                                                    className:
                                                      "text-purple-600 shrink-0",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3209,
                                                    columnNumber: 55,
                                                  },
                                                  this,
                                                ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3190,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3164,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3162,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            ye === "pickup" &&
                              t.jsxDEV(
                                "div",
                                {
                                  className:
                                    "bg-emerald-50 border border-emerald-200/80 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900",
                                  children: [
                                    t.jsxDEV(
                                      rn,
                                      {
                                        size: 16,
                                        className:
                                          "text-emerald-600 shrink-0 mt-0.5",
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 3216,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                    t.jsxDEV(
                                      "div",
                                      {
                                        children: [
                                          t.jsxDEV(
                                            "strong",
                                            {
                                              className:
                                                "font-bold block text-emerald-950 mb-0.5",
                                              children:
                                                "Ready for Pickup (Unpaid Complete)",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3218,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                          "This bag is finished and in stock. It will be reserved under your name as ",
                                          t.jsxDEV(
                                            "em",
                                            { children: "Unpaid Complete" },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3219,
                                              columnNumber: 97,
                                            },
                                            this,
                                          ),
                                          " and held for local pickup.",
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 3217,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                void 0,
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 3215,
                                  columnNumber: 19,
                                },
                                this,
                              ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "label",
                                    {
                                      className:
                                        "block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5",
                                      children: "Your Full Name *",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3225,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "relative",
                                      children: [
                                        t.jsxDEV(
                                          o1,
                                          {
                                            size: 17,
                                            className:
                                              "absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3227,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "input",
                                          {
                                            type: "text",
                                            required: !0,
                                            value: Yt,
                                            onChange: (j) => ss(j.target.value),
                                            placeholder: "Jane Doe",
                                            className:
                                              "w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3228,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3226,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3224,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "flex items-center justify-between mb-1.5",
                                      children: [
                                        t.jsxDEV(
                                          "label",
                                          {
                                            className:
                                              "block text-xs font-bold text-stone-700 uppercase tracking-wider",
                                            children: [
                                              "Email Address ",
                                              ye === "shipping"
                                                ? "*"
                                                : "(Optional)",
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3242,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        ye === "shipping" &&
                                          t.jsxDEV(
                                            "span",
                                            {
                                              className:
                                                "text-[10px] text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded border border-purple-200/60",
                                              children: "Required for tracking",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3246,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3241,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "relative",
                                      children: [
                                        t.jsxDEV(
                                          Ir,
                                          {
                                            size: 17,
                                            className:
                                              "absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3252,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "input",
                                          {
                                            type: "email",
                                            required: ye === "shipping",
                                            value: gt,
                                            onChange: (j) => Ss(j.target.value),
                                            placeholder: "jane@example.com",
                                            className:
                                              "w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3253,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3251,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3240,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "flex items-center justify-between mb-1.5",
                                      children: [
                                        t.jsxDEV(
                                          "label",
                                          {
                                            className:
                                              "block text-xs font-bold text-stone-700 uppercase tracking-wider",
                                            children: [
                                              "Phone / Instagram ",
                                              ye === "pickup" && !gt
                                                ? "*"
                                                : "(Optional)",
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3267,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        ye === "pickup" &&
                                          t.jsxDEV(
                                            "span",
                                            {
                                              className:
                                                "text-[10px] text-stone-500",
                                              children: "For pickup notice",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3271,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3266,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "relative",
                                      children: [
                                        t.jsxDEV(
                                          Qp,
                                          {
                                            size: 17,
                                            className:
                                              "absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3275,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "input",
                                          {
                                            type: "text",
                                            required: ye === "pickup" && !gt,
                                            value: Z,
                                            onChange: (j) => ne(j.target.value),
                                            placeholder:
                                              "(555) 000-0000 or @handle",
                                            className:
                                              "w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3276,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3274,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3265,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            ye === "shipping" &&
                              t.jsxDEV(
                                "div",
                                {
                                  className: "space-y-1.5",
                                  children: [
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className:
                                          "flex items-center justify-between mb-1.5",
                                        children: [
                                          t.jsxDEV(
                                            "label",
                                            {
                                              className:
                                                "block text-xs font-bold text-stone-700 uppercase tracking-wider",
                                              children: "Shipping Address *",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3291,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                          t.jsxDEV(
                                            "span",
                                            {
                                              className:
                                                "text-[10px] text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded border border-purple-200/60",
                                              children: "Required",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3294,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 3290,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                    t.jsxDEV(
                                      "div",
                                      {
                                        className: "relative",
                                        children: [
                                          t.jsxDEV(
                                            Vo,
                                            {
                                              size: 17,
                                              className:
                                                "absolute left-3.5 top-3 text-stone-400",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3299,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                          t.jsxDEV(
                                            "textarea",
                                            {
                                              required: !0,
                                              rows: 2,
                                              value: ge,
                                              onChange: (j) =>
                                                Be(j.target.value),
                                              placeholder:
                                                "Street Address, Apt / Suite, City, State, ZIP code",
                                              className:
                                                "w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all resize-none shadow-xs",
                                            },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3300,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                        ],
                                      },
                                      void 0,
                                      !0,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 3298,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                void 0,
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 3289,
                                  columnNumber: 19,
                                },
                                this,
                              ),
                            t.jsxDEV(
                              "div",
                              {
                                className:
                                  "pt-3 mt-2 border-t border-stone-100",
                                children: [
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "p-3.5 rounded-xl bg-stone-50 border border-stone-200 text-left space-y-2 mb-3",
                                      children: [
                                        t.jsxDEV(
                                          "div",
                                          {
                                            className:
                                              "flex items-center justify-between border-b border-stone-200/60 pb-1.5",
                                            children: [
                                              t.jsxDEV(
                                                "h5",
                                                {
                                                  className:
                                                    "text-xs font-bold text-stone-900",
                                                  children:
                                                    "Store Policies & Disclaimers",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName: "custom",
                                                  lineNumber: 34,
                                                  columnNumber: 1,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "text-[10px] text-stone-500 font-medium",
                                                  children: "All Sales Final",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName: "custom",
                                                  lineNumber: 35,
                                                  columnNumber: 1,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName: "custom",
                                            lineNumber: 36,
                                            columnNumber: 1,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "p",
                                          {
                                            className:
                                              "text-[11px] text-rose-900 font-medium",
                                            children:
                                              "🚫 Refund policy is no refunds upon purchase. Handcrafted items are final sale.",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName: "custom",
                                            lineNumber: 37,
                                            columnNumber: 1,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "p",
                                          {
                                            className:
                                              "text-[11px] text-amber-900",
                                            children:
                                              "🧶 Any deposit or reservation fee held to source materials is 100% non-refundable.",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName: "custom",
                                            lineNumber: 38,
                                            columnNumber: 1,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "p",
                                          {
                                            className:
                                              "text-[11px] text-stone-600",
                                            children: [
                                              "💳 Credit card notice: Additional ",
                                              t.jsxDEV(
                                                "strong",
                                                {
                                                  className:
                                                    "font-bold text-stone-900",
                                                  children: "2% fee",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName: "custom",
                                                  lineNumber: 39,
                                                  columnNumber: 1,
                                                },
                                                this,
                                              ),
                                              " applies to credit card payments to offset processing costs.",
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName: "custom",
                                            lineNumber: 40,
                                            columnNumber: 1,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "img",
                                          {
                                            src: "/payment-methods-and-klarna.svg",
                                            alt: "Payment options",
                                            className:
                                              "max-w-[320px] w-full h-auto object-contain mx-auto pt-1",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName: "custom",
                                            lineNumber: 41,
                                            columnNumber: 1,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName: "custom",
                                      lineNumber: 42,
                                      columnNumber: 1,
                                    },
                                    this,
                                  ),

                                  t.jsxDEV(
                                    "button",
                                    {
                                      type: "submit",
                                      onClick: () => {
                                        window.__hcSelectedPaymentProvider =
                                          "square";
                                      },
                                      className:
                                        "w-full py-3.5 rounded-xl bg-stone-900 hover:bg-black text-white font-bold text-sm transition-colors shadow-md flex justify-center items-center gap-2 cursor-pointer",
                                      children: [
                                        t.jsxDEV(
                                          $s,
                                          { size: 17 },
                                          void 0,
                                          !1,
                                          {
                                            fileName: "custom",
                                            lineNumber: 43,
                                            columnNumber: 1,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "span",
                                          {
                                            children:
                                              ye === "pickup"
                                                ? "Reserve for Free Local Pickup"
                                                : p
                                                  ? "Place Order with Square (Apple Pay, Cards, Afterpay)"
                                                  : "Request Order",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName: "custom",
                                            lineNumber: 44,
                                            columnNumber: 1,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName: "custom",
                                      lineNumber: 45,
                                      columnNumber: 1,
                                    },
                                    this,
                                  ),

                                  p && ye !== "pickup"
                                    ? t.jsxDEV(
                                        "button",
                                        {
                                          type: "submit",
                                          onClick: () => {
                                            window.__hcSelectedPaymentProvider =
                                              "klarna";
                                          },
                                          className:
                                            "w-full mt-2 py-3 rounded-xl bg-[#FFB3C7] hover:bg-[#ffa2b9] text-[#0A0A0A] font-bold text-xs transition-colors shadow-sm flex justify-center items-center gap-2 cursor-pointer border border-[#f79bb3]",
                                          children: [
                                            t.jsxDEV("span", {
                                              className:
                                                "bg-black text-white text-[10px] px-1.5 py-0.5 rounded font-black",
                                              children: "Klarna.",
                                            }),
                                            t.jsxDEV(
                                              "span",
                                              {
                                                children: `Pay in 4 with Klarna (${((((W && (Number(W.retailSurcharge || W.unitCost) || 0)) || 0) + (ye === "shipping" ? 10 : 0)) / 4).toFixed(2)} / mo) • via Stripe`,
                                              },
                                              void 0,
                                              !1,
                                              {
                                                fileName: "custom",
                                                lineNumber: 46,
                                                columnNumber: 1,
                                              },
                                              this,
                                            ),
                                          ],
                                        },
                                        void 0,
                                        !0,
                                        {
                                          fileName: "custom",
                                          lineNumber: 47,
                                          columnNumber: 1,
                                        },
                                        this,
                                      )
                                    : null,
                                  t.jsxDEV(
                                    "p",
                                    {
                                      className:
                                        "text-center text-xs text-stone-400 mt-2.5 font-medium",
                                      children:
                                        ye === "pickup"
                                          ? "No upfront payment required. Your bag will be held for pickup."
                                          : p && u
                                            ? "Instant payment link and order tracking provided upon confirmation."
                                            : "Order confirmation and tracking details will be sent to your email!",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3324,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3312,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 3151,
                          columnNumber: 15,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 3113,
                    columnNumber: 13,
                  },
                  this,
                ),
              },
              void 0,
              !1,
              {
                fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
                lineNumber: 3112,
                columnNumber: 11,
              },
              this,
            );
          })(),
        F &&
          (() => {
            const ae = Wi(F, s, a),
              Fe = io(F, a),
              j =
                ((F == null ? void 0 : F.retailSurcharge) || 0) > 0
                  ? (F == null ? void 0 : F.retailSurcharge) || 0
                  : (F == null ? void 0 : F.unitCost) || 0,
              re = new Date(Date.now() + 2880 * 60 * 1e3).toLocaleString(
                "en-US",
                {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: !0,
                },
              );
            return t.jsxDEV(
              "div",
              {
                className:
                  "fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm overflow-y-auto",
                children: t.jsxDEV(
                  "div",
                  {
                    className:
                      "bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-lg my-auto relative overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200",
                    children: [
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "p-5 sm:p-6 border-b border-stone-100 flex items-center justify-between shrink-0 bg-stone-50/80",
                          children: [
                            t.jsxDEV(
                              "div",
                              {
                                className: "flex items-center gap-3.5",
                                children: [
                                  ae.imageUrl
                                    ? t.jsxDEV(
                                        "img",
                                        {
                                          src: ae.imageUrl || void 0,
                                          alt: F.name,
                                          loading: "lazy",
                                          decoding: "async",
                                          className: `w-14 h-14 rounded-xl object-contain p-1 bg-white border border-stone-200 shadow-sm ${ae.filterClass}`,
                                          referrerPolicy: "no-referrer",
                                          onError: Rn,
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 3360,
                                          columnNumber: 21,
                                        },
                                        this,
                                      )
                                    : t.jsxDEV(
                                        "div",
                                        {
                                          className:
                                            "w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shadow-xs border border-amber-200/60",
                                          children: t.jsxDEV(
                                            Qc,
                                            { size: 22 },
                                            void 0,
                                            !1,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3371,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                        },
                                        void 0,
                                        !1,
                                        {
                                          fileName:
                                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                                          lineNumber: 3370,
                                          columnNumber: 21,
                                        },
                                        this,
                                      ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      children: [
                                        t.jsxDEV(
                                          "div",
                                          {
                                            className:
                                              "flex items-center gap-2",
                                            children: [
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-amber-300",
                                                  children: "48-Hour Hold",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3376,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  className:
                                                    "text-xs font-semibold text-stone-500",
                                                  children: ["$", j.toFixed(2)],
                                                },
                                                void 0,
                                                !0,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3379,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3375,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "h2",
                                          {
                                            className:
                                              "text-xl font-serif tracking-tight text-stone-900 mt-0.5 leading-tight",
                                            children: F.name,
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3381,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        Fe.displayName &&
                                          t.jsxDEV(
                                            "div",
                                            {
                                              className:
                                                "inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-stone-800 text-[11px] font-medium",
                                              children: [
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    className:
                                                      "w-2.5 h-2.5 rounded-full shrink-0 border border-stone-300 shadow-2xs",
                                                    style: {
                                                      backgroundColor:
                                                        Fe.swatch.bg,
                                                      borderColor:
                                                        Fe.swatch.border,
                                                    },
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3384,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "span",
                                                  {
                                                    className: "text-stone-500",
                                                    children: "Color:",
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3388,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                                t.jsxDEV(
                                                  "strong",
                                                  {
                                                    className:
                                                      "font-semibold text-stone-900",
                                                    children: Fe.displayName,
                                                  },
                                                  void 0,
                                                  !1,
                                                  {
                                                    fileName:
                                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                    lineNumber: 3389,
                                                    columnNumber: 25,
                                                  },
                                                  this,
                                                ),
                                              ],
                                            },
                                            void 0,
                                            !0,
                                            {
                                              fileName:
                                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                                              lineNumber: 3383,
                                              columnNumber: 23,
                                            },
                                            this,
                                          ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3374,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3358,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "button",
                              {
                                onClick: () => Se(null),
                                className:
                                  "p-2 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-full transition-colors cursor-pointer",
                                children: t.jsxDEV(
                                  on,
                                  { size: 20 },
                                  void 0,
                                  !1,
                                  {
                                    fileName:
                                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                                    lineNumber: 3398,
                                    columnNumber: 19,
                                  },
                                  this,
                                ),
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3394,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 3357,
                          columnNumber: 15,
                        },
                        this,
                      ),
                      t.jsxDEV(
                        "div",
                        {
                          className:
                            "bg-amber-50/90 border-b border-amber-200/80 p-4 px-6 flex items-start gap-3",
                          children: [
                            t.jsxDEV(
                              a1,
                              {
                                size: 20,
                                className: "text-amber-700 shrink-0 mt-0.5",
                              },
                              void 0,
                              !1,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3404,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                className: "text-xs text-amber-900 space-y-1",
                                children: [
                                  t.jsxDEV(
                                    "p",
                                    {
                                      className: "font-bold text-amber-950",
                                      children:
                                        "Complimentary 48-Hour Reservation Hold",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3406,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "p",
                                    {
                                      className:
                                        "text-amber-800 leading-relaxed",
                                      children: [
                                        "We will save this bag exclusively under your name for ",
                                        t.jsxDEV(
                                          "strong",
                                          { children: "48 hours" },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3410,
                                            columnNumber: 75,
                                          },
                                          this,
                                        ),
                                        ". No upfront payment or credit card is required today.",
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3409,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "p",
                                    {
                                      className:
                                        "font-medium text-[11px] text-amber-900/80 pt-0.5",
                                      children: [
                                        "⏳ Hold will expire on: ",
                                        t.jsxDEV(
                                          "span",
                                          {
                                            className:
                                              "font-bold text-amber-950",
                                            children: re,
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3413,
                                            columnNumber: 44,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3412,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3405,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 3403,
                          columnNumber: 15,
                        },
                        this,
                      ),
                      t.jsxDEV(
                        "form",
                        {
                          onSubmit: On,
                          className: "p-6 space-y-4",
                          children: [
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "label",
                                    {
                                      className:
                                        "block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5",
                                      children: "Your Full Name *",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3422,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "relative",
                                      children: [
                                        t.jsxDEV(
                                          o1,
                                          {
                                            size: 17,
                                            className:
                                              "absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3424,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "input",
                                          {
                                            type: "text",
                                            required: !0,
                                            value: Yt,
                                            onChange: (oe) =>
                                              ss(oe.target.value),
                                            placeholder: "Jane Doe",
                                            className:
                                              "w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3425,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3423,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3421,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "flex items-center justify-between mb-1.5",
                                      children: [
                                        t.jsxDEV(
                                          "label",
                                          {
                                            className:
                                              "block text-xs font-bold text-stone-700 uppercase tracking-wider",
                                            children: "Email Address *",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3439,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "span",
                                          {
                                            className:
                                              "text-[10px] text-stone-500",
                                            children:
                                              "For hold confirmation & receipt",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3442,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3438,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "relative",
                                      children: [
                                        t.jsxDEV(
                                          Ir,
                                          {
                                            size: 17,
                                            className:
                                              "absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3445,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "input",
                                          {
                                            type: "email",
                                            required: !0,
                                            value: gt,
                                            onChange: (oe) =>
                                              Ss(oe.target.value),
                                            placeholder: "jane@example.com",
                                            className:
                                              "w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3446,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3444,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3437,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "flex items-center justify-between mb-1.5",
                                      children: [
                                        t.jsxDEV(
                                          "label",
                                          {
                                            className:
                                              "block text-xs font-bold text-stone-700 uppercase tracking-wider",
                                            children:
                                              "Phone Number or Instagram Handle",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3460,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "span",
                                          {
                                            className:
                                              "text-[10px] text-stone-500",
                                            children: "For pickup notice",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3463,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3459,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "relative",
                                      children: [
                                        t.jsxDEV(
                                          Qp,
                                          {
                                            size: 17,
                                            className:
                                              "absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3466,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "input",
                                          {
                                            type: "text",
                                            value: Z,
                                            onChange: (oe) =>
                                              ne(oe.target.value),
                                            placeholder:
                                              "(555) 000-0000 or @instagram",
                                            className:
                                              "w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3467,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3465,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3458,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "label",
                                    {
                                      className:
                                        "block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2",
                                      children: "Fulfillment Preference",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3479,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className: "grid grid-cols-3 gap-2",
                                      children: [
                                        t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => be("pickup"),
                                            className: `p-2.5 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${Ie === "pickup" ? "border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20" : "border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100"}`,
                                            children: [
                                              t.jsxDEV(
                                                $s,
                                                {
                                                  size: 15,
                                                  className:
                                                    Ie === "pickup"
                                                      ? "text-amber-700"
                                                      : "text-stone-400",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3492,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                {
                                                  children:
                                                    "Local Pickup (Free)",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3493,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3483,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => be("shipping"),
                                            className: `p-2.5 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${Ie === "shipping" ? "border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20" : "border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100"}`,
                                            children: [
                                              t.jsxDEV(
                                                Vo,
                                                {
                                                  size: 15,
                                                  className:
                                                    Ie === "shipping"
                                                      ? "text-amber-700"
                                                      : "text-stone-400",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3505,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                { children: "Ship (+$10)" },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3506,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3496,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "button",
                                          {
                                            type: "button",
                                            onClick: () => be("undecided"),
                                            className: `p-2.5 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${Ie === "undecided" ? "border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/20" : "border-stone-200 bg-stone-50/60 text-stone-600 hover:bg-stone-100"}`,
                                            children: [
                                              t.jsxDEV(
                                                Ca,
                                                {
                                                  size: 15,
                                                  className:
                                                    Ie === "undecided"
                                                      ? "text-amber-700"
                                                      : "text-stone-400",
                                                },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3518,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                              t.jsxDEV(
                                                "span",
                                                { children: "Decide Later" },
                                                void 0,
                                                !1,
                                                {
                                                  fileName:
                                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                                  lineNumber: 3519,
                                                  columnNumber: 23,
                                                },
                                                this,
                                              ),
                                            ],
                                          },
                                          void 0,
                                          !0,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3509,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3482,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3478,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            Ie === "shipping" &&
                              t.jsxDEV(
                                "div",
                                {
                                  className:
                                    "space-y-1.5 animate-in fade-in duration-150",
                                  children: [
                                    t.jsxDEV(
                                      "label",
                                      {
                                        className:
                                          "block text-xs font-bold text-stone-700 uppercase tracking-wider",
                                        children:
                                          "Shipping Address (Optional for hold)",
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 3527,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                    t.jsxDEV(
                                      "textarea",
                                      {
                                        rows: 2,
                                        value: ge,
                                        onChange: (oe) => Be(oe.target.value),
                                        placeholder:
                                          "Street Address, City, State, ZIP",
                                        className:
                                          "w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all resize-none",
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName:
                                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                                        lineNumber: 3530,
                                        columnNumber: 21,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                void 0,
                                !0,
                                {
                                  fileName:
                                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                                  lineNumber: 3526,
                                  columnNumber: 19,
                                },
                                this,
                              ),
                            t.jsxDEV(
                              "div",
                              {
                                children: [
                                  t.jsxDEV(
                                    "label",
                                    {
                                      className:
                                        "block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1",
                                      children:
                                        "Questions or Special Notes (Optional)",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3542,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "input",
                                    {
                                      type: "text",
                                      value: Me,
                                      onChange: (oe) => Pe(oe.target.value),
                                      placeholder:
                                        "e.g., I will pick up on Saturday afternoon",
                                      className:
                                        "w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all",
                                    },
                                    void 0,
                                    !1,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3545,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3541,
                                columnNumber: 17,
                              },
                              this,
                            ),
                            t.jsxDEV(
                              "div",
                              {
                                className:
                                  "pt-3 border-t border-stone-100 space-y-2.5",
                                children: [
                                  t.jsxDEV(
                                    "button",
                                    {
                                      type: "submit",
                                      className:
                                        "w-full py-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm transition-colors shadow-md flex justify-center items-center gap-2 cursor-pointer active:scale-98",
                                      children: [
                                        t.jsxDEV(
                                          Qc,
                                          { size: 17 },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3560,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "span",
                                          {
                                            children:
                                              "Confirm 48-Hour Hold (No Charge Today)",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3561,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3556,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                  t.jsxDEV(
                                    "div",
                                    {
                                      className:
                                        "flex items-center justify-center gap-1.5 text-[11px] text-stone-500 text-center",
                                      children: [
                                        t.jsxDEV(
                                          fu,
                                          {
                                            size: 14,
                                            className:
                                              "text-emerald-600 shrink-0",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3564,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                        t.jsxDEV(
                                          "span",
                                          {
                                            children:
                                              "Guaranteed reserved for 48 hours. Zero obligation or upfront fee.",
                                          },
                                          void 0,
                                          !1,
                                          {
                                            fileName:
                                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                                            lineNumber: 3565,
                                            columnNumber: 21,
                                          },
                                          this,
                                        ),
                                      ],
                                    },
                                    void 0,
                                    !0,
                                    {
                                      fileName:
                                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                                      lineNumber: 3563,
                                      columnNumber: 19,
                                    },
                                    this,
                                  ),
                                ],
                              },
                              void 0,
                              !0,
                              {
                                fileName:
                                  "/app/applet/src/components/CustomerOrderPortal.tsx",
                                lineNumber: 3555,
                                columnNumber: 17,
                              },
                              this,
                            ),
                          ],
                        },
                        void 0,
                        !0,
                        {
                          fileName:
                            "/app/applet/src/components/CustomerOrderPortal.tsx",
                          lineNumber: 3418,
                          columnNumber: 15,
                        },
                        this,
                      ),
                    ],
                  },
                  void 0,
                  !0,
                  {
                    fileName:
                      "/app/applet/src/components/CustomerOrderPortal.tsx",
                    lineNumber: 3354,
                    columnNumber: 13,
                  },
                  this,
                ),
              },
              void 0,
              !1,
              {
                fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
                lineNumber: 3353,
                columnNumber: 11,
              },
              this,
            );
          })(),
        Jt &&
          qt.length > 0 &&
          t.jsxDEV(
            "div",
            {
              className:
                "fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-6 bg-stone-950/80 backdrop-blur-sm",
              children: t.jsxDEV(
                "div",
                {
                  className:
                    "w-full h-full sm:h-auto max-h-[100vh] sm:max-h-[90vh] sm:w-[500px] bg-stone-900 sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col relative border border-stone-800",
                  children: [
                    t.jsxDEV(
                      "button",
                      {
                        onClick: () => es(!1),
                        className:
                          "absolute top-4 right-4 z-50 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/80 transition-colors",
                        children: t.jsxDEV(
                          on,
                          { size: 20 },
                          void 0,
                          !1,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 3582,
                            columnNumber: 15,
                          },
                          this,
                        ),
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 3578,
                        columnNumber: 13,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "div",
                      {
                        className:
                          "flex-1 w-full h-full relative aspect-portrait sm:aspect-square",
                        children: t.jsxDEV(
                          Y9,
                          {
                            photos: qt,
                            bagTitle: Jn || "Custom Bag",
                            colorwayName: Hn,
                            showAngleBadges: !1,
                            showThumbnails: !0,
                            showZoomModal: !0,
                            aspectRatio: "auto",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 3585,
                            columnNumber: 15,
                          },
                          this,
                        ),
                      },
                      void 0,
                      !1,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 3584,
                        columnNumber: 13,
                      },
                      this,
                    ),
                    t.jsxDEV(
                      "div",
                      {
                        className:
                          "p-4 bg-stone-900 border-t border-stone-800 text-center",
                        children: [
                          t.jsxDEV(
                            "h3",
                            {
                              className: "font-serif text-white font-bold",
                              children: [
                                Bs == null ? void 0 : Bs.baseName,
                                " Gallery",
                              ],
                            },
                            void 0,
                            !0,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 3596,
                              columnNumber: 15,
                            },
                            this,
                          ),
                          t.jsxDEV(
                            "p",
                            {
                              className: "text-xs text-stone-400",
                              children:
                                "Authentic handcrafted photos to demonstrate structure and style.",
                            },
                            void 0,
                            !1,
                            {
                              fileName:
                                "/app/applet/src/components/CustomerOrderPortal.tsx",
                              lineNumber: 3597,
                              columnNumber: 15,
                            },
                            this,
                          ),
                        ],
                      },
                      void 0,
                      !0,
                      {
                        fileName:
                          "/app/applet/src/components/CustomerOrderPortal.tsx",
                        lineNumber: 3595,
                        columnNumber: 13,
                      },
                      this,
                    ),
                  ],
                },
                void 0,
                !0,
                {
                  fileName:
                    "/app/applet/src/components/CustomerOrderPortal.tsx",
                  lineNumber: 3577,
                  columnNumber: 11,
                },
                this,
              ),
            },
            void 0,
            !1,
            {
              fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
              lineNumber: 3576,
              columnNumber: 9,
            },
            this,
          ),
        t.jsxDEV(
          Ese,
          { isOpen: me, onClose: () => Bt(!1) },
          void 0,
          !1,
          {
            fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
            lineNumber: 3604,
            columnNumber: 7,
          },
          this,
        ),
        t.jsxDEV(
          "footer",
          {
            className:
              "mt-16 border-t border-stone-200 dark:border-stone-800 py-10 px-4 sm:px-6 lg:px-8 text-center text-xs text-stone-500 dark:text-stone-400",
            children: t.jsxDEV(
              "div",
              {
                className:
                  "max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4",
                children: [
                  t.jsxDEV(
                    "div",
                    {
                      className: "flex items-center gap-2.5",
                      children: [
                        t.jsxDEV(
                          Pp,
                          { size: 28 },
                          void 0,
                          !1,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 3613,
                            columnNumber: 13,
                          },
                          this,
                        ),
                        t.jsxDEV(
                          "span",
                          {
                            className:
                              "font-serif font-semibold text-stone-800 dark:text-stone-200 text-sm",
                            children: "Hook & Chain Studio",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 3614,
                            columnNumber: 13,
                          },
                          this,
                        ),
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                      lineNumber: 3612,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  t.jsxDEV(
                    "div",
                    {
                      className: "flex items-center gap-6",
                      children: [
                        t.jsxDEV(
                          "button",
                          {
                            type: "button",
                            onClick: () => A("track"),
                            className:
                              "hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer",
                            children: "Order Status Tracker",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 3618,
                            columnNumber: 13,
                          },
                          this,
                        ),
                        t.jsxDEV(
                          "button",
                          {
                            type: "button",
                            onClick: () => Ms(),
                            className:
                              "hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer",
                            children: "Mailing List & Drops",
                          },
                          void 0,
                          !1,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 3625,
                            columnNumber: 13,
                          },
                          this,
                        ),
                      ],
                    },
                    void 0,
                    !0,
                    {
                      fileName:
                        "/app/applet/src/components/CustomerOrderPortal.tsx",
                      lineNumber: 3617,
                      columnNumber: 11,
                    },
                    this,
                  ),
                  t.jsxDEV(
                    "div",
                    {
                      className:
                        "flex flex-col items-center sm:items-end gap-2",
                      children: [
                        t.jsxDEV(
                          "div",
                          {
                            className:
                              "flex flex-wrap items-center gap-4 text-[11px]",
                            children: [
                              t.jsxDEV(
                                "a",
                                {
                                  href: "mailto:hookanchain@gmail.com",
                                  className:
                                    "hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer",
                                  children: "Contact Us",
                                },
                                void 0,
                                !1,
                                {
                                  fileName: "custom",
                                  lineNumber: 1,
                                  columnNumber: 1,
                                },
                                this,
                              ),
                              t.jsxDEV(
                                "a",
                                {
                                  href: "/policies#refund",
                                  target: "_blank",
                                  onClick: (e) => {
                                    e.preventDefault();
                                    if (
                                      typeof window.__showLegalModal ===
                                      "function"
                                    ) {
                                      window.__showLegalModal("refund");
                                    } else {
                                      window.open("/policies#refund", "_blank");
                                    }
                                  },
                                  className:
                                    "hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer font-medium",
                                  children: "Refund Policy",
                                },
                                void 0,
                                !1,
                                {
                                  fileName: "custom",
                                  lineNumber: 2,
                                  columnNumber: 1,
                                },
                                this,
                              ),
                              t.jsxDEV(
                                "a",
                                {
                                  href: "/policies#terms",
                                  target: "_blank",
                                  onClick: (e) => {
                                    e.preventDefault();
                                    if (
                                      typeof window.__showLegalModal ===
                                      "function"
                                    ) {
                                      window.__showLegalModal("terms");
                                    } else {
                                      window.open("/policies#terms", "_blank");
                                    }
                                  },
                                  className:
                                    "hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer font-medium",
                                  children: "Terms of Service",
                                },
                                void 0,
                                !1,
                                {
                                  fileName: "custom",
                                  lineNumber: 3,
                                  columnNumber: 1,
                                },
                                this,
                              ),
                              t.jsxDEV(
                                "a",
                                {
                                  href: "/policies#fees",
                                  target: "_blank",
                                  onClick: (e) => {
                                    e.preventDefault();
                                    if (
                                      typeof window.__showLegalModal ===
                                      "function"
                                    ) {
                                      window.__showLegalModal("fee");
                                    } else {
                                      window.open("/policies#fees", "_blank");
                                    }
                                  },
                                  className:
                                    "hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer font-medium",
                                  children: "Fee Notice",
                                },
                                void 0,
                                !1,
                                {
                                  fileName: "custom",
                                  lineNumber: 4,
                                  columnNumber: 1,
                                },
                                this,
                              ),
                              t.jsxDEV(
                                "a",
                                {
                                  href: "/policies",
                                  target: "_blank",
                                  className:
                                    "hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer underline text-stone-600 dark:text-stone-400 flex items-center gap-1",
                                  children: [
                                    "All Policies",
                                    t.jsxDEV(
                                      "span",
                                      {
                                        className: "text-[9px]",
                                        children: "↗",
                                      },
                                      void 0,
                                      !1,
                                      {
                                        fileName: "custom",
                                        lineNumber: 6,
                                        columnNumber: 1,
                                      },
                                      this,
                                    ),
                                  ],
                                },
                                void 0,
                                !0,
                                {
                                  fileName: "custom",
                                  lineNumber: 7,
                                  columnNumber: 1,
                                },
                                this,
                              ),
                            ],
                          },
                          void 0,
                          !0,
                          {
                            fileName: "custom",
                            lineNumber: 5,
                            columnNumber: 1,
                          },
                          this,
                        ),
                        t.jsxDEV(
                          "span",
                          {
                            children: [
                              "© ",
                              new Date().getFullYear(),
                              " Hook & Chain. Handcrafted with care.",
                            ],
                          },
                          void 0,
                          !0,
                          {
                            fileName:
                              "/app/applet/src/components/CustomerOrderPortal.tsx",
                            lineNumber: 3636,
                            columnNumber: 13,
                          },
                          this,
                        ),
                      ],
                    },
                    void 0,
                    !0,
                    { fileName: "custom", lineNumber: 6, columnNumber: 1 },
                    this,
                  ),
                ],
              },
              void 0,
              !0,
              {
                fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
                lineNumber: 3611,
                columnNumber: 9,
              },
              this,
            ),
          },
          void 0,
          !1,
          {
            fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
            lineNumber: 3610,
            columnNumber: 7,
          },
          this,
        ),
      ],
    },
    void 0,
    !0,
    {
      fileName: "/app/applet/src/components/CustomerOrderPortal.tsx",
      lineNumber: 1409,
      columnNumber: 5,
    },
    this,
  );
}
