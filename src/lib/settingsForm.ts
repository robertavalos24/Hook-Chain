/**
 * Settings (admin): what the shop keeps, in five parts with an address each, /api/config/<part>.
 *
 * The page holds a part twice: as the shop has it, and as it is typed. A part that couldn't be read is missing from
 * both, so the page has no boxes for it, and only a part that was changed is sent. What couldn't be loaded can't go
 * back over what the shop really has.
 */
import { isValidImageUrl, validateDirectImageUrl } from '../utils/cloudinary';
import { DEFAULT_PRICE_BUILDER_BAG_STYLES, normalizePriceBuilderConfig, type PriceBuilderConfig } from './priceBuilder';
import { isItemPublished } from './publishedFilter';
import { isAiPhoto } from './realPhotos';
import { readReply, sendSave } from './studioSave';

export interface CustomerQuote {
  id: string;
  name: string;
  quote: string;
  photoUrl?: string;
}

export interface ShopSettings {
  /** The percentage is text while it is typed, so that its box can be empty. */
  general: { depositPercent: number | string };
  socials: { instagram: string; handle: string; tiktok: string; etsy: string; pinterest: string; facebook: string };
  hero: { imageUrl: string; title: string; badge: string; fallbackImage: string };
  story: { makerPhotoUrl: string; testimonials: CustomerQuote[] };
  'price-builder': PriceBuilderConfig;
}
export type SettingsPart = keyof ShopSettings;
type SomeSettings = Partial<ShopSettings>;

const NAMES: Record<SettingsPart, string> = {
  general: 'the deposit',
  socials: 'your social links',
  hero: 'the first photo',
  story: 'the About page',
  'price-builder': 'your prices and add-ons',
};
export const SETTINGS_PARTS = Object.keys(NAMES) as SettingsPart[];

const text = (value: unknown) => String(value ?? '').trim();
const lower = (value: unknown) => text(value).toLowerCase();
/** "the deposit, the first photo and the About page" */
export const inWords = (names: string[]) => [names.slice(0, -1).join(', '), ...names.slice(-1)].filter(Boolean).join(' and ');

/** A part, whether the shop, the page or a file has it: in one form, so that a space or "40" for 40 is no difference. */
const TIDY: { [Part in SettingsPart]: (data: any) => ShopSettings[Part] } = {
  general: ({ depositPercent }) => ({ depositPercent: Number(depositPercent) }),
  socials: ({ instagram, handle, tiktok, etsy, pinterest, facebook }) => ({
    instagram: text(instagram), handle: text(handle), tiktok: text(tiktok), etsy: text(etsy), pinterest: text(pinterest), facebook: text(facebook),
  }),
  hero: ({ imageUrl, title, badge, fallbackImage }) => ({
    imageUrl: text(imageUrl), title: text(title), badge: text(badge), fallbackImage: text(fallbackImage),
  }),
  story: ({ makerPhotoUrl, testimonials }) => ({
    makerPhotoUrl: text(makerPhotoUrl), testimonials: Array.isArray(testimonials) ? testimonials : [],
  }),
  'price-builder': (prices) => ({ ...normalizePriceBuilderConfig(prices), updatedAt: undefined }),
};
const tidy = <Part extends SettingsPart>(part: Part, data: unknown) => ({ [part]: TIDY[part](data) }) as Pick<ShopSettings, Part>;

/** Reads parts of the settings. One that couldn't be read is left out. */
export async function loadSettings(parts: SettingsPart[]): Promise<SomeSettings> {
  const read = async (part: SettingsPart) => {
    const { ok, body } = await readReply(fetch(`/api/config/${part}`, { signal: AbortSignal.timeout?.(20_000) }));
    return ok && body.data ? tidy(part, body.data) : {};
  };
  return Object.assign({}, ...(await Promise.all(parts.map(read))));
}

/** A part as it is sent. With its box empty, the hourly rate that was saved before stays. */
function toSend(part: SettingsPart, inShop: SomeSettings, form: SomeSettings) {
  const typed: any = TIDY[part](form[part]);
  return part === 'price-builder' ? { ...typed, hourlyRate: typed.hourlyRate ?? inShop[part]?.hourlyRate ?? null } : typed;
}

/** The parts whose boxes say something else than the shop. One that can't be saved the way it is typed counts too. */
export function changedParts(inShop: SomeSettings, form: SomeSettings): SettingsPart[] {
  return SETTINGS_PARTS.filter((part) => {
    if (form[part] === inShop[part]) return false; // also when it isn't loaded
    return Boolean(problemWith(part, form)) || JSON.stringify(toSend(part, inShop, form)) !== JSON.stringify(inShop[part]);
  });
}

/** What would be lost if the page was closed now, by name. */
export const unsaved = (inShop: SomeSettings, form: SomeSettings): string[] => changedParts(inShop, form).map((part) => NAMES[part]);

/** Why a photo link can't be used. '' when it can. */
export const photoLinkProblem = (link: unknown): string =>
  isValidImageUrl(text(link)) ? '' : validateDirectImageUrl(text(link), false).errorMessage || "That doesn't look like a photo link. It should start with https://.";

/** Why a part can't be saved the way it is typed. '' when it can. */
function problemWith(part: SettingsPart, form: SomeSettings): string {
  const { general, hero, story, 'price-builder': prices } = form as ShopSettings;
  if (part === 'general') {
    const percent = Number(general.depositPercent);
    return percent >= 1 && percent <= 100 ? '' : 'The deposit needs to be a number from 1 to 100.';
  }
  if (part === 'hero') return photoLinkProblem(hero.imageUrl);
  if (part === 'story') {
    const wordless = story.testimonials.findIndex((quote) => !text(quote.quote));
    if (wordless >= 0) return `Quote ${wordless + 1} has no words yet. Write what the customer said, or remove the quote.`;
    return [story.makerPhotoUrl, ...story.testimonials.map((quote) => quote.photoUrl)].filter(text).map(photoLinkProblem).find(Boolean) || '';
  }
  if (part === 'price-builder') {
    const names = prices.bagStyles.map((style) => lower(style.name));
    if (names.includes('')) return 'One of your bag styles has no name. Give it a name, or remove it.';
    // The shop keeps one style for each name: the first of two would go without a word
    const twin = prices.bagStyles.find((_, i) => names.indexOf(names[i]) !== i);
    if (twin) return `Two of your bag styles are called "${text(twin.name)}". Give one another name, or remove it.`;
    if (prices.addOns.some((addOn) => !text(addOn.name))) return 'One of your add-ons has no name. Give it a name, or remove it.';
  }
  return '';
}

export interface SavedSettings {
  /** The parts that were saved, as the shop has them now. */
  saved: SomeSettings;
  message: string;
  isProblem: boolean;
  /** The part that can't be saved the way it is typed. Then nothing was sent at all. */
  stoppedAt?: SettingsPart;
}

/** Saves what was changed in these parts. `done` is what the page says when all of it was saved. */
export async function saveSettings(parts: SettingsPart[], inShop: SomeSettings, form: SomeSettings, done: string): Promise<SavedSettings> {
  const changed = changedParts(inShop, form).filter((part) => parts.includes(part));
  if (!changed.length) return { saved: {}, message: "Nothing to save: you haven't changed anything.", isProblem: false };
  const stoppedAt = changed.find((part) => problemWith(part, form));
  if (stoppedAt) return { saved: {}, message: problemWith(stoppedAt, form), isProblem: true, stoppedAt };

  const replies = await Promise.all(changed.map((part) => sendSave('POST', `/api/config/${part}`, toSend(part, inShop, form))));
  const wasSaved = (_: SettingsPart, i: number) => replies[i].ok && Boolean(replies[i].body.data);
  const saved = Object.assign({}, ...changed.map((part, i) => (wasSaved(part, i) ? tidy(part, replies[i].body.data) : {})));
  const notSaved = changed.filter((part, i) => !wasSaved(part, i)).map((part) => NAMES[part]);
  if (!notSaved.length) return { saved, message: done, isProblem: false };
  const rest = notSaved.length < changed.length ? ' Everything else was saved.' : '';
  return { saved, message: `Couldn't save ${inWords(notSaved)}.${rest} Check your connection and try again.`, isProblem: true };
}

/** The boxes after a save: they show what the shop made of it, unless somebody typed on meanwhile. */
export function afterSave(now: SomeSettings, sent: SomeSettings, saved: SomeSettings): SomeSettings {
  const untouched = SETTINGS_PARTS.filter((part) => saved[part] && now[part] === sent[part]);
  return Object.assign({}, now, ...untouched.map((part) => ({ [part]: saved[part] })));
}

/** A bag style that is always on the price list, under its own name: the shop's usual ones and the custom order styles. */
export const isShopStyle = (name: unknown, recipes: any[]): boolean =>
  [...DEFAULT_PRICE_BUILDER_BAG_STYLES, ...recipes].some((style) => lower(style?.name) === lower(name));

/**
 * The bags an order step can be for: the usual ones, then every custom order style that isn't hidden. The custom order
 * page asks a clutch the steps of the Sam Clutch, so a clutch needs no entry of its own.
 */
export function bagsForSteps(recipes: any[]): Array<{ id: string; name: string }> {
  const bags = [
    { id: 'Chelsea Regular', name: 'Chelsea (Regular)' },
    { id: 'Chelsea Mini', name: 'Chelsea Mini' },
    { id: 'Chelsea Double', name: 'Chelsea Double' },
    { id: 'Sam Clutch', name: 'Sam Clutch' },
    { id: 'Ella B', name: 'Ella B' },
    { id: 'Custom Bag', name: 'Custom shape' },
  ];
  const listed = /^(the )?chelsea$|chelsea mini|chelsea double|clutch|^ella b$/;
  const notABag = /^top handle$|^braided handle$|strap only/;
  const others = recipes.filter((recipe) => {
    const name = lower(recipe?.name);
    return name && !recipe.isHidden && !listed.test(name) && !notABag.test(name);
  });
  return [...bags, ...others.map(({ id, name }) => ({ id, name: text(name) }))];
}

/** What "Download settings file" puts in the file. */
export const settingsFile = (inShop: SomeSettings): string => JSON.stringify({ madeOn: new Date().toISOString(), ...inShop }, null, 2);

/** The parts that a settings file holds, or null when it isn't one. An older file only has the deposit and the hourly rate. */
export function readSettingsFile(file: string, inShop: SomeSettings = {}): SomeSettings | null {
  let held: any;
  try {
    held = JSON.parse(file);
  } catch {
    return null;
  }
  if (held?.depositPercent !== undefined) held.general = { depositPercent: held.depositPercent };
  if (held?.laborRate !== undefined) held['price-builder'] = { ...inShop['price-builder'], hourlyRate: held.laborRate };
  const parts = SETTINGS_PARTS.filter((part) => held?.[part] && typeof held[part] === 'object');
  return parts.length ? Object.assign({}, ...parts.map((part) => tidy(part, held[part]))) : null;
}

/** What the About page shows when no photo of the maker is set. */
export const ABOUT_PAGE_PHOTO = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg';

export interface FirstPhotoChoice {
  id: string;
  /** What the list shows the studio. */
  name: string;
  /** What customers read on the home page. */
  title: string;
  badge: string;
  imageUrl: string;
  fromStyle?: boolean;
}

/** The photos to pick the home page's first photo from: real ones only, each once. */
export function firstPhotoChoices(recipes: any[]): FirstPhotoChoice[] {
  const choices: FirstPhotoChoice[] = [
    { id: 'sam-clutch-black', name: 'Sam Clutch in black', badge: 'Heirloom #01', title: 'Sam Clutch in black', imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789697571/IMG_2396.jpg' },
    { id: 'sam-clutch-beige', name: 'Sam Clutch in beige', badge: 'Heirloom #01', title: 'Sam Clutch in Natural Linen', imageUrl: 'https://i.imgur.com/4QbITW8h.jpg' },
    { id: 'sam-clutch-green', name: 'Sam Clutch in dark green', badge: 'Foundational Heirloom', title: 'Sam Clutch in Dark Green', imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg' },
    { id: 'chelsea-leopard', name: 'Chelsea in leopard', badge: 'Studio Showcase', title: 'Chelsea in Leopard Edition', imageUrl: ABOUT_PAGE_PHOTO },
  ];
  for (const recipe of recipes) {
    if (!recipe?.name || !isItemPublished(recipe)) continue;
    const imageUrl = [recipe.imageUrl, recipe.coverImageOverride].find((url) => url && !isAiPhoto(url) && !String(url).includes('logo.svg'));
    if (!imageUrl || choices.some((choice) => choice.imageUrl === imageUrl)) continue;
    choices.push({
      id: `recipe-${recipe.id}`, name: String(recipe.name), badge: recipe.collection || 'Catalog Feature', title: `${recipe.name} Handcrafted Silhouette`, imageUrl, fromStyle: true,
    });
  }
  return choices;
}
