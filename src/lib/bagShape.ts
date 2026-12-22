/**
 * A ready-made bag's shape and handle, as the admin shows them.
 *
 * The admin shows what was saved for the bag, or else what the bag's own name says, or else
 * nothing. It never fills in a shape or a handle the bag may not have.
 */

/** The shapes the shop makes, as the admin names them. */
export const BAG_SHAPES: readonly string[] = ['Sam Clutch', 'Chelsea', 'Chelsea Mini', 'Chelsea Double', 'Ella B'];

/** The value kept for a bag that is none of the shop's usual shapes. */
export const OTHER_SHAPE = 'Custom Silhouette';

/** The handles the "Add a bag" builder saves, in its own words. */
const HANDLES: readonly { value: string; label: string; short: string }[] = [
  { value: 'inlaid', label: 'Handle built into the bag', short: 'built-in handle' },
  { value: 'top', label: 'Top handle', short: 'top handle' },
  { value: 'shoulder', label: 'Shoulder strap', short: 'shoulder strap' },
  { value: 'none', label: 'No handle', short: 'no handle' },
];

type BagLike = { baseModel?: unknown; name?: unknown; handleStyle?: unknown } | null | undefined;
type Choice = { value: string; label: string };

const text = (value: unknown) => String(value ?? '').trim();
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Saved for a bag that is none of the usual shapes: by the builder, and by the "Edit bag" pop-up. */
const CUSTOM_SHAPE = /^custom (bag|silhouette)$/i;
/** Words that only say "this is a ready-made bag". They are not a shape. */
const NOT_A_SHAPE = /^ready-?made( items?| bags?)?$/i;
/** What the old "Edit bag" pop-up filled in by itself for a handle. It says nothing about the bag. */
const NOT_A_HANDLE = /^(standard|default|n\/a|-)$/i;

/** The shop's shape a bag's own name starts with. Longest first, so a Chelsea Mini is not a Chelsea. */
function shapeInName(name: unknown): string {
  const lower = text(name).toLowerCase();
  const longestFirst = [...BAG_SHAPES].sort((a, b) => b.length - a.length);
  return longestFirst.find((shape) => lower.startsWith(shape.toLowerCase())) || '';
}

/** A bag's shape in the admin's names, or '' when neither its records nor its name say. */
export function bagShape(bag: BagLike): string {
  const saved = text(bag?.baseModel);
  const named = shapeInName(bag?.name);

  if (!saved || NOT_A_SHAPE.test(saved)) return named;
  // The builder has no Ella B, so those bags were saved as a custom shape. Their name is more exact.
  if (CUSTOM_SHAPE.test(saved)) return named || OTHER_SHAPE;
  // The builder saves the Chelsea under a name of its own.
  const shape = same(saved, 'Chelsea Regular') ? 'Chelsea' : saved;
  // The old pop-up filled in plain "Chelsea" for a Chelsea Mini or a Chelsea Double. Their name is more exact.
  if (named && !same(named, shape) && named.toLowerCase().startsWith(shape.toLowerCase())) return named;
  return shape;
}

/** How a shape is named on screen. */
export function shapeLabel(shape: string): string {
  return shape === OTHER_SHAPE ? 'Custom shape' : shape;
}

/** "Not set", the usual choices, and the bag's own saved value when it is none of those. */
function withOwn(usual: Choice[], current: string): Choice[] {
  const choices = [{ value: '', label: 'Not set' }, ...usual];
  const own = text(current);
  if (own && !choices.some((choice) => choice.value === own)) choices.push({ value: own, label: own });
  return choices;
}

/** The choices for a bag's shape. The box can always show the shape the bag really has. */
export function shapeChoices(current: string): Choice[] {
  return withOwn(
    [...BAG_SHAPES.map((shape) => ({ value: shape, label: shape })), { value: OTHER_SHAPE, label: shapeLabel(OTHER_SHAPE) }],
    current,
  );
}

/** The handle saved for a bag, or '' when none was (or only the old pop-up's "Standard"). */
export function bagHandle(bag: BagLike): string {
  const saved = text(bag?.handleStyle);
  return NOT_A_HANDLE.test(saved) ? '' : saved;
}

/** How a handle is named on screen: the builder's short codes in its own words, anything else as typed. */
export function handleLabel(handle: string): string {
  return HANDLES.find((usual) => usual.value === handle)?.label ?? handle;
}

/** The choices for a bag's handle. A handle typed earlier is offered too. */
export function handleChoices(current: string): Choice[] {
  return withOwn(HANDLES.map(({ value, label }) => ({ value, label })), NOT_A_HANDLE.test(text(current)) ? '' : current);
}

/** The line under a bag's name: its shape and its handle, as far as they are known. */
export function bagSummary(bag: BagLike): string {
  const handle = bagHandle(bag);
  const usual = HANDLES.find((choice) => choice.value === handle);
  const handleWords = usual ? usual.short : !handle || /handle|strap/i.test(handle) ? handle : `${handle} handle`;
  return [shapeLabel(bagShape(bag)), handleWords].filter(Boolean).join(', ');
}
