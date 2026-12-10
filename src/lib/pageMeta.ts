/**
 * One list of page titles and search descriptions, read by both the server
 * (the HTML Google receives) and the React pages (the tab title after load),
 * so the two always match.
 */
export const SITE_ORIGIN = "https://hookandchain.co";

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
}

export const HOME_TITLE = "Hook & Chain | One-of-a-Kind Crochet Bags • Dallas 75219";
export const HOME_DESCRIPTION =
  "Hook & Chain is a Dallas studio (75219) selling one-of-a-kind, ready-to-ship crochet bags. Free shipping or Dallas studio pickup. Custom commissions are available separately.";

const ABOUT_META: PageMeta = {
  title: "Our Story | Hook & Chain • Dallas 75219",
  description:
    "Hook & Chain is an LGBTQ+ and Latinx-owned studio in Dallas, TX 75219 making one-of-a-kind, ready-to-ship crochet bags. Custom commissions are available separately.",
  canonical: `${SITE_ORIGIN}/about`
};

export const PAGE_META = {
  home: { title: HOME_TITLE, description: HOME_DESCRIPTION, canonical: `${SITE_ORIGIN}/` },
  boutique: {
    title: "Ready-to-Ship Crochet Bags | Hook & Chain • Dallas 75219",
    description:
      "Shop one-of-a-kind, ready-to-ship crochet bags from Hook & Chain in Dallas, TX 75219. Free shipping or Dallas studio pickup. Custom commissions are available separately.",
    canonical: `${SITE_ORIGIN}/boutique`
  },
  commission: {
    title: "Custom Crochet Bag Commissions | Hook & Chain • Dallas 75219",
    description:
      "Custom commissions from Hook & Chain in Dallas, TX 75219, made to order in about 5 to 7 business days. Ready-made bags are one-of-a-kind and ready to ship. Free shipping or Dallas studio pickup.",
    canonical: `${SITE_ORIGIN}/commission`
  },
  policies: {
    title: "Policies, Shipping & Fiber Care | Hook & Chain • Dallas 75219",
    description:
      "Hook & Chain studio policies for Dallas, TX 75219: 5–7 business day made-to-order turnaround, commission terms, fiber care, shipping, refunds and privacy.",
    canonical: `${SITE_ORIGIN}/policies`
  },
  about: ABOUT_META,
  contact: {
    title: "Contact the Studio | Hook & Chain • Dallas 75219",
    description:
      "Contact Hook & Chain in Dallas, TX 75219 about one-of-a-kind ready-to-ship bags, custom commissions, or Dallas studio pickup.",
    canonical: `${SITE_ORIGIN}/contact`
  },
  archive: {
    title: "Studio Archive | Hook & Chain • Dallas 75219",
    description: "Past one-of-a-kind crochet bags from Hook & Chain in Dallas, TX 75219.",
    canonical: `${SITE_ORIGIN}/archive`
  },
  notFound: {
    title: "Page Not Found | Hook & Chain • Dallas 75219",
    description: "This page could not be found. Browse ready-to-ship crochet bags or start a custom commission with Hook & Chain in Dallas.",
    canonical: ""
  }
} satisfies Record<string, PageMeta>;

/** Server lookup by URL path. Aliases share their main page's canonical URL. */
export const PAGE_META_BY_PATH: Record<string, PageMeta> = {
  "/": PAGE_META.home,
  "/home": PAGE_META.home,
  "/boutique": PAGE_META.boutique,
  "/commission": PAGE_META.commission,
  "/policies": PAGE_META.policies,
  "/about": PAGE_META.about,
  "/our-story": PAGE_META.about,
  "/story": PAGE_META.about,
  "/contact": PAGE_META.contact,
  "/archive": PAGE_META.archive
};
