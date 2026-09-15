const fs = require('fs');

const css = `
    <!-- TEMP VISUAL UPGRADE PREVIEW -->
    <style id="temporary-visual-upgrades">
      /* 1. Artisan Typography: Map Playfair Display to main headings & key titles */
      h1, h2, h3, .font-serif-preview {
        font-family: 'Playfair Display', serif !important;
        letter-spacing: -0.01em;
      }
      /* Soften the extreme font weights of system sans-serif when switching to serif */
      .font-black, .font-extrabold {
        font-weight: 700 !important; 
      }
      
      /* 2. Canvas Texture: Soft organic noise on backgrounds */
      body {
        background-color: #faf9f6 !important;
        background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.02'/%3E%3C/svg%3E") !important;
      }

      /* 3. Warm Tactile Shadows: Re-tint Tailwind shadows to match the amber/stone theme */
      .shadow-sm, .shadow-md, .shadow-lg, .shadow-xl, .shadow-2xl {
        box-shadow: 0 4px 14px 0 rgba(120, 110, 100, 0.08), 0 2px 4px 0 rgba(120, 110, 100, 0.03) !important;
      }
      .shadow-inner {
        box-shadow: inset 0 2px 4px 0 rgba(120, 110, 100, 0.06) !important;
      }

      /* 4. Fluid State Transitions & Tactile Micro-Interactions */
      button, label.cursor-pointer, .cursor-pointer {
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, background-color 0.2s ease !important;
      }
      button:active, label.cursor-pointer:active {
        transform: scale(0.97) !important;
      }
      button:hover:not(:disabled), label.cursor-pointer:hover {
        box-shadow: 0 6px 20px 0 rgba(180, 140, 100, 0.12) !important;
      }
      
      /* Elevate Builder Cards */
      .hc-modal-container {
        border: 1px solid rgba(230, 220, 210, 0.8) !important;
        background-color: #fdfcfb !important;
      }
    </style>
    <!-- END TEMP VISUAL UPGRADE PREVIEW -->
`;

let html = fs.readFileSync('index.html', 'utf8');

if (html.includes('id="temporary-visual-upgrades"')) {
  // Replace existing
  html = html.replace(/<!-- TEMP VISUAL UPGRADE PREVIEW -->[\s\S]*<!-- END TEMP VISUAL UPGRADE PREVIEW -->/, css.trim());
} else {
  // Inject before </head>
  html = html.replace('</head>', css + '\n  </head>');
}

fs.writeFileSync('index.html', html);
console.log("Injected preview CSS.");
