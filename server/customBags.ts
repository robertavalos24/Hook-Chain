/**
 * What the shop offers for a custom bag: the styles with their sizes, the yarn colours, and what a bag costs with the
 * choices a customer made. The public list and the checkout both go by it, so they always agree.
 */
import { DEFAULT_SAM_CLUTCH_IMAGE } from "../src/lib/constants";
import { asInShop, called, firstChoice, isHandleOnly, nameWithSize, withoutThe } from "../src/lib/customStyles";
import { shortDollars } from "../src/lib/money";
import { normalizePublicImageUrl, stripBagNameArticle } from "../src/lib/publicMedia";
import { isItemPublished } from "../src/lib/publishedFilter";
import { amountOf, isExtraCostYarn, isYarnColour, yarnSurchargeFor } from "../src/lib/yarnPricing";

/** The styles customers can order, with their sizes. A style that has no price yet isn't for sale. */
export function customStyles(records: any[]) {
  return records
    .filter((record) => isItemPublished(record) && withoutThe(record.name) && !isHandleOnly(record.name))
    .map(asInShop)
    .filter((style) => style.retailPrice > 0)
    .map((style) => {
      const name = withoutThe(style.name);
      const lowName = name.toLowerCase();
      const sizePhotos = style.variationPhotos && typeof style.variationPhotos === "object" ? Object.values(style.variationPhotos) : [];
      const photo = normalizePublicImageUrl(
        style.imageUrl || style.photoUrl || style.coverImageOverride || sizePhotos.find((url) => typeof url === "string" && url.trim()) || style.photo || style.image
      );
      // The size customers start with is the first in the list, and the only one marked
      const published = style.yarnVariants.filter(isItemPublished);
      const first = firstChoice(published);
      const sizes = [...published]
        .sort((a, b) => Number(b === first) - Number(a === first))
        .map((size) => ({ ...size, name: withoutThe(size.name), isDefault: size === first }));

      return {
        id: String(style.id || ""),
        name,
        modelName: name,
        modelType: String(style.modelType || "Artisan Studio Silhouette"),
        collection: String(style.collection || (lowName.includes("clutch") ? "Foundational Heirloom" : lowName.includes("chelsea") ? "Patron Favorite" : "Master Silhouette")),
        retailPrice: style.retailPrice,
        startingPrice: style.retailPrice,
        dimensions: String(style.dimensions || ""),
        specs: String(style.dimensions || "Handcrafted • Tension-calibrated cord weave"),
        description: stripBagNameArticle(String(style.description || "Sculpted by hand from premium T-shirt yarn in our Dallas atelier.")),
        photo,
        image: photo,
        imageUrl: photo,
        fallbackImage: DEFAULT_SAM_CLUTCH_IMAGE,
        galleryPhotos: Array.isArray(style.galleryPhotos) ? style.galleryPhotos : [],
        variants: sizes,
        yarnVariants: sizes,
        variationPhotos: style.variationPhotos || {}
      };
    });
}

const COLOURS: Record<string, { hex: string; isAnimalPrint?: boolean }> = {
  "red": { hex: "#B91C1C" },
  "navy blue": { hex: "#1E293B" },
  "golden yellow": { hex: "#D97706" },
  "leopard": { hex: "#C29B38", isAnimalPrint: true },
  "chelsea - leopard": { hex: "#C29B38", isAnimalPrint: true },
  "burgundy": { hex: "#7F1D1D" },
  "coffee": { hex: "#4A2E18" },
  "black": { hex: "#1C1917" },
  "white": { hex: "#FAF9F6" },
  "blue": { hex: "#2563EB" },
  "denim blue": { hex: "#4B6B94" },
  "greenish-blue": { hex: "#2A6B70" },
  "sky blue": { hex: "#7BA7BC" },
  "dark green": { hex: "#1D3D2B" },
  "pore green": { hex: "#4D7C50" },
  "rose red": { hex: "#C02663" },
  "red (p)": { hex: "#DC2626" },
  "light pink": { hex: "#F3AEC6" },
  "purple": { hex: "#582C6D" },
  "yellow": { hex: "#FACC15" },
  "beige": { hex: "#D8C7B5" },
  "brown": { hex: "#5C4033" },
  "gray": { hex: "#6B7280" },
  "alabaster sand": { hex: "#EAE6DF" },
  "peacock teal": { hex: "#1B4B4B" },
  "burnished amber": { hex: "#9B6A38" },
  "studio charcoal": { hex: "#2A2826" },
  "soft sage": { hex: "#D2DDD4" },
  "bordeaux plum": { hex: "#582C35" },
  "sequin red": { hex: "#B91C1C" }
};

/** The yarn colours customers can choose, and what each adds. What the studio paid and has left of them stays private. */
export function yarnColours(items: any[]) {
  const colours = items
    .filter(isYarnColour)
    .map((item) => {
      const typed = String(item.name || "").trim();
      const lowName = typed.toLowerCase();
      const name = lowName === "golden yellow" ? "Golden Yellow" : typed;
      const known = COLOURS[lowName] || COLOURS[lowName.replace(/\s*\(p\)/i, "")];
      return {
        id: String(item.id || ""),
        name,
        hex: item.hex && item.hex !== "#008080" ? String(item.hex) : known?.hex || "#D8C7B5",
        isPremium: isExtraCostYarn({ ...item, name }),
        surcharge: yarnSurchargeFor({ ...item, name }),
        isAnimalPrint: Boolean(item.isAnimalPrint || known?.isAnimalPrint || lowName.includes("leopard")),
        imageUrl: String(item.imageUrl || ""),
        // Yarn amounts aren't tracked; every listed colour can be ordered
        inStock: true
      };
    });
  if (colours.length) return colours;

  // A shop that has no yarn yet starts with the usual colours
  return Object.entries(COLOURS).map(([colour, { hex, isAnimalPrint = false }], index) => ({
    id: `palette-color-${index}-${colour.replace(/[^a-z0-9]/gi, "-")}`,
    name: colour.split(" ").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" "),
    hex,
    isPremium: isAnimalPrint,
    surcharge: isAnimalPrint ? 10 : 0,
    isAnimalPrint,
    imageUrl: "",
    inStock: true
  }));
}

interface Offer {
  styles: ReturnType<typeof customStyles>;
  colours: ReturnType<typeof yarnColours>;
  steps: any[];
}

/** What a customer chose, as the shop lists it. */
interface Chosen {
  style: Offer["styles"][number];
  size?: Offer["styles"][number]["yarnVariants"][number];
  colour?: Offer["colours"][number];
  options: Array<{ stepId: string; optionId: string; title: string; name: string; price: number }>;
}

/**
 * What a bag costs with the choices a customer made, or else which of them is gone. Prices the page sent don't count.
 * A page that was opened before it sent the ids is understood by the names.
 */
export function priceCustomBag(
  order: any,
  { styles, colours, steps }: Offer
): { gone: string } | { basePrice: number; yarnSurcharge: number; addonsSurcharge: number; chosen: Chosen } {
  const withId = <T extends { id?: unknown }>(id: unknown, all: T[]) => all.find((one) => String(one.id) === String(id));

  const style = order?.styleId ? withId(order.styleId, styles) : called(order?.baseModel || order?.model, styles);
  if (!style) return { gone: "That style" };
  const size = order.variation ? called(order.variation, style.yarnVariants) : undefined;
  if (order.variation && !size) return { gone: "That size" };

  const colourId = order.yarnId || order.selectedYarn?.id;
  const colourName = order.selectedColor || order.color;
  const colour = colourId ? withId(colourId, colours) : called(colourName, colours);
  if (!colour && (colourId || colourName)) return { gone: "That colour" };

  const options: Chosen["options"] = [];
  for (const chosen of [order.selectedBreakdown, order.customizations].find(Array.isArray) ?? []) {
    const offered = steps
      .filter((step) => (chosen?.stepId ? step.id === chosen.stepId : step.title === chosen?.title))
      .flatMap((step) => (step.options ?? []).map((each: any) => ({ stepId: step.id, optionId: each.id || each.name, title: step.title, name: each.name, price: amountOf(each.surcharge) })));
    const option = offered.find((each) => (chosen?.optionId ? each.optionId === chosen.optionId : each.name === chosen?.name));
    if (!option) return { gone: `“${chosen?.name}”` };
    options.push(option);
  }

  return {
    basePrice: (size ?? style).retailPrice,
    yarnSurcharge: colour?.surcharge ?? 0,
    addonsSurcharge: options.reduce((sum, option) => sum + option.price, 0),
    chosen: { style, size, colour, options }
  };
}

/** What the customer wrote. A page that was opened before it sent that by itself has it in the notes, between its own lines. */
const customersWords = ({ customerNotes, notes }: any): string =>
  String(customerNotes ?? /^Patron Notes: ([\s\S]*?) \| (?:Authorized Via|Colorway): /.exec(String(notes ?? ""))?.[1] ?? "").trim().slice(0, 1000);

/** What a custom order says of its bag: what was chosen, as the shop lists it, and what the customer wrote. */
export function customOrder(form: any, { style, size, colour, options }: Chosen) {
  const name = nameWithSize(style.name, size?.name);
  const extra = (price: number) => (price > 0 ? ` (+${shortDollars(price)})` : "");
  const words = customersWords(form);
  return {
    bagName: name,
    model: name,
    baseModel: style.name,
    variation: size?.name ?? null,
    styleId: style.id,
    yarnId: colour?.id ?? null,
    yarnColorName: colour?.name ?? "",
    selectedBreakdown: options,
    notes: [
      colour && `Colour: ${colour.name}${extra(colour.surcharge)}.`,
      ...options.map((option) => `${option.title}: ${option.name}${extra(option.price)}.`),
      words && `From the customer: “${words}”`
    ]
      .filter(Boolean)
      .join("\n")
  };
}
