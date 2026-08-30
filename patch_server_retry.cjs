const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  /return await getAIClient\(\)\.models\.generateContent\(\{/g,
  `let retries = 3;
      while (retries > 0) {
        try {
          return await getAIClient().models.generateContent({`
);

code = code.replace(
  /contents: promptText,\n\s*config: configObj\n\s*\}\);\n\s*\};/g,
  `contents: promptText,
        config: configObj
      });
        } catch (e) {
          retries--;
          if (retries === 0 || (!e.message.includes('503') && !e.message.includes('429'))) throw e;
          console.warn("High demand or rate limit. Retrying in 4 seconds...");
          await new Promise(r => setTimeout(r, 4000));
        }
      }
    };`
);

fs.writeFileSync('server.ts', code);
