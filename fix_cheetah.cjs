const fs = require('fs');

let content = fs.readFileSync('src/utils/colorwayCatalog.ts', 'utf8');

const oldCheetah = content.match(/export const YARN_PHOTO_CHEETAH = createSvgDataUrl\(\`<svg xmlns="http:\/\/www.w3.org\/2000\/svg"[^]*?<\/svg>\`\);/)[0];

const newCheetah = `export const YARN_PHOTO_CHEETAH = createSvgDataUrl(\`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 680" width="680" height="680">
  <defs>
    <radialGradient id="bgGlowCheetah" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#f7f2ea"/>
    </radialGradient>
    <linearGradient id="cheetahBase" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E2B78D"/>
      <stop offset="50%" stop-color="#CD9A6D"/>
      <stop offset="100%" stop-color="#B57B4B"/>
    </linearGradient>
    <pattern id="leopardSpots" width="60" height="70" patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
      <!-- Dense Leopard print -->
      <!-- Big rosette 1 -->
      <path d="M 10 15 C 8 10 15 8 20 12 C 23 15 20 22 15 22 C 10 22 12 18 10 15 Z" fill="#111111"/>
      <path d="M 23 18 C 25 21 21 25 18 26 C 15 27 12 25 15 23" fill="#301C11"/>
      <!-- Spot 2 -->
      <circle cx="35" cy="12" r="4" fill="#111111"/>
      <!-- Rosette 2 -->
      <path d="M 45 25 C 40 20 50 18 55 22 C 60 25 55 35 48 35 C 40 35 45 29 45 25 Z" fill="#1A1A1A"/>
      <circle cx="50" cy="27" r="2.5" fill="#5F3A22"/>
      <path d="M 52 38 C 55 35 59 38 57 42 C 55 45 49 42 52 38 Z" fill="#0A0A0A"/>
      <!-- Spot 3 -->
      <path d="M 25 35 C 22 35 20 40 25 43 C 28 45 32 38 25 35 Z" fill="#111111"/>
      <!-- Rosette 3 -->
      <path d="M 12 45 C 8 45 8 55 12 55 C 18 55 18 45 12 45 Z" fill="#0A0A0A"/>
      <circle cx="12" cy="50" r="2" fill="#5F3A22"/>
      <path d="M 15 60 C 12 58 15 54 18 56 Z" fill="#0A0A0A"/>
      <!-- Spot 4 -->
      <path d="M 40 50 C 35 55 45 60 48 55 C 50 50 45 45 40 50 Z" fill="#111111"/>
    </pattern>
    <filter id="cheetahShadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#4D351E" flood-opacity="0.25"/>
    </filter>
  </defs>
  <rect width="680" height="680" fill="url(#bgGlowCheetah)"/>
  
  <g filter="url(#cheetahShadow)" transform="translate(60, 80)">
    <!-- Base Roll -->
    <rect x="20" y="20" width="520" height="420" rx="140" fill="url(#cheetahBase)"/>
    <!-- Leopard Pattern Overlay -->
    <rect x="20" y="20" width="520" height="420" rx="140" fill="url(#leopardSpots)"/>
    
    <!-- Strands & Windings (creates the tubular fabric yarn look) -->
    <path d="M 60 120 Q 280 220 500 160" stroke="#111" stroke-width="4" fill="none" opacity="0.3"/>
    <path d="M 40 240 Q 300 380 520 280" stroke="#F5D0AB" stroke-width="6" fill="none" opacity="0.3"/>
    <path d="M 80 320 Q 260 400 480 340" stroke="#111" stroke-width="5" fill="none" opacity="0.3"/>
    <path d="M 120 40 Q 250 180 380 40" stroke="#111" stroke-width="3" fill="none" opacity="0.2"/>
    <path d="M 180 40 Q 300 240 450 40" stroke="#F5D0AB" stroke-width="4" fill="none" opacity="0.2"/>
  </g>
</svg>\`);`;

content = content.replace(oldCheetah, newCheetah);
fs.writeFileSync('src/utils/colorwayCatalog.ts', content);
console.log('Fixed Cheetah');
