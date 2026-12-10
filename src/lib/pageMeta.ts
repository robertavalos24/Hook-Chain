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
  /** Page heading in the HTML sent before the app loads (what search engines and link previews read). */
  heading?: string;
  /** Short intro paragraphs for that HTML, taken from the page itself. */
  intro?: string[];
}

export const HOME_TITLE = "Hook & Chain | One-of-a-Kind Crochet Bags • Dallas 75219";
export const HOME_DESCRIPTION =
  "Hook & Chain is a Dallas studio (75219) selling one-of-a-kind, ready-to-ship crochet bags. Free shipping or Dallas studio pickup. Custom commissions are available separately.";

const ABOUT_META: PageMeta = {
  title: "Our Story | Hook & Chain • Dallas 75219",
  description:
    "Hook & Chain is an LGBTQ+ and Latinx-owned studio in Dallas, TX 75219 making one-of-a-kind, ready-to-ship crochet bags. Custom commissions are available separately.",
  canonical: `${SITE_ORIGIN}/about`,
  heading: "Our Story",
  intro: [
    "Hook & Chain started the way a lot of good things do, with a little boredom and a ball of yarn. I picked up crochet to fill the quiet hours, and before long I was making bags.",
    "One day a friend spotted the purse I was working on and fell in love with it. She bought it on the spot, before I'd even thought about selling anything. That first sale turned a hobby into Hook & Chain.",
    "Every Hook & Chain silhouette is named after the person who bought the very first one. Sam Clutch and Chelsea are named for real people who believed in this studio early on.",
    "Hook & Chain is an LGBTQ+ and Latinx-owned studio in Dallas, TX 75219."
  ]
};

export const PAGE_META = {
  home: { title: HOME_TITLE, description: HOME_DESCRIPTION, canonical: `${SITE_ORIGIN}/` },
  boutique: {
    title: "Ready-to-Ship Crochet Bags | Hook & Chain • Dallas 75219",
    description:
      "Shop one-of-a-kind, ready-to-ship crochet bags from Hook & Chain in Dallas, TX 75219. Free shipping or Dallas studio pickup. Custom commissions are available separately.",
    canonical: `${SITE_ORIGIN}/boutique`,
    heading: "Ready-to-ship crochet bags",
    intro: [
      "One-of-a-kind crochet bags, handmade in Dallas and ready to ship. Each piece is a 1-of-1: once it sells, it's gone.",
      "Free shipping or Dallas studio pickup (75219)."
    ]
  },
  commission: {
    title: "Custom Crochet Bag Commissions | Hook & Chain • Dallas 75219",
    description:
      "Custom commissions from Hook & Chain in Dallas, TX 75219, made to order in about 5 to 7 business days. Ready-made bags are one-of-a-kind and ready to ship. Free shipping or Dallas studio pickup.",
    canonical: `${SITE_ORIGIN}/commission`,
    heading: "The Bespoke Commission",
    intro: [
      "Every custom piece is made by hand from premium T-shirt yarn in our Dallas studio, in about 5 to 7 business days.",
      "Choose your style, yarn color, handle and hardware, then pick free shipping or Dallas studio pickup (75219)."
    ]
  },
  policies: {
    title: "Policies, Shipping & Fiber Care | Hook & Chain • Dallas 75219",
    description:
      "Hook & Chain studio policies for Dallas, TX 75219: 5–7 business day made-to-order turnaround, commission terms, fiber care, shipping, refunds and privacy.",
    canonical: `${SITE_ORIGIN}/policies`,
    heading: "Studio Policies",
    intro: [
      "Our commissions and 1-of-1 pieces are made by hand in Dallas. Here are our refund and deposit terms, shipping, fiber care and privacy.",
      "All sales are final. If a piece has a structural craftsmanship defect, contact the studio within 48 hours of delivery with photos.",
      "Custom commissions are made to order in about 5 to 7 business days. Free shipping or Dallas studio pickup."
    ]
  },
  about: ABOUT_META,
  contact: {
    title: "Contact the Studio | Hook & Chain • Dallas 75219",
    description:
      "Contact Hook & Chain in Dallas, TX 75219 about one-of-a-kind ready-to-ship bags, custom commissions, or Dallas studio pickup.",
    canonical: `${SITE_ORIGIN}/contact`,
    heading: "Connect With the Studio",
    intro: [
      "Have questions about a custom commission, shade matching, or studio pickup? We would love to hear from you.",
      "Email: hookanchain@gmail.com · Instagram: @hook_an_chain · Dallas, TX 75219."
    ]
  },
  archive: {
    title: "Studio Archive | Hook & Chain • Dallas 75219",
    description: "Past one-of-a-kind crochet bags from Hook & Chain in Dallas, TX 75219.",
    canonical: `${SITE_ORIGIN}/archive`,
    heading: "Studio Archive",
    intro: [
      "A record of past one-of-a-kind crochet bags handmade in our Dallas studio.",
      "Looking for something similar? Shop ready-to-ship bags or start a custom commission."
    ]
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
