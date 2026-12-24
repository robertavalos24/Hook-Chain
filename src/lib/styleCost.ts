/** What one bag of a custom order style costs to make: its yarn and its parts, at what the studio pays for them. */
import { dollars } from './money';
import { keptSizes, type PartDraft, type StyleDraft } from './styleForm';
import { amountOf, isYarnColour } from './yarnPricing';

const costOf = (supply: any): number => amountOf(supply?.unitCost || supply?.cost);

/** These two could be picked in the editor before this one without being among the studio's supplies. */
const FRAMES: Record<string, { name: string; unitCost: number }> = {
  'mat-hw-purse-frame-kiss': { name: 'Purse frame (kiss-lock)', unitCost: 12 },
  'mat-hw-purse-frame-bridge': { name: 'Purse frame (arch)', unitCost: 14.5 }
};

/** What most of the studio's yarn colours cost a skein. Customers choose the colour, so a style has no yarn of its own. */
export function usualSkeinCost(supplies: any[]): number | null {
  const costs = supplies.filter(isYarnColour).map(costOf).filter(Boolean);
  const times = (cost: number) => costs.filter((each) => each === cost).length;
  return costs.length ? costs.reduce((usual, cost) => (times(cost) > times(usual) ? cost : usual)) : null;
}

/** The studio's supplies that can go into a bag besides its yarn. */
export const partsToPick = (supplies: any[]): any[] =>
  supplies.filter((supply) => !/yarn/i.test(`${supply.category} ${supply.yarnType}`)).sort((a, b) => String(a.name).localeCompare(String(b.name)));

/** What a part is called, and what all of it costs in one bag. Null when the studio hasn't said. */
export function partLine(part: PartDraft, supplies: any[]): { name: string; cost: number | null } {
  const supply = supplies.find((each) => String(each.id) === part.materialId) ?? FRAMES[part.materialId];
  return { name: supply?.name || part.notes || 'A part', cost: costOf(supply) ? amountOf(amountOf(part.quantity) * costOf(supply)) : null };
}

/** The parts that count for the bag itself. */
const countedParts = (draft: StyleDraft, supplies: any[]) => draft.parts.filter((part) => part.isIncluded !== false).map((part) => partLine(part, supplies));

/** What one costs in each size, or as it is for a style without sizes. Null as long as something isn't known. */
export function makingCosts(draft: StyleDraft, supplies: any[]): Array<{ key: string; name: string; cost: number | null }> {
  const skein = usualSkeinCost(supplies);
  const parts = countedParts(draft, supplies);
  const all = [{ key: '', name: '', skeins: '' }, ...keptSizes(draft)];
  return (all.length > 1 ? all.slice(1) : all).map(({ key, name, skeins }) => {
    const amount = amountOf(skeins || draft.skeins);
    const isKnown = amount > 0 && skein !== null && parts.every(({ cost }) => cost !== null);
    return { key, name, cost: isKnown ? amountOf(amount * skein + parts.reduce((sum, { cost }) => sum + cost!, 0)) : null };
  });
}

/** The same in a sentence, or what is missing for it. */
export function costInWords(draft: StyleDraft, supplies: any[]): string {
  const skein = usualSkeinCost(supplies);
  const unknown = countedParts(draft, supplies).find(({ cost }) => cost === null);
  const costs = makingCosts(draft, supplies).filter((each): each is { key: string; name: string; cost: number } => each.cost !== null);
  if (skein === null) return 'Add what your yarn costs under “Yarn colours & supplies” to see what one costs to make.';
  if (unknown) return `Add what ${unknown.name} costs under “Yarn colours & supplies” to see what one costs to make.`;
  if (!costs.length) return 'Fill in the skeins to see what one costs to make.';
  const amounts = costs.every(({ cost }) => cost === costs[0].cost) ? dollars(costs[0].cost) : costs.map(({ name, cost }) => `${dollars(cost)} for ${name}`).join(', ');
  return `About ${amounts} to make one, with yarn at ${dollars(skein)} a skein.`;
}
