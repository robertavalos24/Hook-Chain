    <script>window.HC_APP_VERSION = "v1.0.4";</script>
    <meta name="description" content="Handcrafted crochet items, custom artisan commissions, and handcrafted crochet studio." />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="alternate icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="shortcut icon" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/favicon.svg" />
    <meta property="og:title" content="Hook & Chain | Handcrafted Crochet & Custom Items" />
    <meta property="og:description" content="Handcrafted crochet items, custom artisan commissions, and handcrafted crochet studio." />
    <meta property="og:image" content="/logo.svg" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="/logo.svg" />
    
    <!-- Google Fonts for Premium Visual Identity (Asynchronously loaded to prevent render-blocking) -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400&family=Manrope:wght@300;400;500;600;700;800&family=Outfit:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap" onload="this.onload=null;this.rel='stylesheet'">
    <noscript>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,400&family=Manrope:wght@300;400;500;600;700;800&family=Outfit:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap">
    </noscript>
    
    <style>
      /* Mobile anti-overlap rules: prevent bottom floating widgets from blocking buttons & UI */
      #hc-environment-floating-badge {
        display: none !important;
      }
      @media (max-width: 768px) {
        #hc-staging-toolbelt {
          display: none !important;
        }
      }
      /* When Testing Mode is active with admin signed in, apply prominent yellow testing banner styling */
      body.hc-testing-mode-active header {
        border-top: 3px solid #eab308 !important;
      }
      #hc-environment-top-bar {
        font-family: -apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif;
      }
    </style>
    
    <script>
      (function() {
        try {
          if (localStorage.getItem('hc_migration_v2_applied')) {
            return;
          }
          var emailKeys = [
            'hc_email_placed',
            'hc_email_crocheting',
            'hc_email_completed',
            'hc_email_delayed',
            'hc_email_shipped',
            'hc_email_review',
            'hc_email_pickup',
            'hc_email_care_guide',
            'hc_email_res_reminder',
            'hc_business_name',
            'hc_owner_name',
            'hc_settings'
          ];
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k) {
              var v = localStorage.getItem(k);
              if (v && (/atelier/i.test(v) || /roberta/i.test(v))) {
                var cleaned = v
                  .replace(/Hook\s*&\s*Chain\s*Atelier/gi, 'Hook & Chain')
                  .replace(/Atelier/gi, 'Studio')
                  .replace(/Roberta\s*Avalos/gi, 'Robert Avalos')
                  .replace(/Roberta/gi, 'Robert');
                localStorage.setItem(k, cleaned);
              }
            }
          }
          // Clean up legacy separate ready-made inventory key and merge into unified hc_materials
          try {
            var rawMat = localStorage.getItem('hc_materials');
            var mats = rawMat ? JSON.parse(rawMat) : [];
            var matChanged = false;
            var legacyReadyMade = localStorage.getItem('hc_ready_made_inventory');
            if (legacyReadyMade) {
              try {
                var legacyBags = JSON.parse(legacyReadyMade);
                if (Array.isArray(legacyBags) && legacyBags.length > 0) {
                  for (var b = 0; b < legacyBags.length; b++) {
                    var lBag = legacyBags[b];
                    var exists = mats.some(function(m) { 
                      return m.id === lBag.id || (m.name === lBag.name && (m.category === 'Ready-Made Items' || m.unit === 'bags')); 
                    });
                    if (!exists) {
                      mats.push({
                        id: lBag.id || ('ready_bag_' + Date.now() + '_' + b),
                        name: lBag.name || 'Ready-Made Handcrafted Bag',
                        category: 'Ready-Made Items',
                        unit: 'bags',
                        retailType: 'ready-made',
                        price: lBag.retailPrice || lBag.price || 80,
                        retailPrice: lBag.retailPrice || lBag.price || 80,
                        stock: lBag.stock !== undefined ? lBag.stock : 1,
                        imageUrl: lBag.imageUrl || '/chelsea_leopard_bag.jpg',
                        color: lBag.color || '#d2b48c',
                        supplier: 'In-House Studio',
                        baseModel: lBag.baseModel || 'Chelsea Regular'
                      });
                      matChanged = true;
                    }
                  }
                }
              } catch(e) {}
            }

            for (var m = 0; m < mats.length; m++) {
              if ((mats[m].category === 'Ready-Made Items' || mats[m].unit === 'bags') && 
                  (mats[m].name || '').toLowerCase().indexOf('leopard') !== -1) {
                if (!mats[m].imageUrl || mats[m].imageUrl === '/leopard.jpg' || mats[m].imageUrl === '/leopard.svg') {
                  mats[m].imageUrl = '/chelsea_leopard_bag.jpg';
                  matChanged = true;
                }
              }
            }
            if (matChanged) {
              localStorage.setItem('hc_materials', JSON.stringify(mats));
            }
          } catch(e) {}
          localStorage.setItem('hc_migration_v2_applied', 'true');
        } catch (e) {
          console.warn('LocalStorage migration error:', e);
        }
      })();
    </script>
    <script>
      (function() {
        function isAdmin() { return localStorage.getItem("hc_admin_authenticated") === "true"; }
        function pullFromServer() {
          fetch('/api/db/state').then(function(r) { return r.json(); }).then(function(res) {
            if (res && res.success && res.data) {
              if (res.data.materials && res.data.materials.length > 0) {
                localStorage.setItem("hc_materials", JSON.stringify(res.data.materials));
                window.dispatchEvent(new CustomEvent("hc_materials_updated", { detail: res.data.materials }));
                window.dispatchEvent(new Event("storage"));
              }
            }
          }).catch(function(e) { console.warn("Pull sync failed", e); });
        }
        function pushToServer() {
          if (!isAdmin()) return;
          var mats = localStorage.getItem("hc_materials");
          var toSave = {};
          if (mats) toSave.materials = JSON.parse(mats);
          fetch('/api/db/save-all', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(toSave)
          }).catch(function(e) { console.warn("Push sync failed", e); });
        }
        
        if (isAdmin()) {
          pushToServer();
        } else {
          pullFromServer();
        }
        
        window.addEventListener("hc_materials_updated", function() { if (isAdmin()) pushToServer(); });
        window.addEventListener("storage", function(e) {
           if (e.key === "hc_materials" && isAdmin()) pushToServer();
        });
      })();
    </script>
    <script>
      // High-performance asynchronous and on-demand loader for auxiliary studio modules
      window.hcLoadScript = function(src, cb) {
        var cleanSrc = src.split('?')[0];
        if (document.querySelector('script[src*="' + cleanSrc + '"]')) {
          if (cb) cb();
          return;
        }
        var s = document.createElement("script");
        s.src = src;
        s.defer = true;
        if (cb) s.onload = cb;
        document.head.appendChild(s);
      };

      // Idle scheduler: preloads modal toolkits in background only after initial store is interactive
      (function() {
        var secondaryModules = [
          "/staging-and-admin-bar.js?v=4",
          "/commission-builder-modal.js?v=4",
          "/ready-made-builder-modal.js?v=4",
          "/studio-settings-hub.js?v=4",
          "/order-status-dashboard.js?v=4",
          "/admin-recipe-picker.js?v=4",
          "/recipe-builder-matrix.js?v=4",
          "/markets-register-manager.js?v=4",
          "/inspiration-social-manager.js?v=4",
          "/jsQR.js"
        ];
        var idx = 0;
        function loadNextModule() {
          if (idx < secondaryModules.length) {
            window.hcLoadScript(secondaryModules[idx++], function() {
              if ("requestIdleCallback" in window) {
                requestIdleCallback(loadNextModule, { timeout: 1200 });
              } else {
                setTimeout(loadNextModule, 100);
              }
            });
          }
        }
        function startIdlePreload() {
          if ("requestIdleCallback" in window) {
            requestIdleCallback(loadNextModule, { timeout: 3000 });
          } else {
            setTimeout(loadNextModule, 1500);
          }
        }
        if (document.readyState === "complete") {
          startIdlePreload();
        } else {
          window.addEventListener("load", startIdlePreload);
        }

        // If URL hash targets admin/staging immediately, load admin modules right away
        if (window.location.hash.includes("admin") || window.location.hash.includes("staging") || window.location.hash.includes("register")) {
          window.hcLoadScript("/staging-and-admin-bar.js?v=4");
          window.hcLoadScript("/studio-settings-hub.js?v=4");
          window.hcLoadScript("/markets-register-manager.js?v=4");
        }
      })();
    </script>
    <script>
      // Global listener to route custom commission triggers to the Master A La Carte builder
      document.addEventListener("click", function(e) {
        var t = e.target;
        if (!t) return;
        var btn = t.closest("button, a");
        if (!btn) return;
        var text = (btn.innerText || btn.textContent || "").toLowerCase().trim();
        
        // Settings Interceptor
        if (text === "settings" || btn.getAttribute("href") === "#settings") {
           e.preventDefault();
           e.stopPropagation();
           if (window.renderStudioSettingsHub) {
              window.renderStudioSettingsHub();
           } else {
              window.hcLoadScript("/studio-settings-hub.js?v=4", function() {
                if (window.renderStudioSettingsHub) window.renderStudioSettingsHub();
              });
           }
           return;
        }

        // Ready-Made Shop A La Carte Builder Interceptor
        if (window.location.hash.includes("ready-made")) {
          if (text.includes("add ready-made item") || text.includes("add retail item") || text.includes("edit ready-made item")) {
             e.preventDefault();
             e.stopPropagation();
             var openRM = function() {
               var existing = document.getElementById("hc-ready-made-builder-root");
               if (existing) {
                 var root = existing._reactRoot;
                 if (root) root.unmount();
                 existing.remove();
               }
               if (window.renderReadyMadeBuilderModal) window.renderReadyMadeBuilderModal();
             };
             if (window.renderReadyMadeBuilderModal) {
               openRM();
             } else {
               window.hcLoadScript("/ready-made-builder-modal.js?v=4", openRM);
             }
             return;
          }
        }

        // Commission Builder Interceptor
        if (
          (text.includes("commission") && (text.includes("start") || text.includes("build") || text.includes("customize") || text.includes("create"))) && !text.includes("receive immediate email alerts") ||
          btn.getAttribute("data-action") === "open-commission-builder" ||
          btn.getAttribute("href") === "#custom-builder"
        ) {
          e.preventDefault();
          e.stopPropagation();
          var initial = text.includes("clutch") ? "clutch" : "chelsea";
          if (window.openCommissionBuilder) {
            window.openCommissionBuilder(initial);
          } else {
            window.hcLoadScript("/commission-builder-modal.js?v=4", function() {
              if (window.openCommissionBuilder) window.openCommissionBuilder(initial);
            });
          }
        }
      }, true);

      // High-performance scroll decoupling to avoid hover recalculations during touch/wheel scrolling
      (function() {
        var isScrollingTimer = null;
        window.addEventListener('scroll', function() {
          if (!document.body.classList.contains('is-scrolling')) {
            document.body.classList.add('is-scrolling');
          }
          if (isScrollingTimer) clearTimeout(isScrollingTimer);
          isScrollingTimer = setTimeout(function() {
            document.body.classList.remove('is-scrolling');
          }, 80);
        }, { passive: true });
      })();
    </script>
  <script>
  (function() {
    window.__showLegalModal = function(initialTab) {
      initialTab = initialTab || "refund";
      var existing = document.getElementById("hc-legal-modal-root");
      if (existing) {
        existing.remove();
      }

      var modalRoot = document.createElement("div");
      modalRoot.id = "hc-legal-modal-root";
      modalRoot.style.cssText = "position: fixed; inset: 0; z-index: 999999; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,0.65); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); opacity: 0; transition: opacity 0.2s ease-out;";

      var card = document.createElement("div");
      card.id = "hc-legal-modal-card";
      card.style.cssText = "background: #ffffff; color: #1c1917; width: 100%; max-width: 660px; max-height: 88vh; border-radius: 18px; box-shadow: 0 25px 60px -15px rgba(0,0,0,0.4); display: flex; flex-direction: column; overflow: hidden; transform: scale(0.96); transition: transform 0.2s ease-out; font-family: -apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif;";

      var headerHtml = `
        <div style="padding: 16px 20px; border-bottom: 1px solid #e7e5e4; display: flex; align-items: center; justify-content: space-between; background: #fafaf9;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 20px; line-height: 1;">📜</span>
            <div>
              <div style="font-weight: 700; font-size: 15px; color: #1c1917; line-height: 1.2;">Studio Policies & Terms</div>
              <div style="font-size: 11px; color: #78716c; font-weight: 500;">Hook & Chain • Artisan Studio</div>
            </div>
          </div>
          <button id="hc-modal-close-btn" style="background: #f5f5f4; border: 1px solid #e7e5e4; border-radius: 8px; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #57534e; font-size: 16px; font-weight: bold; transition: all 0.1s;">✕</button>
        </div>
        <div style="display: flex; border-bottom: 1px solid #e7e5e4; background: #f5f5f4; padding: 4px 8px; gap: 6px; overflow-x: auto;">
          <button class="hc-tab-btn" data-tab="refund" style="flex: 1; padding: 8px 10px; font-size: 12px; font-weight: 700; border-radius: 8px; border: none; cursor: pointer; transition: all 0.15s; white-space: nowrap;">🧶 Refund Policy</button>
          <button class="hc-tab-btn" data-tab="terms" style="flex: 1; padding: 8px 10px; font-size: 12px; font-weight: 700; border-radius: 8px; border: none; cursor: pointer; transition: all 0.15s; white-space: nowrap;">📜 Terms of Service</button>
          <button class="hc-tab-btn" data-tab="privacy" style="flex: 1; padding: 8px 10px; font-size: 12px; font-weight: 700; border-radius: 8px; border: none; cursor: pointer; transition: all 0.15s; white-space: nowrap;">🔒 Privacy Policy</button>
          <button class="hc-tab-btn" data-tab="fee" style="flex: 1; padding: 8px 10px; font-size: 12px; font-weight: 700; border-radius: 8px; border: none; cursor: pointer; transition: all 0.15s; white-space: nowrap;">💳 2% Fee Notice</button>
        </div>
      `;

      var bodyHtml = `
        <div id="hc-modal-body" style="padding: 20px; overflow-y: auto; flex: 1; font-size: 13.5px; line-height: 1.6; color: #44403c;">
        </div>
      `;

      var footerHtml = `
        <div style="padding: 12px 20px; border-top: 1px solid #e7e5e4; background: #fafaf9; display: flex; align-items: center; justify-content: space-between; font-size: 12px;">
          <a href="/policies" target="_blank" rel="noopener noreferrer" style="color: #57534e; text-decoration: underline; font-weight: 600; display: flex; align-items: center; gap: 4px;">
            <span>Open as Separate Page</span>
            <span>↗</span>
          </a>
          <button id="hc-modal-dismiss-btn" style="background: #1c1917; color: #ffffff; border: none; border-radius: 8px; padding: 8px 18px; font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.15s;">Got it, Close</button>
        </div>
      `;

      card.innerHTML = headerHtml + bodyHtml + footerHtml;
      modalRoot.appendChild(card);
      document.body.appendChild(modalRoot);

      requestAnimationFrame(function() {
        modalRoot.style.opacity = "1";
        card.style.transform = "scale(1)";
      });

      var tabContents = {
        refund: `
          <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 12px; padding: 14px 16px; margin-bottom: 14px;">
            <div style="font-weight: 700; font-size: 13.5px; color: #9f1239; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
              <span>🚫</span> Strict No-Refunds Policy
            </div>
            <div style="color: #881337; font-size: 12.5px; line-height: 1.55;">
              <strong>Refund policy is strictly no refunds upon purchase.</strong> Every Hook & Chain piece is an individually handcrafted artisan creation, and custom commissions are made strictly to customer specifications. Because of the bespoke, labor-intensive nature of hand-crocheted goods, all sales are final upon placement.
            </div>
          </div>

          <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 14px 16px; margin-bottom: 14px;">
            <div style="font-weight: 700; font-size: 13.5px; color: #92400e; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
              <span>🧶</span> Mandatory Non-Refundable Deposit for Materials
            </div>
            <div style="color: #78350f; font-size: 12.5px; line-height: 1.55;">
              <strong>A deposit is strictly required in order to source materials</strong> (including custom yarn skeins, hardware, chains, lining, and notions) and reserve dedicated workshop production time. Because materials are purchased immediately upon ordering, <strong>all deposits are 100% non-refundable</strong> under all circumstances.
            </div>
          </div>

          <div style="font-weight: 700; color: #1c1917; margin: 12px 0 6px 0; font-size: 13.5px;">Craftsmanship Guarantee</div>
          <p style="margin-bottom: 10px; font-size: 12.5px; color: #57534e;">
            If your piece exhibits a structural craftsmanship defect upon delivery, contact us within <strong>48 hours</strong> of receipt at <a href="mailto:hookanchain@gmail.com" style="color: #1c1917; font-weight: 600; text-decoration: underline;">hookanchain@gmail.com</a> with photos for prompt artisan resolution.
          </p>
        `,
        terms: `
          <div style="margin-bottom: 14px;">
            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">1. Handcrafted Artisan Production</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 10px;">Each item is handcrafted stitch-by-stitch by our independent studio. Production queues range from 7 to 14 business days depending on yarn sourcing availability.</p>

            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">2. Final Sale & Non-Refundable Deposit</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 10px;">A deposit is required to purchase materials (custom yarn, hardware, chains) and reserve workshop scheduling. All sales and deposits are strictly non-refundable upon purchase.</p>

            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">3. Accepted Payment Gateways</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 10px;">• <strong>Square (Primary):</strong> Apple Pay (iOS/Safari), Google Pay, Credit/Debit Cards, Cash App, Afterpay Pay-in-4.<br>• <strong>Stripe Checkout:</strong> Klarna Pay-in-4 interest-free installments.</p>

            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">4. Credit Card Processing Fee Notice</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 10px;">If you use a credit card, we will charge an additional 2% fee and any applicable taxes to help offset processing costs. This is not more than we pay in fees.</p>
          </div>
        `,
        privacy: `
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 14px 16px; margin-bottom: 14px;">
            <div style="font-weight: 700; font-size: 13.5px; color: #166534; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
              <span>🔒</span> Studio Privacy & Data Protection
            </div>
            <div style="color: #14532d; font-size: 12.5px; line-height: 1.55;">
              We value and safeguard your personal information. Your contact details, delivery addresses, and custom order specifications are collected solely to handcraft and fulfill your items. We never sell, rent, or monetize customer data.
            </div>
          </div>

          <div style="margin-bottom: 14px;">
            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">1. Information We Collect</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 10px;">When placing a custom order or inquiry, we collect your name, email address, phone number (for dispatch/pickup updates), shipping address, and your bespoke design specifications (such as yarn colors, dimensions, and hardware options).</p>

            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">2. Bank-Grade Payment Security</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 10px;">All online checkout transactions are processed directly through certified Level 1 PCI-DSS payment gateways (Square and Stripe). Hook & Chain never collects, sees, or stores your credit card number or CVV.</p>

            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">3. Data Retention & Secure Cloud Sync</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 10px;">Your order history and tracking numbers are retained securely to provide lifetime craftsmanship support and historical pattern records. You may request deletion or export of your customer data at any time by contacting us.</p>

            <div style="font-weight: 700; color: #1c1917; font-size: 13.5px; margin-bottom: 4px;">4. Contact Studio Regarding Privacy</div>
            <p style="font-size: 12.5px; color: #57534e; margin-bottom: 6px;">For questions regarding your data privacy, contact the artisan studio directly at <a href="mailto:hookanchain@gmail.com" style="color: #1c1917; font-weight: 600; text-decoration: underline;">hookanchain@gmail.com</a>.</p>
          </div>
        `,
        fee: `
          <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 14px 16px; margin-bottom: 14px;">
            <div style="font-weight: 700; font-size: 13.5px; color: #92400e; margin-bottom: 6px; display: flex; align-items: center; gap: 6px;">
              <span>💳</span> Official Credit Card Fee Notice
            </div>
            <div style="color: #78350f; font-size: 13px; line-height: 1.55; font-weight: 600;">
              "If you use a credit card, we will charge an additional 2% fee and any applicable taxes to help offset processing costs. This is not more than we pay in fees."
            </div>
          </div>

          <div style="font-weight: 700; color: #1c1917; margin: 12px 0 6px 0; font-size: 13.5px;">Why does this surcharge apply?</div>
          <p style="font-size: 12.5px; color: #57534e; margin-bottom: 12px;">
            As an independent handcrafted artisan studio, merchant gateways charge processing and interchange fees on every credit card transaction. The 2% fee directly offsets merchant gateway processing charges and never exceeds our actual incurred processing fees.
          </p>

          <div style="text-align: center; padding-top: 10px; border-top: 1px solid #f5f5f4;">
            <img src="/payment-methods-and-klarna.svg" alt="Payment Gateways" width="320" height="42" style="max-width: 320px; width: 100%; height: auto; margin: 0 auto; display: block;" />
          </div>
        `
      };

      function renderTab(tabKey) {
        var body = document.getElementById("hc-modal-body");
        if (body && tabContents[tabKey]) {
          body.innerHTML = tabContents[tabKey];
        }
        var btns = card.querySelectorAll(".hc-tab-btn");
        btns.forEach(function(b) {
          if (b.getAttribute("data-tab") === tabKey) {
            b.style.background = "#ffffff";
            b.style.color = "#1c1917";
            b.style.boxShadow = "0 1px 3px rgba(0,0,0,0.1)";
          } else {
            b.style.background = "transparent";
            b.style.color = "#78716c";
            b.style.boxShadow = "none";
          }
        });
      }

      function closeModal() {
        modalRoot.style.opacity = "0";
        card.style.transform = "scale(0.96)";
        setTimeout(function() {
          modalRoot.remove();
        }, 180);
      }

      renderTab(initialTab);

      card.querySelectorAll(".hc-tab-btn").forEach(function(btn) {
        btn.addEventListener("click", function() {
          renderTab(this.getAttribute("data-tab"));
        });
      });

      document.getElementById("hc-modal-close-btn").addEventListener("click", closeModal);
      document.getElementById("hc-modal-dismiss-btn").addEventListener("click", closeModal);
      modalRoot.addEventListener("click", function(e) {
        if (e.target === modalRoot) {
          closeModal();
        }
      });

      var escHandler = function(e) {
        if (e.key === "Escape") {
          closeModal();
          window.removeEventListener("keydown", escHandler);
        }
      };
      window.addEventListener("keydown", escHandler);
    };

    
      // ==========================================
      // Global Ready-Made Donation Handler
      // ==========================================
      window.__donateReadyMadeItem = function(bag) {
        if (!bag) return;
        
        var overlay = document.createElement("div");
        overlay.id = "hc-donate-modal";
        overlay.style.cssText = "position: fixed; inset: 0; z-index: 9999999; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,0.5); backdrop-filter: blur(4px); opacity: 0; transition: opacity 0.2s ease-out;";
        
        var card = document.createElement("div");
        card.style.cssText = "background: #fdfcfb; border: 1px solid #e7e5e4; width: 100%; max-width: 420px; border-radius: 16px; box-shadow: 0 20px 40px -10px rgba(0,0,0,0.15); display: flex; flex-direction: column; overflow: hidden; transform: scale(0.96); transition: transform 0.2s ease-out; font-family: -apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', Roboto, sans-serif;";
        
        // Load markets from global state
        var markets = window.__appMarkets || [];
        var activeMarkets = markets.filter(function(m) { return m.status !== 'cancelled' && m.status !== 'completed'; });
        var marketOptions = activeMarkets.map(function(m) {
           var mName = m.name || '';
           return '<option value="' + mName.replace(/"/g, '&quot;') + '">' + mName + ' (' + (m.startDate || 'Upcoming') + ')</option>';
        }).join("");
        
        card.innerHTML = `
          <div style="padding: 16px; border-bottom: 1px solid #e7e5e4; display: flex; justify-content: space-between; align-items: center; background: #fff;">
            <h2 style="margin: 0; font-size: 16px; font-weight: 700; color: #1c1917; font-family: 'Playfair Display', serif;">Process Donation</h2>
            <button id="hc-donate-close" style="background: none; border: none; font-size: 18px; cursor: pointer; color: #a8a29e;">✕</button>
          </div>
          <div style="padding: 20px; display: flex; flex-direction: column; gap: 16px;">
            <div style="display: flex; gap: 12px; align-items: center; background: #fff; padding: 12px; border-radius: 12px; border: 1px solid #e7e5e4; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
              <div style="width: 48px; height: 48px; border-radius: 8px; background: #f5f5f4; display: flex; align-items: center; justify-content: center; font-size: 20px;">👜</div>
              <div>
                <div style="font-weight: 700; font-size: 14px; color: #1c1917;">${bag.name}</div>
                <div style="font-size: 11px; color: #78716c; margin-top: 2px;">Retail Value: ${bag.retailPrice || bag.price || 0} • Stock: ${bag.stock}</div>
              </div>
            </div>
            
            <div>
              <label style="display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #57534e; margin-bottom: 6px;">Select Existing Market (Optional)</label>
              <select id="hc-donate-market-select" style="width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #d6d3d1; font-size: 14px; font-weight: 600; color: #1c1917; outline: none; box-sizing: border-box; background: #fff;">
                <option value="">-- Custom Event --</option>
                ${marketOptions}
              </select>
            </div>

            <div>
              <label style="display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #57534e; margin-bottom: 6px;">Or Type Custom Event Name</label>
              <input id="hc-donate-event" type="text" placeholder="e.g. Dallas Pride Charity Auction" style="width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #d6d3d1; font-size: 14px; font-weight: 600; color: #1c1917; outline: none; box-sizing: border-box;" />
            </div>
            
            <div>
              <label style="display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #57534e; margin-bottom: 6px;">Quantity</label>
              <input id="hc-donate-qty" type="number" min="1" max="${bag.stock}" value="1" style="width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #d6d3d1; font-size: 14px; font-weight: 600; color: #1c1917; outline: none; box-sizing: border-box;" />
            </div>
          </div>
          <div style="padding: 16px; border-top: 1px solid #e7e5e4; display: flex; justify-content: flex-end; gap: 8px; background: #fff;">
            <button id="hc-donate-cancel" style="padding: 8px 16px; border-radius: 8px; border: none; background: transparent; color: #57534e; font-weight: 700; font-size: 13px; cursor: pointer;">Cancel</button>
            <button id="hc-donate-submit" style="padding: 8px 20px; border-radius: 8px; border: 1px solid #d97706; background: #f59e0b; color: #451a03; font-weight: 700; font-size: 13px; cursor: pointer; box-shadow: 0 2px 4px rgba(245, 158, 11, 0.2);">Confirm Donation</button>
          </div>
        `;
        
        overlay.appendChild(card);
        document.body.appendChild(overlay);
        
        requestAnimationFrame(function() {
          overlay.style.opacity = "1";
          card.style.transform = "scale(1)";
        });
        
        // Link select to input
        var selectEl = document.getElementById("hc-donate-market-select");
        var inputEl = document.getElementById("hc-donate-event");
        selectEl.onchange = function() {
           if (selectEl.value) {
              inputEl.value = selectEl.value;
           } else {
              inputEl.value = "";
           }
        };

        function closeModal() {
          overlay.style.opacity = "0";
          card.style.transform = "scale(0.96)";
          setTimeout(function() { overlay.remove(); }, 200);
        }
        
        document.getElementById("hc-donate-close").onclick = closeModal;
        document.getElementById("hc-donate-cancel").onclick = closeModal;
        
        var submitBtn = document.getElementById("hc-donate-submit");
        submitBtn.onclick = function() {
          var eventName = inputEl.value.trim() || "General Donation";
          var qty = parseInt(document.getElementById("hc-donate-qty").value) || 1;
          
          if (qty > bag.stock) {
            alert("Cannot donate more than available stock!");
            return;
          }
          
          submitBtn.innerText = "Processing...";
          submitBtn.disabled = true;
          submitBtn.style.opacity = "0.7";
          
          fetch("/api/donate-ready-made", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "donate_ready_made",
              itemId: bag.id,
              itemName: bag.name,
              eventName: eventName,
              quantity: qty,
              retailValue: bag.retailPrice || bag.price
            })
          })
          .then(res => res.json())
          .then(data => {
            if (data.success) {
               var materialsRaw = localStorage.getItem("hc_materials");
               if (materialsRaw) {
                 var mats = JSON.parse(materialsRaw);
                 for (var i = 0; i < mats.length; i++) {
                   if (mats[i].id === bag.id) {
                     mats[i].stock = Math.max(0, (mats[i].stock || 0) - qty);
                     break;
                   }
                 }
                 localStorage.setItem("hc_materials", JSON.stringify(mats));
               }
               closeModal();
               if (window.__showEnvironmentToast) {
                 window.__showEnvironmentToast("🎁 Donation processed and inventory updated!", true);
               } else {
                 alert("Donation processed successfully!");
               }
               setTimeout(function() { window.location.reload(); }, 600);
            } else {
               throw new Error(data.error || "Failed");
            }
          })
          .catch(err => {
            alert("Error processing donation: " + err.message);
            submitBtn.innerText = "Confirm Donation";
            submitBtn.disabled = false;
            submitBtn.style.opacity = "1";
          });
        };
      };

      function startObserver() {
        if (document.body) {
          observer.observe(document.body, { childList: true, subtree: true });
        } else {
          document.addEventListener("DOMContentLoaded", function() {
            if (document.body) {
              observer.observe(document.body, { childList: true, subtree: true });
            }
          });
        }
      }
      startObserver();

      // Initial render check
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", renderEnvironmentUI);
      } else {
        renderEnvironmentUI();
      }
    })();
  })();
</script>
