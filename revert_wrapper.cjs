const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');
code = code.replace(/window\.__MarketsWrapper = MarketsRegisterManager;\n/g, '');
code = code.replace(/import React from "react";\nconst { useState, useEffect, useCallback } = \(window as any\)\.HookAndChainReact \|\| \(window as any\)\.React \|\| React;/g, 'import React, { useState, useEffect, useCallback } from "react";');
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Reverted wrapper and hooks");
