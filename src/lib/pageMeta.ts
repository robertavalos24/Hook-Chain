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

export const HOME_TITLE = "Hook & Chain | Handmade Crochet Bags • Dallas 75219";
export const HOME_DESCRIPTION =
  "Hook & Chain is a Dallas studio (75219) selling handmade, ready-to-ship crochet bags. Free shipping or Dallas studio pickup. Custom commissions are available separately.";

const ABOUT_META: PageMeta = {
  title: "Our Story | Hook & Chain • Dallas 75219",
  description:
    "Hook & Chain is an LGBTQ+ and Latinx-owned studio in Dallas, TX 75219 making handmade, ready-to-ship crochet bags. Custom commissions are available separately.",
  canonical: `${SITE_ORIGIN}/about`,
  heading: "Our story",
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
      "Shop handmade, ready-to-ship crochet bags from Hook & Chain in Dallas, TX 75219. Free shipping or Dallas studio pickup. Custom commissions are available separately.",
    canonical: `${SITE_ORIGIN}/boutique`,
    heading: "Ready-to-ship crochet bags",
    intro: [
      "Crochet bags made by hand in Dallas and ready to ship. Sold out? We can make it again.",
      "Free shipping or Dallas studio pickup (75219)."
    ]
  },
  commission: {
    title: "Custom Crochet Bag Commissions | Hook & Chain • Dallas 75219",
    description:
      "Custom commissions from Hook & Chain in Dallas, TX 75219, made to order in about 5 to 7 business days. Ready-made bags are handmade and ready to ship. Free shipping or Dallas studio pickup.",
    canonical: `${SITE_ORIGIN}/commission`,
    heading: "Custom order",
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
      "Every custom and ready-made bag is made by hand in Dallas. Here are our refund and deposit terms, shipping, fiber care and privacy.",
      "All sales are final. If a piece has a structural craftsmanship defect, contact the studio within 48 hours of delivery with photos.",
      "Custom commissions are made to order in about 5 to 7 business days. Free shipping or Dallas studio pickup."
    ]
  },
  terms: {
    title: "Terms of Service | Hook & Chain • Dallas 75219",
    description:
      "The terms for shopping with Hook & Chain in Dallas, TX 75219: orders, deposits, leather preorders, shipping and pickup, refunds, repairs and discount codes.",
    canonical: `${SITE_ORIGIN}/terms`,
    heading: "Terms of service",
    intro: [
      "These terms cover shopping with Hook & Chain at hookandchain.co. By placing an order or using the site, you agree to them.",
      "Our studio policies are part of these terms."
    ]
  },
  about: ABOUT_META,
  contact: {
    title: "Contact the Studio | Hook & Chain • Dallas 75219",
    description:
      "Contact Hook & Chain in Dallas, TX 75219 about ready-to-ship bags, custom commissions, or Dallas studio pickup.",
    canonical: `${SITE_ORIGIN}/contact`,
    heading: "Contact the studio",
    intro: [
      "Have questions about a custom commission, shade matching, or studio pickup? We would love to hear from you.",
      "Send us a message from this page, or find us on Instagram at @hook_an_chain. Dallas, TX 75219."
    ]
  },
  archive: {
    title: "Studio Archive | Hook & Chain • Dallas 75219",
    description: "Past crochet bags from Hook & Chain in Dallas, TX 75219.",
    canonical: `${SITE_ORIGIN}/archive`,
    heading: "The archive",
    intro: [
      "Past bags handmade in our Dallas studio. Any of them can be made again.",
      "Looking for something similar? Shop ready-to-ship bags or start a custom commission."
    ]
  },
  leather: {
    title: "Hook & Chain Leather | Handmade Leather Bags • Dallas 75219",
    description: "Hook & Chain Leather: leather bags cut, stitched and finished by hand in Dallas, Texas. See the bags for sale, with free shipping or Dallas pickup.",
    canonical: `${SITE_ORIGIN}/leather`,
    heading: "Hook & Chain Leather",
    intro: [
      "Leather bags, cut, stitched and finished by hand in our Dallas studio. See the bags for sale, with free shipping or pickup in Dallas.",
      "Choose a ready-made bag, ask about one made to order, or sign up to hear when new pieces are ready."
    ]
  },
  markets: {
    title: "Find Us at Markets | Hook & Chain • Dallas 75219",
    description: "Upcoming markets and pop-ups where you can see Hook & Chain crochet bags in person in Dallas, Texas.",
    canonical: `${SITE_ORIGIN}/find-us`,
    heading: "Find us at markets",
    intro: [
      "See the bags in person, try them on, and pay by card or phone tap.",
      "Upcoming markets and pop-ups in and around Dallas, Texas."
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
  "/terms": PAGE_META.terms,
  "/about": PAGE_META.about,
  "/our-story": PAGE_META.about,
  "/story": PAGE_META.about,
  "/contact": PAGE_META.contact,
  "/archive": PAGE_META.archive,
  "/find-us": PAGE_META.markets,
  "/leather": PAGE_META.leather
};
