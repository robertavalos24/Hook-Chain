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
