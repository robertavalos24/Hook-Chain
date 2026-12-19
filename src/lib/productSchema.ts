import type { ReadyMadeBag } from './firebase';
import { normalizePublicImageUrl, stripBagNameArticle } from './publicMedia';
import { bagDetails } from './bagDetails';
import { getBagPrice, getBagSlug, getBagStock, isBagAvailable, type ProductReviewItem } from './shopBag';

/** Schema.org structured data for the shop, so search results can show price, stock and stars. */

const SITE = 'https://hookandchain.co';
const FALLBACK_IMAGE = `${SITE}/icon-512.png`;

const absoluteImage = (raw: string) => {
  const safe = normalizePublicImageUrl(raw) || FALLBACK_IMAGE;
  return safe.startsWith('http') ? safe : `${SITE}${safe.startsWith('/') ? '' : '/'}${safe}`;
};

const clampRating = (value: unknown) => Math.min(5, Math.max(1, Number(value) || 5));

// Free US shipping: 1–5 days to make ready, then 2–5 days in transit.
export const SHIPPING_DETAILS = {
  '@type': 'OfferShippingDetails',
  shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'USD' },
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
  deliveryTime: {
    '@type': 'ShippingDeliveryTime',
    handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 5, unitCode: 'DAY' },
    transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 5, unitCode: 'DAY' }
  }
};

// Matches the policy page: every bag is one of a kind and all sales are final.
export const RETURN_POLICY = {
  '@type': 'MerchantReturnPolicy',
  applicableCountry: 'US',
  returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted'
};

function offerFor(bag: ReadyMadeBag, inStock: boolean) {
  const slug = getBagSlug(bag);
  return {
    '@type': 'Offer',
    price: getBagPrice(bag).toFixed(2),
    priceCurrency: 'USD',
    availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    itemCondition: 'https://schema.org/NewCondition',
    url: `${SITE}/boutique/${slug}`,
    shippingDetails: SHIPPING_DETAILS,
    hasMerchantReturnPolicy: RETURN_POLICY,
    seller: { '@type': 'Organization', name: 'Hook & Chain', url: SITE }
  };
}

function describe(bag: ReadyMadeBag, name: string) {
  const prose = String(bagDetails(bag).prose || '').replace(/\s+/g, ' ').trim();
  return stripBagNameArticle(
    prose.length > 20 ? prose : `${name}. A one-of-a-kind crochet bag, made by hand from T-shirt yarn in Dallas, Texas.`
  );
}

export function buildProductSchema(bag: ReadyMadeBag, reviews: ProductReviewItem[]): string {
  const slug = getBagSlug(bag);
  const name = stripBagNameArticle(bag.name || 'Handcrafted Crochet Bag');
  const rawImg =
    (bag as any).photoUrl ||
    bag.imageUrl ||
    (Array.isArray(bag.photos) && bag.photos.length > 0 ? bag.photos[0] : '') ||
    FALLBACK_IMAGE;

  const product: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${SITE}/boutique/${slug}#product`,
    name,
    description: describe(bag, name),
    image: [absoluteImage(rawImg)],
    sku: `HC-${bag.id || slug}`,
    category: 'Handbags & Clutches',
    material: 'T-shirt yarn',
    brand: { '@type': 'Brand', name: 'Hook & Chain' },
    offers: offerFor(bag, isBagAvailable(bag))
  };

  if (reviews.length > 0) {
    const avg = reviews.reduce((acc, r) => acc + clampRating(r.rating), 0) / reviews.length;
    product.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: avg.toFixed(1),
      reviewCount: String(reviews.length),
      bestRating: '5',
      worstRating: '1'
    };
    product.review = reviews.map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: String(r.customerFirstName || 'Customer') },
      datePublished: String(r.createdAt || new Date().toISOString()).split('T')[0],
      reviewBody: String(r.text || ''),
      reviewRating: {
        '@type': 'Rating',
        ratingValue: String(clampRating(r.rating)),
        bestRating: '5',
        worstRating: '1'
      }
    }));
  }

  return JSON.stringify(product);
}

export function buildShopListSchema(bags: ReadyMadeBag[]): string {
  const inStock = bags.filter((b) => getBagStock(b) > 0);
  const list = inStock.length > 0 ? inStock : bags;
  const items = list.map((bag, index) => {
    const slug = getBagSlug(bag);
    const name = stripBagNameArticle(bag.name || 'Handcrafted Crochet Bag');
    return {
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Product',
        '@id': `${SITE}/boutique/${slug}`,
        name,
        description: describe(bag, name),
        image: bag.imageUrl ? absoluteImage(bag.imageUrl) : FALLBACK_IMAGE,
        sku: `HC-${bag.id || index + 1}`,
        category: 'Handbags & Clutches',
        material: 'T-shirt yarn',
        brand: { '@type': 'Brand', name: 'Hook & Chain' },
        offers: offerFor(bag, getBagStock(bag) > 0)
      }
    };
  });

  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Ready-made crochet bags | Hook & Chain',
    description: 'One-of-a-kind crochet bags, clutches and totes, handmade in Dallas. Free US shipping or Dallas studio pickup.',
    url: `${SITE}/boutique`,
    numberOfItems: items.length,
    itemListElement: items
  });
}
