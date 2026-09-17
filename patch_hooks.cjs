const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

// Replace standard react imports with window based
code = code.replace(
  /import React, { useState, useEffect, useCallback } from "react";/,
  `import React from "react";\nconst { useState, useEffect, useCallback } = (window as any).HookAndChainReact || (window as any).React || React;`
);

fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched React hooks to use global dispatcher");
