import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

const s1 = `        'Completed': 3`;
const r1 = `        'Completed': 3,
        'Unpaid & Complete': 3,
        'Paid & Complete': 4`;
code = code.replace(s1, r1);

const s2 = `  const completedOrders = orders.filter(o => o.status === 'Completed');`;
const r2 = `  const completedOrders = orders.filter(o => o.status === 'Completed' || o.status === 'Paid & Complete' || o.status === 'Unpaid & Complete');`;
code = code.replace(s2, r2);

const s3 = `order.status === 'Completed' ? 'bg-green-100 text-green-800' :`;
const r3 = `(order.status === 'Completed' || order.status === 'Paid & Complete') ? 'bg-green-100 text-green-800' :
                      order.status === 'Unpaid & Complete' ? 'bg-rose-100 text-rose-800' :`;
code = code.replace(s3, r3);

fs.writeFileSync('src/components/Dashboard.tsx', code);
