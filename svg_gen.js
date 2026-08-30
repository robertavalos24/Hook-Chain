const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
  <rect width="200" height="200" fill="#D8C3A5" />
  <path d="M 30 30 q 20 -10 40 20 t -20 30 t -30 -20 z M 100 120 q 30 -20 50 30 t -30 40 t -40 -30 z M 150 30 q 20 10 30 30 t -20 20 t -30 -30 z M 30 140 q 30 20 50 -10 t -30 -30 t -30 20 z M 170 150 q -20 20 -40 0 t 20 -30 t 30 10 z M 90 20 q 15 10 20 5 M 20 90 q 15 -10 20 5 M 180 90 q -15 -10 -20 5 M 100 190 q 10 -15 5 -20" fill="none" stroke="#8B4513" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 50 50 q 10 0 10 10 t -10 10 t -10 -10 z M 130 150 q 10 0 10 10 t -10 10 t -10 -10 z M 170 50 q 10 0 10 10 t -10 10 t -10 -10 z M 50 160 q 10 0 10 10 t -10 10 t -10 -10 z M 140 160 q 10 0 10 10 t -10 10 t -10 -10 z" fill="#141414" />
</svg>`;
const b64 = "data:image/svg+xml;base64," + Buffer.from(svg).toString('base64');
const fs = require('fs');
fs.writeFileSync('svg_out.txt', b64);
