/**
 * The window of a custom order style: what its boxes open with, and what is saved from them. A size only keeps what is
 * its own. An empty box means the same as its style, here, on the Prices page and in the shop.
 */
import { isValidImageUrl } from '../utils/cloudinary';
import { asInShop, called, firstChoice, hasOwnPrice, isHandleOnly, isInShop, ownMeasurements } from './customStyles';
import { priceProblem, typedPrice } from './priceList';
import { isItemPublished } from './publishedFilter';
import { realPhoto } from './realPhotos';
import { changedBoxes } from './studioSave';
import { morePhotos } from './stylePhotos';
import { amountOf } from './yarnPricing';

export interface SizeDraft {
  /** Stays the same while the window is open, also when the size gets another name. */
  key: string;
  name: string;
  price: string;
  description: string;
  dimensions: string;
  skeins: string;
  photo: string;
  /** Whether customers can pick it. */
  isShown: boolean;
  /** It goes with the next save. */
  isRemoved: boolean;
  /** The size as the shop has it. A new one has none. */
  saved?: Record<string, any>;
}

export interface PartDraft {
  materialId: string;
  quantity: string;
  notes?: string;
  /** False for a part customers pay for by itself: it doesn't count for the bag. */
  isIncluded?: boolean;
}

export interface StyleDraft {
  name: string;
  price: string;
  description: string;
  dimensions: string;
  hookSize: string;
  skeins: string;
  photo: string;
  /** The photos besides the main one. */
  photos: string[];
  isShown: boolean;
  sizes: SizeDraft[];
  /** The key of the size customers start with. */
  first: string;
  parts: PartDraft[];
}

const text = (value: unknown): string => String(value ?? '').trim();
const inBox = (amount: unknown): string => (amountOf(amount) ? String(amountOf(amount)) : '');

/** Where a style's main photo has been kept over time. */
const PHOTO_PLACES = ['imageUrl', 'photoUrl', 'coverImageOverride', 'photo', 'image'];
/** The shop's own icon stood in for a missing photo. */
const photoIn = (place: any): string => (/icon-512|logo\.svg/.test(text(place?.url ?? place)) ? '' : text(place?.url ?? place));

/** The yarn stands among a style's parts. */
const isYarnLine = (line: any): boolean => /yarn/i.test(line.materialId) || /skein/i.test(line.notes ?? '');

export const blankSize = (key: string): SizeDraft => ({ key, name: '', price: '', description: '', dimensions: '', skeins: '', photo: '', isShown: true, isRemoved: false });

function sizeDrafts(style: Record<string, any>, main: string, skeins: string): SizeDraft[] {
  const { yarnVariants } = asInShop(style);
  // The photos of the sizes were kept by themselves. An older style can have a size that is only there: customers can't pick that one.
  const photos = Object.entries(style.variationPhotos ?? {})
    .filter(([name]) => name.trim() && !['variationPhotos', 'imageUrl', '__primary__'].includes(name))
    .map(([name, photo]) => ({ name, photo: photoIn(photo) }));
  const sizes: any[] = [...yarnVariants, ...photos.filter(({ name }) => !called(name, yarnVariants)).map(({ name }) => ({ name, isHidden: true }))];

  return sizes.map((saved, nth) => {
    const photo = called(saved.name, photos)?.photo ?? photoIn(saved.imageUrl);
    const own = inBox(saved.yarnQuantity ?? style.baselineSkeinsByVariation?.[saved.name]);
    return {
      key: `s${nth}`,
      name: text(saved.name),
      price: hasOwnPrice(style, saved) ? inBox(saved.retailPrice) : '',
      description: text(saved.description),
      // What a size only has as a copy of its style isn't its own
      dimensions: ownMeasurements(style, { dimensions: saved.dimensions || style.variationDimensions?.[saved.name] }),
      skeins: own === skeins ? '' : own,
      photo: photo === main ? '' : photo,
      isShown: isItemPublished(saved),
      isRemoved: false,
      saved
    };
  });
}

/** What the window opens with. A new style starts empty and hidden. */
export function styleDraft(style: Record<string, any> = {}): StyleDraft {
  const lines: any[] = (style.materials ?? []).filter((line: any) => line?.materialId);
  const yarn = lines.find(isYarnLine);
  const skeins = inBox(yarn?.quantity);
  const photo = PHOTO_PLACES.map((place) => photoIn(style[place])).find(Boolean) ?? '';
  const sizes = sizeDrafts(style, photo, skeins);
  return {
    name: text(style.name),
    price: inBox(asInShop(style).retailPrice),
    description: text(style.description),
    dimensions: text(style.dimensions),
    hookSize: text(style.hookSize),
    skeins,
    photo,
    // `galleryImages` never reached customers. They do once the style is saved from this window.
    photos: morePhotos(photo, style.galleryPhotos ?? style.galleryImages),
    isShown: isHandleOnly(style.name) ? isItemPublished(style) : isInShop(style),
    sizes,
    first: firstChoice(sizes.filter((size) => size.isShown).map((size) => ({ key: size.key, isDefault: size.saved?.isDefault })))?.key ?? '',
    parts: lines.filter((line) => line !== yarn).map(({ materialId, quantity, notes, isIncluded }) => ({ materialId: String(materialId), quantity: text(quantity ?? 1), notes, isIncluded }))
  };
}

/** The sizes that stay. */
export const keptSizes = (draft: StyleDraft): SizeDraft[] => draft.sizes.filter((size) => !size.isRemoved);

/** The size customers start with: the one chosen for that, or else the first they can pick. */
export function firstSize(draft: StyleDraft): SizeDraft | undefined {
  const offered = keptSizes(draft).filter((size) => size.isShown);
  return offered.find((size) => size.key === draft.first) ?? offered[0];
}

/** Why a handle has no switch and no price that counts. */
export const HANDLES_ELSEWHERE = "Handles aren't offered as a bag. Customers choose them in the order steps, which you set in Settings under “Custom order steps”.";

/** How a style is put in the shop, or kept back. */
export const shownFields = (isShown: boolean) => ({ isProductionReady: isShown, isDraft: !isShown, isHidden: false, status: isShown ? 'Live' : 'Draft' });

/** Why the style can't be saved the way it is typed. '' when it can. */
export function styleProblem(draft: StyleDraft): string {
  const name = text(draft.name);
  const sizes = keptSizes(draft);
  if (!name) return 'Give the style a name first.';
  if (sizes.some((size) => !text(size.name))) return 'Give each size a name, or remove it.';
  const twin = sizes.find((size, nth) => called(size.name, sizes.slice(0, nth)));
  if (twin) return `Two sizes are called ${text(twin.name)}. Give one of them another name.`;

  const isOffered = draft.isShown && !isHandleOnly(name);
  if (isOffered && !draft.price.trim()) return `Add a price before you show ${name} in the shop.`;
  const priced = [{ kind: 'style' as const, name, price: draft.price }, ...sizes.map((size) => ({ kind: 'size' as const, name: text(size.name), price: size.price }))];
  for (const { kind, name: whose, price } of priced) {
    const wrong = price.trim() && priceProblem(kind, price);
    if (wrong) return `${whose} ${wrong}.`;
  }
  if ([draft, ...sizes].some(({ skeins }) => skeins.trim() && !amountOf(skeins))) return 'Write the skeins of yarn as a number, such as 2 or 1.5.';
  if (draft.parts.some(({ quantity }) => !amountOf(quantity))) return 'Write how many of each part go in as a number, or remove the part.';

  const isLink = (url: string) => !url.trim() || isValidImageUrl(url);
  if (!isLink(draft.photo)) return "A photo link starts with https://. Check the main photo's link.";
  const unlinked = sizes.find((size) => !isLink(size.photo));
  if (unlinked) return `A photo link starts with https://. Check the link of ${text(unlinked.name)}.`;
  if (isOffered && ![draft, ...sizes].some(({ photo }) => realPhoto(photo.trim()))) return `Add a photo before you show ${name} in the shop.`;
  return '';
}

/** Prices and sizes are saved together. From then on they are the shop's (`ownPrices`), and a size holds only what is its own. */
function pricesAndSizes(draft: StyleDraft) {
  const main = text(draft.photo);
  const first = firstSize(draft);
  const yarnVariants = keptSizes(draft).map((size) => {
    const { retailPrice, dimensions, yarnQuantity, imageUrl, isHidden, isDraft, isProductionReady, status, ...rest } = size.saved ?? {};
    const name = text(size.name);
    const price = typedPrice('size', size.price);
    const photo = text(size.photo);
    return {
      ...rest,
      id: `var_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      name,
      description: text(size.description),
      isDefault: size === first,
      ...(price !== null && { retailPrice: price }),
      ...(text(size.dimensions) && { dimensions: text(size.dimensions) }),
      ...(amountOf(size.skeins) && { yarnQuantity: amountOf(size.skeins) }),
      ...(photo && photo !== main && { imageUrl: photo }),
      ...(!size.isShown && { isHidden: true })
    };
  });
  return {
    retailPrice: typedPrice('style', draft.price),
    ownPrices: true,
    yarnVariants,
    // The older places for the same things are cleared, so nothing that was taken off comes back from there
    variants: [],
    variationPhotos: Object.fromEntries(yarnVariants.filter((size) => size.imageUrl).map((size) => [size.name, size.imageUrl])),
    variationDimensions: {},
    baselineSkeinsByVariation: {}
  };
}

/** What goes into one, with its yarn first. Customers choose the colour, so the yarn is any of the studio's. */
function materialsOf(draft: StyleDraft, style?: Record<string, any>) {
  const skeins = amountOf(draft.skeins);
  const yarn = (style?.materials ?? []).find((line: any) => line?.materialId && isYarnLine(line)) ?? { materialId: 'mat-yarn-tshirt-standard' };
  return [
    ...(skeins ? [{ ...yarn, quantity: skeins, notes: `${skeins} ${skeins === 1 ? 'skein' : 'skeins'} of yarn` }] : []),
    ...draft.parts.map((part) => ({ ...part, quantity: amountOf(part.quantity) }))
  ];
}

/** What to save: only what changed since the window opened with `style`. Without one, a whole new style. */
export function styleChanges(draft: StyleDraft, style?: Record<string, any>): Record<string, unknown> {
  const changed = changedBoxes(styleDraft(style), draft);
  const photo = text(draft.photo);
  const photos = morePhotos(photo, draft.photos);
  return {
    ...(!style && { collection: 'Artisan Studio' }), // the words on its photo
    ...(changed('name') && { name: text(draft.name) }),
    ...(changed('description') && { description: text(draft.description) }),
    ...(changed('dimensions') && { dimensions: text(draft.dimensions) }),
    ...(changed('hookSize') && { hookSize: text(draft.hookSize) }),
    // What the window shows is what customers get, also when the shop had something else
    ...((!style || draft.isShown !== isItemPublished(style)) && shownFields(draft.isShown)),
    ...((changed('photos') || (!style?.galleryPhotos && photos.length > 0)) && { galleryPhotos: photos }),
    ...(changed('photo') && { ...Object.fromEntries(PHOTO_PLACES.filter((place) => style?.[place]).map((place) => [place, ''])), imageUrl: photo }),
    ...(changed('skeins', 'parts') && { materials: materialsOf(draft, style) }),
    ...((!style || changed('price', 'dimensions', 'skeins', 'photo', 'sizes', 'first')) && pricesAndSizes(draft))
  };
}
