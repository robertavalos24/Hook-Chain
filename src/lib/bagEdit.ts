/**
 * What "Edit bag" and "Edit material" open with, and what they save: only the boxes that were changed. A bag may be
 * sold while its window is open, and an older count must not go back over the new one.
 */
import { describedColour, formatMeasurements } from './bagDetails';
import { bagHandle, bagShape } from './bagShape';
import { isItemPublished } from './publishedFilter';
import { isDonatedReadyMadePiece, readyCount, saleFields } from './readyMadeStock';
import { changedBoxes } from './studioSave';
import { savedSurcharge, surchargeFields } from './yarnPricing';

const text = (value: unknown) => String(value ?? '').trim();
const amount = (value: unknown) => Math.max(0, Number(value) || 0);

export interface BagForm {
  name: string;
  retailPrice: number | '';
  stock: number | '';
  baseModel: string;
  handleStyle: string;
  colorway: string;
  photoUrl: string;
  notes: string;
  isDraft: boolean;
  width: string;
  height: string;
  depth: string;
  handleDrop: string;
}

export function bagForm(bag: any): BagForm {
  const size = bag.measurements;
  return {
    name: bag.name || '',
    retailPrice: amount(bag.retailPrice ?? bag.price) || '',
    stock: readyCount(bag),
    // What was saved for this bag, or else what its own name says. Never a guess.
    baseModel: bagShape(bag),
    handleStyle: bagHandle(bag),
    // The same colour as on the bag's page: what was saved for this bag, or else what its description says.
    colorway: bag.colorway || bag.color || describedColour(bag.notes || bag.description),
    photoUrl: bag.photoUrl || bag.imageUrl || (Array.isArray(bag.photos) ? bag.photos[0] : '') || bag.galleryImages?.[0] || '',
    notes: bag.notes || bag.description || '',
    isDraft: !isItemPublished(bag),
    width: text(size?.width),
    height: text(size?.height),
    depth: text(size?.depth),
    handleDrop: text(size?.handleDrop)
  };
}

export function bagChanges(bag: any, form: BagForm): Record<string, unknown> {
  const changed = changedBoxes(bagForm(bag), form);
  const price = amount(form.retailPrice);
  const measurements = { width: text(form.width), height: text(form.height), depth: text(form.depth), handleDrop: text(form.handleDrop) };
  const sale = saleFields({ count: Number(form.stock), hidden: form.isDraft, donated: isDonatedReadyMadePiece(bag) });
  return {
    ...(changed('name') && { name: text(form.name) }),
    ...(changed('retailPrice') && { retailPrice: price, price }),
    // Also when only the old name told the shape: another name would lose what the window shows.
    ...((changed('baseModel') || bagShape({ ...bag, name: form.name }) !== form.baseModel) && { baseModel: form.baseModel }),
    ...(changed('handleStyle') && { handleStyle: form.handleStyle }),
    ...(changed('colorway') && { colorway: text(form.colorway), color: text(form.colorway) }),
    ...(changed('photoUrl') && { photoUrl: text(form.photoUrl), imageUrl: text(form.photoUrl) }),
    ...(changed('notes') && { notes: text(form.notes), description: text(form.notes) }),
    ...(changed('width', 'height', 'depth', 'handleDrop') && { measurements, dimensions: formatMeasurements(measurements) }),
    ...(changed('stock') && sale),
    ...(changed('isDraft') && { isDraft: form.isDraft, isProductionReady: !form.isDraft, isHidden: false, status: sale.status })
  };
}

export interface SupplyForm {
  name: string;
  category: string;
  unit: string;
  stock: number;
  unitCost: number;
  retailSurcharge: number;
  brand: string;
  color: string;
  hex: string;
  link: string;
}

export function supplyForm(supply: any): SupplyForm {
  return {
    name: supply.name || '',
    category: supply.category || 'Yarn',
    unit: supply.unit || (supply.category === 'Yarn' ? 'skein' : 'pcs'),
    stock: Number(supply.stock ?? supply.Current_Stock ?? 0),
    unitCost: Number(supply.unitCost || supply.cost || 0),
    // Read the way the shop reads it, so the box shows what customers really pay.
    retailSurcharge: savedSurcharge(supply),
    brand: supply.brand || '',
    color: supply.color || '',
    hex: supply.hex || '#008080',
    link: supply.link || ''
  };
}

export function supplyChanges(supply: any, form: SupplyForm): Record<string, unknown> {
  const changed = changedBoxes(supplyForm(supply), form);
  const stock = amount(form.stock);
  const cost = amount(form.unitCost);
  return {
    ...(changed('name') && { name: text(form.name) }),
    ...(changed('category') && { category: form.category }),
    ...(changed('unit') && { unit: text(form.unit) || 'pcs' }),
    ...(changed('stock') && { stock, Current_Stock: stock }),
    ...(changed('unitCost') && { unitCost: cost, cost }),
    // Saved under every name the shop reads it by, so the amount typed is the amount customers pay.
    ...(changed('retailSurcharge') && surchargeFields(form.retailSurcharge)),
    ...(changed('brand') && { brand: text(form.brand) }),
    ...(changed('color') && { color: text(form.color) || text(form.name) }),
    ...(changed('hex') && { hex: form.hex }),
    ...(changed('link') && { link: text(form.link) })
  };
}
