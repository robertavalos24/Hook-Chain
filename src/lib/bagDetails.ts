/**
 * Turns a ready-made bag record into clean, customer-facing details.
 * Inventory records mix free text ("Premium T-shirt yarn, gold hardware.") with structured notes
 * ("Base Item: Sam Clutch\nColor/Yarn: Black\nAdditions: Gold Hardware"), and some fields hold
 * internal values ("Custom Bag", "Ready-Made Items", "top"). This keeps only what reads well.
 */
export interface BagMeasurements {
  width?: number | string;
  height?: number | string;
  depth?: number | string;
  handleDrop?: number | string;
}

export interface BagDetailRow { label: string; value: string }

const INTERNAL_VALUES = /^(custom bag|ready-?made items?|ready-?made|handcrafted heirloom|standard|none|n\/a|-|top|default)$/i;

const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const sentence = (v: string) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : v);

function parseStructured(description: string): Record<string, string> {
  const out: Record<string, string> = {};
  description.split(/\n+/).forEach((line) => {
    const m = line.match(/^\s*([A-Za-z/ ]{3,24}):\s*(.+)$/);
    if (m) out[m[1].trim().toLowerCase()] = m[2].trim();
  });
  return out;
}

/** The colour a bag's own description names ("Color/Yarn: Black"), or ''. */
export function describedColour(description: unknown): string {
  const lines = parseStructured(String(description || ''));
  return clean(lines['color/yarn'] || lines['colour/yarn'] || lines['color']);
}

const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function formatMeasurements(m?: BagMeasurements | null): string {
  if (!m) return '';
  const w = num(m.width), h = num(m.height), d = num(m.depth), drop = num(m.handleDrop);
  const body = [w, h, d].filter(Boolean);
  const parts: string[] = [];
  if (body.length) {
    const named = [w && `${w}″ wide`, h && `${h}″ tall`, d && `${d}″ deep`].filter(Boolean);
    parts.push(named.join(', '));
  }
  if (drop) parts.push(`${drop}″ handle drop`);
  return parts.join('; ');
}

export function bagDetails(bag: any) {
  const name = clean(bag?.name);
  const [nameFamily, ...rest] = name.split(/\s+[-–—]\s+/);
  const description = String(bag?.description || '').trim();
  const structured = parseStructured(description);
  const isStructured = Object.keys(structured).length > 0;

  const silhouette = clean(structured['base item'] || structured['base bag'] || nameFamily || bag?.style);
  const colourRaw = clean(bag?.color || describedColour(description) || rest.join(' - '));
  const additions = clean(structured['additions'])
    .split(/\s*,\s*/)
    .filter((a) => a && !INTERNAL_VALUES.test(a));
  const handle = clean(bag?.handleStyle);
  // A strap is not called a handle: neither the saved "shoulder" nor a strap the owner typed.
  if (/^shoulder$/i.test(handle)) {
    if (!additions.some((a) => /strap/i.test(a))) additions.push('Shoulder strap');
  } else if (handle && !INTERNAL_VALUES.test(handle)) additions.push(/handle|strap/i.test(handle) ? handle : `${handle} handle`);
  else if (/^top$/i.test(handle) && !additions.some((a) => /handle/i.test(a))) additions.push('Top handle');
  const hardware = clean(bag?.hardwareColor);
  if (hardware && !INTERNAL_VALUES.test(hardware) && !additions.some((a) => /hardware/i.test(a))) {
    additions.push(/hardware/i.test(hardware) ? hardware : `${hardware} hardware`);
  }

  const size = formatMeasurements(bag?.measurements) || clean(bag?.dimensions || bag?.specs);

  // Prose description: free text only (structured notes are shown as rows instead).
  const prose = isStructured
    ? description.split(/\n+/).filter((l) => !/^\s*[A-Za-z/ ]{3,24}:/.test(l)).join(' ').trim()
    : description;

  const rows: BagDetailRow[] = [];
  if (silhouette && !INTERNAL_VALUES.test(silhouette)) rows.push({ label: 'Silhouette', value: silhouette });
  if (colourRaw) rows.push({ label: 'Colour', value: sentence(colourRaw) });
  if (additions.length) rows.push({ label: 'Finishes', value: additions.map(sentence).join(', ') });
  if (size) rows.push({ label: 'Size', value: size });
  rows.push({ label: 'Made from', value: 'T-shirt yarn, crocheted by hand in Dallas' });

  return {
    silhouette,
    colour: colourRaw,
    size,
    rows,
    prose: prose || `Crocheted by hand from T-shirt yarn in our Dallas studio.`
  };
}
