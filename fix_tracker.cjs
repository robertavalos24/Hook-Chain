const fs = require('fs');
let text = fs.readFileSync('src/components/CustomerOrderTracker.tsx', 'utf8');

text = text.replace(
  /{ status: 'Completed', icon: Box, label: 'Finished', desc: 'Final details and packaging complete.' }/,
  `{ status: 'Complete', icon: Box, label: 'Finished', desc: 'Final details and packaging complete.' }`
);

text = text.replace(
  /const currentStepIndex = steps.findIndex\(s => s.status === order.status\);/,
  `let currentStepIndex = steps.findIndex(s => s.status === order.status);\n  if (order.status === 'Paid & Complete' || order.status === 'Unpaid & Complete') {\n    currentStepIndex = 2;\n  }`
);

fs.writeFileSync('src/components/CustomerOrderTracker.tsx', text);
