import fs from 'fs';
let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');

// Email text
code = code.replace(
  `<Mail size={13} className="text-amber-700" />
                          <span>Email</span>`,
  `<Mail size={13} className="text-amber-700" />
                          <span className="hidden xl:inline">Email</span>`
);

// Tracker text
code = code.replace(
  `{copiedOrderId === order.id ? <Check size={13} /> : <LinkIcon size={13} />}
                          <span>{copiedOrderId === order.id ? 'Copied' : 'Tracker'}</span>`,
  `{copiedOrderId === order.id ? <Check size={13} /> : <LinkIcon size={13} />}
                          <span className="hidden xl:inline">{copiedOrderId === order.id ? 'Copied' : 'Tracker'}</span>`
);

// Edit text
code = code.replace(
  `<Pencil size={13} />
                          <span>Edit</span>`,
  `<Pencil size={13} />
                          <span className="hidden xl:inline">Edit</span>`
);

fs.writeFileSync('src/components/Orders.tsx', code);
