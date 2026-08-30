const fs = require('fs');
let text = fs.readFileSync('src/components/Orders.tsx', 'utf8');

text = text.replace(
  /'Placed': 2,\n          \n        };/g,
  `'Placed': 2,\n          'Unpaid & Complete': 3,\n          'Paid & Complete': 4\n        };`
);

fs.writeFileSync('src/components/Orders.tsx', text);
