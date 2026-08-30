import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

code = code.replace(
  `import React, { useState, useMemo } from 'react';`,
  `import React, { useState, useMemo, useEffect } from 'react';`
);
fs.writeFileSync('src/components/Dashboard.tsx', code);
