const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

const replacement = `if (textRes.includes('<title>Starting Server</title>')) {
          throw new Error("Server is restarting. Please wait a moment and try again.");
        }
        throw new Error("Invalid response from server. Please try again.");`;

code = code.replace(
  /throw new Error\("Invalid response from server\. Please try again\."\);/g,
  replacement
);

fs.writeFileSync('src/components/Materials.tsx', code);
console.log('Fixed frontend error');
