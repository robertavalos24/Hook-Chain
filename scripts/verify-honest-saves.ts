/**
 * "Saved" is only said when the shop's records took it, and a list is only shown when they could be read.
 * The server keeps a copy of its own as well, but that copy is gone the next time the server starts: what only
 * got that far is not saved, and what is only in there is not in the shop.
 * Makes every save the studio and its customers can make: while the records take nothing, while they work,
 * while they stop part-way, and while something can't be read.
 * Goes through the built server with a database, a mailbox and a Square of its own. Run after `npm run build`:
 * npm run test:honest-saves
 */
import assert from "assert";
import { startStudioServer } from "./studioServer";

const { ask, askAsCustomer, tell, saved, paths, ownCopy, log, stop } = await startStudioServer(Number(process.env.HONEST_SAVES_PORT || 3987), {
  SQUARE_ACCESS_TOKEN: "made-up",
  SQUARE_LOCATION_ID: "made-up",
  SMTP_USER: "studio@example.com",
  SMTP_PASS: "made-up",
  OWNER_NOTIFY_EMAIL: "studio@example.com"
});

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg";
const THEN = "2026-12-01T10:00:00.000Z";
const BAG = { category: "Ready-Made", retailType: "ready-made", retailPrice: 140, imageUrl: PHOTO, status: "Available", stock: 2, Current_Stock: 2 };
const NAVY = { id: "navy", name: "Chelsea in Navy", ...BAG };
const PAID = { bagName: "Chelsea in Navy", status: "Paid & Complete", total: 140, createdAt: THEN, payments: [{ id: "p0", type: "full", method: "cash", amount: 140, date: THEN, note: "" }] };
const GIVEN_AWAY = { id: "e2", category: "donation", selectedBagId: "navy", quantity: 1, takenFromStock: 1, amount: 140, date: "2026-12-02" };
const WAITING = "a".repeat(24);
const NEVER = "2099-01-01T00:00:00.000Z";
const SOMEONE_PAYS = { active: true, sessionId: "someone", expiresAt: NEVER };
const REVIEW = { customerFirstName: "Fay", rating: 5, bagId: "sand", bagName: "Chelsea in Sand" };

const SHOP: Record<string, unknown> = {
  "materials/navy": NAVY,
  "bags/navy": { id: "navy", name: "Chelsea in Navy", stock: 2 }, // the same bag in the older places
  "ready_made_items/navy": NAVY,
  "readyMadeItems/navy": NAVY,
  "materials/doc7": { id: "older-bag", name: "Sam Clutch in Rust", ...BAG }, // kept under another name than its own
  "materials/sand": { ...BAG, id: "sand", name: "Chelsea in Sand", stock: 1, Current_Stock: 1 },
  "readyMadeItems/sand": { ...BAG, id: "sand", name: "Chelsea in Sand", stock: 9, Current_Stock: 9 }, // an old count that nobody keeps up to date
  "ready_made_items/olive": { ...BAG, id: "olive", name: "Ella B in Olive" }, // only left in an older place
  "readyMadeItems/moss": { ...BAG, id: "moss", name: "Ella B in Moss" }, // and one in the other
  "materials/yarn": { id: "yarn", name: "Navy yarn", category: "Yarn", stock: 5, Current_Stock: 5, unitCost: 4 },
  "recipes/r1": { id: "r1", name: "Chelsea", status: "Published", retailPrice: 140, variationPhotos: { Navy: PHOTO, Rust: PHOTO } },
  "recipes/R1": { id: "R1", name: "Chelsea copy", status: "Published" },
  "recipes/doc5": { id: "r5", name: "Ella B", status: "Published", retailPrice: 90 }, // kept under another name than its own
  "orders/o1": {
    id: "o1", orderId: "o1", customerName: "Ana", bagName: "Chelsea in Navy", status: "Placed", total: 140, customPrice: 140, createdAt: THEN,
    payments: [{ id: "p1", type: "deposit", method: "cash", amount: 50, date: THEN, note: "" }],
    activityLog: [{ id: "log1", action: "order_created", actor: "Studio Admin", timestamp: THEN, summary: "Order placed" }]
  },
  "orders/o8": { id: "o8", orderId: "o8", customerName: "Dee", ...PAID },
  "orders/o7": { id: "o7", orderId: "o7", customerName: "Fay", ...PAID },
  "orders/doc9": { id: "doc9", orderId: "o9", customerName: "Cleo", ...PAID }, // kept under another name than its number
  "orders/d1": { id: "d1", orderType: "DONATION", status: "Donated", bookkeepingId: "e2", items: [{ id: "navy", quantity: 1 }], payments: [] },
  "bookkeeping/e1": { id: "e1", category: "expense", eventName: "Yarn shop", amount: 20, date: "2026-12-01" },
  "bookkeeping/e2": GIVEN_AWAY,
  "donations/e2": GIVEN_AWAY,
  "materials/red": { ...BAG, id: "red", name: "Sam Clutch in Red", stock: 0, Current_Stock: 0 },
  "donations/e8": { id: "e8", category: "donation", itemName: "Sam Clutch in Red", amount: 80, date: "2026-11-20" },
  "materials/sage": { ...BAG, id: "sage", name: "Ella B in Sage", stock: 0, Current_Stock: 0 },
  "bookkeeping/e9": { id: "e9", category: "donation", selectedBagId: "sage", amount: 90, date: "2026-11-21" },
  "materials/plum": { ...BAG, id: "plum", name: "Ella B in Plum", stock: 0, Current_Stock: 0 },
  "bookkeeping/e11": { id: "e11", category: "donation", itemName: "Ella B in Plum", amount: 90, date: "2026-11-22" },
  "materials/teal": { ...BAG, id: "teal", name: "Ella B in Teal", stock: 0, Current_Stock: 0 },
  "orders/d2": { id: "d2", orderType: "DONATION", status: "Donated", items: [{ id: "teal", quantity: 1 }], payments: [] }, // given away, and only its order says so
  "bookkeeping/e13": { id: "e13", category: "donation", type: "donation", selectedBagId: "ash", itemName: "Ella B in Ash", eventName: "Dallas Hope Center", amount: 80, quantity: 1, date: "2026-11-19", orderId: "d3" }, // its bag was deleted since
  "orders/d3": { id: "d3", orderType: "DONATION", status: "Donated", bookkeepingId: "e13", items: [{ id: "ash", name: "Ella B in Ash", quantity: 1 }], retailValue: 80, date: "2026-11-19", payments: [] },
  "bookkeeping/e10": { id: "e10", category: "sale", selectedBagId: "sand", itemName: "Chelsea in Sand", amount: 140, date: "2026-12-04" },
  "expenses/x1": { id: "x1", category: "expense", eventName: "Boxes", amount: 9, date: "2026-12-03" },
  "markets/m1": { id: "m1", name: "Oak Cliff market", startDate: "2099-03-01" },
  "reviews/v1": { id: "v1", customerFirstName: "Dee", text: "Lovely", rating: 5, bagId: "navy", bagName: "Chelsea in Navy", approved: false, createdAt: THEN },
  "review_orders/o8": { reviewId: "v1", orderId: "o8" },
  "reviews/v0": { id: "v0", ...REVIEW, text: "Roomy", orderId: "o7", approved: true, createdAt: "2026-11-01T10:00:00.000Z" }, // an older one: only the review names its order
  "reviews/v2": { id: "v2", ...REVIEW, text: "Sturdy", approved: true, createdAt: "2026-12-05T10:00:00.000Z" },
  "quotes/q1": {
    id: "q1", customerName: "Ana", status: "draft", styleName: "Chelsea", yarnColorName: "Navy", createdAt: THEN,
    messages: [{ id: "msg1", date: THEN, type: "quote", recipient: "Ana", subject: "Your quote", status: "sent" }]
  },
  "quotes/q0": { id: "q0", customerName: "Fay", status: "accepted", convertedOrderId: "gone", styleName: "Ella B", yarnColorName: "Sand", breakdown: { basePrice: 90, addOns: [], finalTotal: 90, depositDue: 40 }, createdAt: "2026-11-01T10:00:00.000Z" }, // its order was deleted
  "commissionSteps/s1": { id: "s1", title: "Strap", order: 0, options: [], selectionType: "single", isRequired: true },
  "commissionSteps/s2": { id: "s2", title: "Lining", order: 1, options: [], selectionType: "single", isRequired: false },
  "commissionVariations/w1": { name: "Gold chain", surcharge: 5, isActive: true },
  "leatherPieces/lp-belgrave": {
    id: "lp-belgrave", name: "Belgrave 25", colour: "Orange", status: "sold-out", price: 300, cost: 90, hours: 12, photos: [PHOTO], visible: true,
    preorder: false, preorderReady: "", soldOrderId: "leather_1", soldAt: THEN, createdAt: THEN
  },
  "leatherPieces/lp-soon": { id: "lp-soon", name: "Belgrave 31", colour: "Black", status: "available", price: 350, photos: [PHOTO], visible: true, preorder: true, preorderReady: "2099-02-01", createdAt: THEN },
  "leatherPieces/lp-hidden": { id: "lp-hidden", name: "Belgrave 20", colour: "Tan", status: "available", price: 280, photos: [PHOTO], visible: false, createdAt: THEN },
  "leatherPieces/lp-held": { id: "lp-held", name: "Belgrave 25", colour: "Olive", status: "on-hold", holdId: "hold_1", price: 300, photos: [PHOTO], visible: true, createdAt: THEN },
  "leatherHolds/hold_1": {
    id: "hold_1", bagId: "lp-held", bagName: "Belgrave 25 - Olive", customerName: "Gia", customerEmail: "gia@example.com", total: 300, deposit: 150, balance: 150,
    url: "https://square.example/u/1", linkId: "link1", squareOrderId: "sqorder1", status: "paid", paymentId: "sqpay1", paidAt: THEN, createdAt: THEN
  },
  "orders/hold_1": {
    id: "hold_1", orderId: "hold_1", heldBag: true, material: "leather", customerName: "Gia", bagName: "Belgrave 25 - Olive", status: "Deposit Paid", total: 300, createdAt: "2026-11-30T10:00:00.000Z",
    items: [{ item: { id: "lp-held", name: "Belgrave 25 - Olive", material: "leather", price: 300 }, quantity: 1 }],
    payments: [{ id: "p2", type: "deposit", method: "square", amount: 150, date: THEN, note: "" }]
  },
  "leatherPreorders/places": { limit: 2, held: { someone: { until: NEVER } } },
  [`leatherWaitlist/${WAITING}`]: { id: WAITING, name: "Eli", email: "eli@example.com", bagId: "lp-soon", bagName: "Belgrave 31 in Black", status: "waiting", joinedAt: THEN },
  "waitlists/t1": { variationName: "Gold chain", customerEmail: "dee@example.com", timestamp: THEN },
  "leatherSignups/n1": { id: "n1", email: "dee@example.com", name: "Dee", interests: ["custom"], createdAt: THEN },
  "crochetSignups/n2": { id: "n2", email: "dee@example.com", name: "Dee", createdAt: THEN },
  "discountCodes/HELLO": { code: "HELLO", type: "percent", value: 10, appliesTo: "all", minSubtotal: 0, maxUses: 0, uses: 3, expiresOn: "", active: true, note: "", customerEmail: "", emailedAt: THEN, createdAt: THEN },
  "discountCodes/OLD": { code: "OLD", type: "percent", value: 10, appliesTo: "all", minSubtotal: 0, maxUses: 0, uses: 0, expiresOn: "", active: false, note: "", customerEmail: "", createdAt: "2026-11-01T10:00:00.000Z" },
  "settings/general": { depositPercent: 35, storeName: "Hook & Chain" },
  "settings/priceBuilder": { hourlyRate: 18, rushFee: 33 },
  "settings/story": { makerPhotoUrl: PHOTO, testimonials: [{ id: "t1", name: "Ana", text: "Lovely" }] },
  "settings/hero": { imageUrl: PHOTO, title: "Chelsea in Navy" },
  "settings/socials": { instagram: "https://www.instagram.com/hookandchain", pinterest: "https://pinterest.com/hookandchain" },
  "backups/backup_1": { createdAt: THEN, sizeBytes: 9, pieces: 1 },
  "backupPieces/backup_1_0": { data: "an old one" }
};

/** What it is, the request that asks for it, and every record it adds, changes or deletes. */
type Save = [name: string, method: string, at: string, body: unknown, changes: string];

const BEA = { name: "Bea", email: "bea@example.com" };
const SAVES: Save[] = [
  ["add an order", "POST", "/api/orders", { id: "o2", customerName: "Bea", customPrice: 100, total: 100, status: "Placed" }, "orders/o2"],
  ["edit an order", "PUT", "/api/orders/o1", { notes: "gift wrap", customerName: "Ana" }, "orders/o1"],
  ["edit an order by its number", "PUT", "/api/orders/o9", { notes: "gift wrap" }, "orders/doc9"],
  ["move an order along", "PUT", "/api/orders/o1", { status: "Crocheting" }, "orders/o1"],
  ["add a tracking number", "PUT", "/api/orders/o1", { trackingNumber: "9400100000000000000000", carrier: "USPS", saveTracking: true }, "orders/o1"],
  ["add a payment", "POST", "/api/orders/o1/payments", { id: "pay_7", amount: 20, method: "cash" }, "orders/o1"],
  ["change a payment", "PUT", "/api/orders/o1/payments/p1", { amount: 60, method: "cash", date: "2026-12-02", note: "" }, "orders/o1"],
  ["delete a payment", "DELETE", "/api/orders/o1/payments/p1", undefined, "orders/o1"],
  ["make a link for the balance", "POST", "/api/orders/o1/balance-link", {}, "orders/o1"],
  ["add the rest for a leather bag on hold", "POST", "/api/orders/hold_1/payments", { amount: 150, method: "cash" }, "leatherPieces/lp-held orders/hold_1"],
  ["add a message to an order", "POST", "/api/orders/o1/messages", { type: "quote", recipient: "Ana", subject: "Hi" }, "orders/o1"],
  ["skip a review reminder", "POST", "/api/orders/o1/review-reminder-skip", {}, "orders/o1"],
  ["delete an order", "DELETE", "/api/orders/o1", undefined, "orders/o1"],
  ["add an entry to the books", "POST", "/api/bookkeeping", { id: "e3", category: "expense", amount: 5, eventName: "Boxes" }, "bookkeeping/e3"],
  ["add a donation entry to the books", "POST", "/api/bookkeeping", { id: "e7", category: "donation", amount: 45, eventName: "Dallas Hope Center", itemName: "Sam Clutch in Rust" }, "bookkeeping/e7 donations/e7"],
  ["add a donation", "POST", "/api/donations", { id: "e4", amount: 140, eventName: "Dallas Hope Center", itemName: "Chelsea in Sand" }, "bookkeeping/e4 donations/e4"],
  ["edit an entry", "PUT", "/api/bookkeeping/e1", { amount: 25 }, "bookkeeping/e1"],
  ["make an entry another kind", "PUT", "/api/bookkeeping/e8", { kindChosen: true, category: "sale", type: "sale" }, "bookkeeping/e8 donations/e8"],
  ["edit the donation of a bag", "PUT", "/api/bookkeeping/e13", { kindChosen: true, category: "donation", type: "donation", amount: 90, retailValue: 90 }, "bookkeeping/e13 donations/e13 orders/d3"],
  ["delete an entry", "DELETE", "/api/bookkeeping/e1", undefined, "bookkeeping/e1"],
  ["delete a donation entry", "DELETE", "/api/bookkeeping/e8", undefined, "donations/e8"],
  ["clear all expenses", "POST", "/api/expenses/clear-all", {}, "bookkeeping/e1 expenses/x1"],
  ["edit a bag", "PUT", "/api/materials/navy", { stock: 1, Current_Stock: 1 }, "materials/navy"],
  ["edit a bag kept under another name", "PUT", "/api/materials/older-bag", { stock: 1, Current_Stock: 1 }, "materials/doc7"],
  ["give a bag away", "POST", "/api/donate-ready-made", { itemId: "navy", itemName: "Chelsea in Navy", quantity: 1, eventName: "Dallas Hope Center", retailValue: 140 }, "bookkeeping/new_1 materials/navy orders/new_2"],
  ["put down in the books that a bag was given away", "POST", "/api/donate-ready-made", { id: "e12", itemId: "navy", itemName: "Chelsea in Navy", quantity: 1, eventName: "Dallas Hope Center", amount: 140 }, "bookkeeping/e12 materials/navy orders/new_1"],
  ["undo a donation", "POST", "/api/ready-made/navy/undo-donation", {}, "bags/navy bookkeeping/e2 donations/e2 materials/navy orders/d1"],
  ["delete a bag", "DELETE", "/api/ready-made/navy", undefined, "bags/navy materials/navy readyMadeItems/navy ready_made_items/navy"],
  ["delete a bag that is for sale", "DELETE", "/api/ready-made/sand", undefined, "materials/sand readyMadeItems/sand"],
  ["delete a bag kept under another name", "DELETE", "/api/ready-made/older-bag", undefined, "materials/doc7"],
  ["delete a material", "DELETE", "/api/materials/yarn", undefined, "materials/yarn"],
  ["add a recipe", "POST", "/api/db/sync", { collection: "recipes", id: "r2", data: { id: "r2", name: "Ella B", status: "Published", retailPrice: 120 } }, "recipes/r2"],
  ["prices of a bag", "PUT", "/api/price-list", { changes: [{ kind: "style", id: "r1", was: 140, now: 150 }, { kind: "style", id: "r5", was: 90, now: 95 }] }, "recipes/doc5 recipes/r1"],
  ["edit a recipe", "PUT", "/api/recipes/r1", { name: "Chelsea 2" }, "recipes/r1"],
  ["delete a recipe", "DELETE", "/api/recipes/r1", undefined, "recipes/R1 recipes/r1"],
  ["delete a recipe kept under another name", "DELETE", "/api/recipes/r5", undefined, "recipes/doc5"],
  ["delete a recipe by its name", "DELETE", "/api/recipes/ella%20b", undefined, "recipes/doc5"],
  ["the general save: an order", "POST", "/api/db/sync", { collection: "orders", id: "o1", data: { notes: "blue" } }, "orders/o1"],
  ["the general save: an order by its number", "POST", "/api/db/sync", { collection: "orders", id: "o9", data: { notes: "blue" } }, "orders/doc9"],
  ["the general save: a new bag", "POST", "/api/db/sync", { collection: "materials", id: "ella", data: { id: "ella", name: "Ella B in Butter Yellow", ...BAG } }, "materials/ella"],
  ["the general save: a bag", "POST", "/api/db/sync", { collection: "materials", id: "navy", data: { retailPrice: 150 } }, "materials/navy"],
  ["the general save: a recipe", "POST", "/api/db/sync", { collection: "recipes", id: "r1", data: { name: "Chelsea 3" } }, "recipes/r1"],
  ["the general save: an entry", "POST", "/api/db/sync", { collection: "bookkeeping", id: "e5", data: { category: "expense", amount: 6 } }, "bookkeeping/e5"],
  ["the general save: a donation", "POST", "/api/db/sync", { collection: "donations", id: "e6", data: { category: "donation", amount: 7 } }, "donations/e6"],
  ["the general save: delete a bag", "POST", "/api/db/sync", { collection: "materials", id: "navy", action: "delete" }, "bags/navy materials/navy readyMadeItems/navy ready_made_items/navy"],
  ["the general save: delete a bag that is for sale", "POST", "/api/db/sync", { collection: "materials", id: "sand", action: "delete" }, "materials/sand readyMadeItems/sand"],
  ["the general save: delete a recipe", "POST", "/api/db/sync", { collection: "recipes", id: "r1", action: "delete" }, "recipes/R1 recipes/r1"],
  ["the general save: delete a donation", "POST", "/api/db/sync", { collection: "donations", id: "e2", action: "delete" }, "bookkeeping/e2 donations/e2"],
  ["the general save: delete an order", "POST", "/api/db/sync", { collection: "orders", id: "d2", action: "delete" }, "orders/d2"],
  ["add a market", "POST", "/api/markets", { id: "m2", name: "Bishop Arts", startDate: "2099-04-01" }, "markets/m2"],
  ["edit a market", "PUT", "/api/markets/m1", { name: "Oak Cliff" }, "markets/m1"],
  ["delete a market", "DELETE", "/api/markets/m1", undefined, "markets/m1"],
  ["add a review", "POST", "/api/reviews", { id: "v3", customerFirstName: "Bea", text: "Great", bagId: "navy", bagName: "Chelsea in Navy" }, "reviews/v3"],
  ["show a review", "PUT", "/api/reviews/v1", { approved: true }, "reviews/v1"],
  ["delete a review", "DELETE", "/api/reviews/v1", undefined, "reviews/v1"],
  ["save a quote", "POST", "/api/quotes", { id: "q2", customerName: "Bea", styleName: "Chelsea", yarnColorName: "Navy" }, "quotes/q2"],
  ["change a quote's status", "PUT", "/api/quotes/q1", { status: "sent" }, "quotes/q1"],
  ["add a message to a quote", "POST", "/api/quotes/q1/messages", { type: "quote" }, "quotes/q1"],
  ["add a message to a quote whose order was deleted", "POST", "/api/quotes/q0/messages", { type: "quote" }, "quotes/q0"],
  ["make a quote an order", "POST", "/api/quotes/q1/convert-to-order", { orderId: "o3" }, "orders/o3 quotes/q1"],
  ["delete a quote", "DELETE", "/api/quotes/q1", undefined, "quotes/q1"],
  ["social links", "POST", "/api/config/socials", { instagram: "https://www.instagram.com/hookandchain2" }, "settings/socials"],
  ["the first photo", "POST", "/api/config/hero", { imageUrl: PHOTO, title: "Ella B" }, "settings/hero"],
  ["the story", "POST", "/api/config/story", { makerPhotoUrl: PHOTO, testimonials: [] }, "settings/story"],
  ["the deposit", "POST", "/api/config/general", { depositPercent: 40 }, "settings/general"],
  ["the price builder", "POST", "/api/config/price-builder", { hourlyRate: 20 }, "settings/general settings/priceBuilder"],
  ["quotes use the shop's prices", "POST", "/api/price-list/use-in-quotes", {}, "settings/priceBuilder"],
  ["add an order step", "POST", "/api/commission-steps", { id: "s3", title: "Tassel", options: [] }, "commissionSteps/s3"],
  ["add an order step from an older page, which gives it no id", "POST", "/api/commission-steps", { title: "Tassel", options: [] }, "commissionSteps/new_1"],
  ["edit an order step", "PUT", "/api/commission-steps/s1", { title: "Straps" }, "commissionSteps/s1"],
  ["move the order steps", "PUT", "/api/commission-steps/reorder", { stepOrders: [{ id: "s2", order: 0 }, { id: "s1", order: 1 }] }, "commissionSteps/s1 commissionSteps/s2"],
  ["delete an order step", "DELETE", "/api/commission-steps/s1", undefined, "commissionSteps/s1"],
  ["add a variation", "POST", "/api/variations", { name: "Silver chain", surcharge: 5, isActive: true }, "commissionVariations/new_1"],
  ["edit a variation", "PUT", "/api/variations/w1", { surcharge: 8 }, "commissionVariations/w1"],
  ["delete a variation", "DELETE", "/api/variations/w1", undefined, "commissionVariations/w1"],
  ["save a leather bag", "POST", "/api/leather-pieces", { id: "lp-belgrave", name: "Belgrave 25", colour: "Orange", status: "sold-out", statusSeen: "sold-out", price: 310, photos: [PHOTO], visible: true }, "leatherPieces/lp-belgrave"],
  ["save a leather bag that is on hold", "POST", "/api/leather-pieces", { id: "lp-held", name: "Belgrave 25", colour: "Olive", status: "on-hold", statusSeen: "on-hold", price: 310, photos: [PHOTO], visible: true }, "leatherPieces/lp-held"],
  ["delete a leather bag", "DELETE", "/api/leather-pieces/lp-belgrave", undefined, "leatherPieces/lp-belgrave"],
  ["delete a leather bag that is on hold", "DELETE", "/api/leather-pieces/lp-held", undefined, "leatherPieces/lp-held"],
  ["places for preorders", "POST", "/api/leather-preorders/limit", { limit: 5 }, "leatherPreorders/places"],
  ["take someone off the leather waitlist", "DELETE", `/api/leather-waitlist/${WAITING}`, undefined, `leatherPreorders/places leatherWaitlist/${WAITING}`],
  ["add a discount code", "POST", "/api/discount-codes", { code: "WINTER", type: "percent", value: 15 }, "discountCodes/WINTER"],
  ["edit a discount code", "POST", "/api/discount-codes", { editing: true, code: "HELLO", type: "percent", value: 20 }, "discountCodes/HELLO"],
  ["delete a discount code", "DELETE", "/api/discount-codes/HELLO", undefined, "discountCodes/HELLO"],
  ["a customer waits for a variation", "POST", "/api/waitlists", { variationName: "Gold chain", customerEmail: BEA.email, stepId: "s1", optionId: "chain" }, "waitlists/new_1"],
  ["a customer signs up for leather news", "POST", "/api/public/leather-signup", { ...BEA, interests: ["custom"] }, "leatherSignups/id"],
  ["a customer signs up for new crochet bags", "POST", "/api/public/crochet-signup", BEA, "crochetSignups/id"],
  ["a customer joins the leather waitlist", "POST", "/api/public/leather-waitlist", { ...BEA, bagId: "lp-soon" }, "leatherWaitlist/id"],
  ["back up the shop", "POST", "/api/db/backups/create", undefined, "backupPieces/backup_1_0 backupPieces/backup_now backups/backup_1 backups/backup_now"],
  ["a customer leaves a review", "POST", "/api/public/reviews", { orderId: "o9", rating: 5, firstName: "Cleo", text: "The stitching is lovely." }, "review_orders/doc9 review_orders/o9 reviews/rev_now"]
];

/** What the studio reads back, and shows. */
const LISTS = [
  "/api/db/state", "/api/orders", "/api/bookkeeping", "/api/donations", "/api/materials", "/api/bags", "/api/recipes", "/api/markets", "/api/reviews",
  "/api/admin/reviewed-order-ids", "/api/quotes", "/api/config/socials", "/api/config/hero", "/api/config/story", "/api/config/shipping", "/api/config/general",
  "/api/config/price-builder", "/api/price-list", "/api/commission-steps", "/api/variations", "/api/waitlists", "/api/leather-pieces",
  "/api/leather-preorders", "/api/leather-signups", "/api/crochet-signups", "/api/discount-codes", "/api/db/backups"
];
/** What customers read. The shop stays open while the records can't be read. */
const PAGES = [
  "/api/public/catalog?_t=1", "/api/public/reviews", "/api/public/markets", "/api/public/leather-pieces", "/api/commission-steps",
  "/api/config/socials", "/api/config/hero", "/api/config/story", "/api/config/shipping"
];

type Reply = { status: number; body: any };
type Texts = Record<string, string>;
const saidYes = ({ status, body }: Reply) => status < 400 && body.success !== false;
const asCustomer = (at: string) => at.startsWith("/api/public/") || at === "/api/waitlists" || at.startsWith("/api/discounts/");
const make = ([, method, at, body]: [string, string, string, unknown, ...unknown[]]): Promise<Reply> => (asCustomer(at) ? askAsCustomer : ask)(method, at, body);
/** Something that can be shown to a person as it is: "This bag isn't in the shop any more." */
const isPlain = (sentence: unknown) => /^[A-Z][^{}_]*[.!]$/.test(String(sentence)) && !/database/i.test(String(sentence));

/** The same text for the same thing: its fields in any order, and times, days, numbers and ids made during this run read alike. */
const near = (ms: number, hours: number) => Math.abs(ms - Date.now()) < hours * 3600 * 1000;
const sorted = (_: string, value: any) => (value?.constructor === Object ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value);
const alike = (value: unknown) =>
  String(JSON.stringify(value, sorted))
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, (time) => (near(Date.parse(time), 1) ? "now" : time))
    .replace(/\d{4}-\d\d-\d\d(?!T)/g, (day) => (near(Date.parse(day), 36) ? "today" : day))
    .replace(/(\d{13})(_[a-z0-9]+)?/g, (number, ms) => (near(Number(ms), 1) ? "now" : number))
    .replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{16,}/g, (id) => (/^(.)\1+$/.test(id) ? id : "id"))
    .replace(/(sqorder|link|\/u\/)\d+/g, "$1")
    .replace(/\{"0":\d+(,"\d+":\d+)+\}/g, '"packed"'); // the bytes of a backup, which hold the time it was made
const inPlace = (texts: Record<string, unknown>): Texts => Object.fromEntries(Object.entries(texts).map(([at, value]) => [alike(at).slice(1, -1), alike(value)]));
const different = (one: Texts, other: Texts) => [...new Set([...Object.keys(one), ...Object.keys(other)])].filter((at) => one[at] !== other[at]).sort();

/** Everything in the shop's records, by path. */
const records = async () => inPlace(await tell({ everything: true }));
const reads = async (from: string[], who = ask): Promise<Record<string, Reply>> => Object.fromEntries(await Promise.all(from.map(async (at) => [at, await who("GET", at)])));
/** What the studio sees. */
const shown = async () => inPlace(await reads(LISTS));
/** What customers see. */
const visited = async () => inPlace(await reads(PAGES, askAsCustomer));
/** What they see while the records can't be read. */
const outage = async () => {
  await tell({ refuseReads: true });
  const pages = await visited();
  await tell({ refuseReads: false });
  return pages;
};
/** The markets and the leather bags are kept for a while. A save makes the server look again. */
const looksAgain = async () => {
  await ask("DELETE", "/api/markets/none");
  await ask("DELETE", "/api/leather-pieces/none");
};
/** What this server read last becomes this shop. An empty one shows where it falls back on that. */
const readsLast = async (shop: Record<string, unknown>) => {
  await tell({ seed: shop });
  await shown();
  await looksAgain();
  await visited();
  await tell({ seed: shop });
};
/** Every entry of every list in these pages, as it is shown. */
const entries = (pages: Texts) => {
  const found: string[] = [];
  const lookInto = (value: any): void => {
    if (value?.id) found.push(JSON.stringify(value));
    if (value && typeof value === "object") Object.values(value).forEach(lookInto);
  };
  Object.values(pages).forEach((page) => lookInto(JSON.parse(page)));
  return found;
};
/** Everything that can go wrong while something is looked up: nothing can be read, or one single look fails. */
const troubles = (looks: number): Array<[when: string, refuseReads: true | number]> => [
  ["when nothing can be read", true],
  ...Array.from({ length: looks }, (_, n): [string, number] => [`when look ${n + 1} of ${looks} fails`, n + 1])
];
/** The ids in a list as it stands. */
const idsOf = (list: any[]) => list.map((entry) => entry.id ?? entry.code ?? entry).join(" ");
/** What the studio and customers see of a shop with these records. */
const seenOf = async (shop: Record<string, unknown>) => {
  await tell({ seed: shop });
  return { ...(await shown()), "the shop": alike(await askAsCustomer("GET", "/api/public/catalog?_t=1")) };
};

async function run() {
  const wrong: string[] = [];
  const check = (right: boolean, otherwise: string) => void (right || wrong.push(otherwise));

  // The server makes a backup a few seconds after it starts. Let that pass, or it is taken for a part of some save.
  for (let tries = 0; !(await paths("backups")).length; tries++) {
    assert.ok(tries < 300, "the server made no backup");
    await new Promise((done) => setTimeout(done, 100));
  }

  // ---- A server that starts while nothing can be read knows nothing yet. Customers can go on with a custom order ----
  await tell({ refuseReads: true });
  const steps = (await askAsCustomer("GET", "/api/commission-steps")).body.data;
  check(steps?.length > 0, "a customer can't go on with a custom order before the steps were read once");
  const { instagram, handle } = (await askAsCustomer("GET", "/api/config/socials")).body.data;
  check(`${instagram} ${handle}` === "https://www.instagram.com/hook_an_chain @hook_an_chain", `the bottom of the page names Instagram "${handle}" (${instagram})`);
  await tell({ refuseReads: false });

  // ---- A bag keeps its page, whatever the studio looked at before ----
  const pageOf = (bag: string) => askAsCustomer("GET", `/api/public/past-bag/${bag}`);
  const eachHasItsPage = async (when: string) => {
    check((await pageOf("sam-clutch-in-red")).status === 200, `a bag that was given away lost its page ${when}`);
    check((await pageOf("ella-b-in-sage")).status === 404, `a bag that the books call given away got its page back ${when}`);
    check((await pageOf("ella-b-in-plum")).status === 404, `a bag that the books call given away by its name got its page back ${when}`);
    check((await pageOf("chelsea-in-sand")).status === 200, `a bag that the books say was sold has no page ${when}`);
    for (const bag of ["olive", "moss"]) check((await pageOf(`ella-b-in-${bag}`)).status === 200, `a bag that is only left in an older place has no page ${when} (${bag})`);
  };
  await tell({ seed: SHOP });
  await shown();
  await askAsCustomer("GET", "/api/public/catalog?_t=1");
  // First of all, because the server keeps the pages: nobody asked for one yet, and now the books can't be read
  await tell({ refuseReads: "bookkeeping" });
  await eachHasItsPage("while the books can't be read");
  // After ten minutes the server reads them all again
  await tell({ refuseReads: false, later: 660 });
  await eachHasItsPage("once the studio opened the books");
  await tell({ later: 0 });

  const [first, firstEmpty] = [await seenOf(SHOP), await seenOf({})];

  // ---- While the records take nothing, nothing is called saved, no list shows it and nobody is emailed ----
  for (const save of SAVES) {
    const [name, , at] = save;
    await tell({ seed: SHOP });
    const [before, inOutage] = [await shown(), await outage()];
    await tell({ refuseSaves: true });
    const reply = await make(save);
    await tell({ refuseSaves: false });
    const [kept, changed] = [different(inOutage, await outage()), different(before, await shown())];
    check(!saidYes(reply), `${name}: says it is saved, and it isn't`);
    check(!changed.length, `${name}: not saved, and ${changed.join(", ")} shows it as if it were`);
    check(!kept.length, `${name}: not saved, and customers are shown it in ${kept.join(", ")}`);
    check(!(await tell({ mails: true })).length, `${name}: not saved, and someone was emailed about it`);
    check(!/"stack"|firestore|node_modules/i.test(JSON.stringify(reply.body)), `${name}: the answer shows the inside of the server`);
    if (asCustomer(at)) check(isPlain(reply.body.error), `${name}: a customer reads "${reply.body.error}"`);
  }

  // ---- Every save is all or nothing, whatever goes wrong on the way ----
  await readsLast({});
  const blank = await outage();
  for (const save of SAVES) {
    const [name, , , , changes] = save;
    await readsLast(SHOP);
    const before = await records();
    const reply = await make(save);
    const [after, count, looks]: [Texts, number, number] = [await records(), await tell({ taken: true }), await tell({ looks: true })];
    check(saidYes(reply), `${name}: refused although the records work (${reply.status} ${JSON.stringify(reply.body).slice(0, 200)})`);
    if (!saidYes(reply)) continue;
    const changed = different(before, after);
    check(changed.join(" ") === changes, `${name}: changes ${changed.join(" ") || "nothing"} instead of ${changes}`);
    for (const at of changed) {
      const lost = after[at] && Object.keys(JSON.parse(before[at] || "{}")).filter((field) => !(field in JSON.parse(after[at])));
      check(!lost?.length, `${name}: ${at} loses its ${lost}`);
    }
    const [inOutage, now] = [await outage(), await visited()];
    await looksAgain();
    const anew = await visited();
    check(!different(now, anew).length, `${name}: saved, and customers still see the old ${different(now, anew).join(", ")}`);
    check(!different(inOutage, anew).length, `${name}: saved, and while the records can't be read customers still see the old ${different(inOutage, anew).join(", ")}`);

    // Right after a restart the server has read nothing yet. The save does the same, and customers never see half of something.
    await readsLast({});
    await tell({ seed: SHOP });
    const restarted = await make(save);
    const other = different(after, await records());
    check(saidYes(restarted) && !other.length, `${name}, right after a restart: answered with ${restarted.status}, and ${other.join(", ") || "nothing"} is different`);
    const known = [...entries(blank), ...entries(anew)];
    const half = entries(await outage()).filter((entry) => !known.includes(entry));
    check(!half.length, `${name}: customers are shown the change alone as if it were all of it (${half[0]})`);

    const again = async (trouble: Record<string, unknown>, when: string) => {
      await tell({ seed: SHOP, ...trouble });
      const yes = saidYes(await make(save));
      const off = different(yes ? after : before, await records());
      check(!off.length, `${name}, ${when}: says it is ${yes ? "saved" : "not saved"}, and ${off.join(", ")} ${yes ? "isn't as it should be" : "was changed"}`);
    };
    for (let taken = 1; taken < count; taken++) await again({ refuseSaves: true, afterTaking: taken }, `when only ${taken} of ${count} saves are taken`);
    for (let nth = 1; count > 1 && nth <= count; nth++) await again({ refuseSaves: nth }, `when save ${nth} of ${count} is refused`);
    await readsLast({});
    for (const [when, refuseReads] of troubles(looks)) await again({ refuseReads }, when);
  }

  // ---- Each list shows what is in the records, in its order and nothing twice ----
  await readsLast(SHOP);
  const LISTED: Record<string, string> = {
    "/api/orders": "o1 o8 o7 doc9 d1 d2 d3 hold_1", "/api/bookkeeping": "e10 x1 e2 e1 e11 e9 e8 e13", "/api/donations": "e2 e11 e9 e8 e13",
    "/api/materials": "navy older-bag sand yarn red sage plum teal", "/api/bags": "navy older-bag sand red sage plum teal", "/api/recipes": "r1 R1 r5", "/api/markets": "m1",
    "/api/reviews": "v2 v1 v0", "/api/admin/reviewed-order-ids": "o8 o7", "/api/quotes": "q1 q0", "/api/commission-steps": "s1 s2", "/api/variations": "w1",
    "/api/waitlists": "t1", "/api/leather-pieces": "lp-soon lp-hidden lp-held lp-belgrave", "/api/leather-signups": "n1", "/api/crochet-signups": "n2", "/api/discount-codes": "HELLO OLD", "/api/db/backups": "backup_1"
  };
  const PUBLISHED: Record<string, string> = {
    "/api/public/reviews": "v2 v0", "/api/public/markets": "m1", "/api/public/leather-pieces": "lp-soon lp-held lp-belgrave", "/api/commission-steps": "s1 s2"
  };
  for (const [listed, who] of [[LISTED, ask], [PUBLISHED, askAsCustomer]] as const) {
    for (const [at, ids] of Object.entries(listed)) {
      const list = Object.values((await who("GET", at)).body).find(Array.isArray);
      check(Boolean(list) && idsOf(list) === ids, `${at} shows ${list && idsOf(list)} instead of ${ids}`);
    }
  }
  const state = (await ask("GET", "/api/db/state")).body.data;
  for (const part of ["orders", "recipes", "materials", "reviews", "markets", "bookkeeping"]) {
    check(idsOf(state[part]) === LISTED[`/api/${part}`], `the page opens with ${part} ${idsOf(state[part])} instead of ${LISTED[`/api/${part}`]}`);
  }
  check(state.appSettings?.depositPercent === 35, `the page opens with a deposit of ${state.appSettings?.depositPercent}%, not the 35% that is saved`);
  // The shop shows a bag the way the studio's own list has it, and none that was given away.
  const inShop = (await askAsCustomer("GET", "/api/public/catalog?_t=1")).body.data.allReadyMadeBags.map((bag: any) => `${bag.id} ${bag.stock}`).join(", ");
  check(inShop === "older-bag 2, sand 1, olive 2, moss 2", `the shop has ${inShop}`);

  // ---- What only the server may know never leaves it ----
  const HIDDEN = { _srvKey: "made-up-secret", adminPin: "made-up-secret" };
  await tell({ seed: Object.fromEntries(Object.entries(SHOP).map(([at, record]) => [at, at.startsWith("settings/") ? { ...(record as object), ...HIDDEN } : record])) });
  const told = JSON.stringify([await reads(LISTS), await reads(PAGES, askAsCustomer)]);
  check(!told.includes("made-up-secret"), "an answer holds what only the server may know");
  await ask("PUT", "/api/orders/o1", { notes: "blue" }); // with every save the server writes its own copy down
  check(ownCopy().includes('"depositPercent": 35') && !ownCopy().includes("made-up-secret"), "the server writes down what only it may know");

  // ---- A list is all there is, or says that it couldn't be loaded. Reading never writes ----
  await tell({ seed: SHOP });
  const [before, whole]: [Texts, Texts] = [await records(), await shown()];
  for (const [at, who] of [...LISTS.map((at) => [at, ask] as const), ...PAGES.map((at) => [at, askAsCustomer] as const)]) {
    /** Reads it on a server that found nothing there the last time. */
    const read = async (trouble: Record<string, unknown> = {}) => {
      await tell({ seed: {} });
      await who("GET", at);
      await looksAgain();
      await tell({ seed: SHOP, ...trouble });
      return who("GET", at);
    };
    await read();
    for (const [when, refuseReads] of troubles(await tell({ looks: true }))) {
      const reply = await read({ refuseReads });
      if (who === askAsCustomer) check(saidYes(reply), `${at}, ${when}: customers get an error (${reply.status})`);
      else check(!saidYes(reply) || alike(reply) === whole[at], `${at}, ${when}: shows something else without saying so`);
      const off = different(before, await records());
      check(!off.length, `reading ${at} ${when} changed ${off.join(", ")}`);
    }
  }

  // ---- The same records read the same, whatever this server saved before ----
  for (const [what, shop, then] of [["the shop", SHOP, first], ["an empty shop", {}, firstEmpty]] as const) {
    const off = different(then, await seenOf(shop));
    check(!off.length, `${what}: ${off.join(", ")} shows what is no longer in the records`);
  }

  await tell({ seed: SHOP });

  // ---- The About page's photo and quotes come from the records ----
  const about = async () => {
    const { makerPhotoUrl, testimonials } = (await askAsCustomer("GET", "/api/public/catalog?_t=1")).body.data;
    return `${makerPhotoUrl} and ${testimonials.length} quotes`;
  };
  check((await about()) === `${PHOTO} and 1 quotes`, `the About page doesn't get its photo and quotes: ${await about()}`);
  const chosen = async () => (await ask("GET", "/api/config/story")).body.data.makerPhotoUrl;
  check((await chosen()) === PHOTO, `the settings don't show the photo that was chosen for the About page: ${await chosen()}`);
  await tell({ seed: { ...SHOP, "settings/story": { makerPhotoUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Chelsea_Beige.jpg", testimonials: [] } } });
  check((await about()) === " and 0 quotes", `a photo that isn't real doesn't count as chosen: ${await about()}`);
  check((await chosen()) === "", `the settings show a photo as chosen that customers never see: ${await chosen()}`);

  // ---- Nothing is made out of half a record ----
  const REFUSED: Array<[string, string, string, unknown]> = [
    ["a save that doesn't say which record", "POST", "/api/db/sync", { collection: "materials", data: { name: "Sam Clutch" } }],
    ["a change to a bag that is gone", "PUT", "/api/materials/gone", { stock: 3 }],
    ["a change to a bag that is gone, by the general save", "POST", "/api/db/sync", { collection: "materials", id: "gone", data: { stock: 3 } }],
    ["a change to a bag that is only left in an older place", "PUT", "/api/materials/olive", { stock: 3 }],
    ["a change to a bag by the name it is kept under", "PUT", "/api/materials/doc7", { stock: 3 }],
    ["a change to a recipe that is gone", "PUT", "/api/recipes/gone", { status: "Draft" }],
    ["a new name for a recipe that is gone", "PUT", "/api/recipes/gone", { name: "Ella B" }],
    ["a new name and price for a recipe that is gone", "PUT", "/api/recipes/gone", { name: "Ella B", retailPrice: 120 }],
    ["a change to a recipe that is gone, by the general save", "POST", "/api/db/sync", { collection: "recipes", id: "gone", data: { status: "Draft" } }],
    ["a change to an order step that is gone", "PUT", "/api/commission-steps/gone", { isRequired: false }],
    ["a change to a market that is gone", "PUT", "/api/markets/gone", { status: "past" }],
    ["a change to an order that is gone", "PUT", "/api/orders/gone", { notes: "blue" }],
    ["a payment for an order that is gone", "POST", "/api/orders/gone/payments", { amount: 20, method: "cash" }],
    ["a message to an order that is gone", "POST", "/api/orders/gone/messages", { type: "quote", recipient: "Ana", subject: "Hi" }],
    ["a change to a payment that is gone", "PUT", "/api/orders/o1/payments/gone", { amount: 20, method: "cash" }],
    ["a donation of a bag that is gone", "POST", "/api/donate-ready-made", { itemId: "gone", itemName: "Ella B in Sand", quantity: 1, retailValue: 90 }],
    ["taking back the donation of a bag that is gone", "POST", "/api/ready-made/gone/undo-donation", {}],
    ["a deposit of more than the whole price", "POST", "/api/config/general", { depositPercent: 150 }],
    ["a deposit of nothing", "POST", "/api/config/general", { depositPercent: 0 }],
    ["settings that say nothing about the deposit", "POST", "/api/config/general", { storeName: "Hook & Chain" }],
    ["a second review of an order", "POST", "/api/public/reviews", { orderId: "o8", rating: 5, firstName: "Dee", text: "The stitching is lovely." }],
    ["a second review of an order, the first one an older one", "POST", "/api/public/reviews", { orderId: "o7", rating: 5, firstName: "Fay", text: "The stitching is lovely." }]
  ];
  for (const [what, ...request] of REFUSED) {
    await tell({ seed: SHOP });
    const reply = await make([what, ...request]);
    check([400, 404, 409].includes(reply.status), `${what}: answered with ${reply.status}`);
    check(isPlain(reply.body.error), `${what}: not said in a plain sentence (${reply.body.error})`);
    // The pages show the shop's own sentence for a 409. For anything else they'd blame the connection.
    if (what.includes("that is gone")) check(reply.status === 409 && /deleted on another device/.test(reply.body.error), `${what}: answered with ${reply.status} "${reply.body.error}"`);
    const off = different(before, await records());
    check(!off.length, `${what}: made or changed ${off.join(", ")}`);
  }
  // ---- Nobody who isn't signed in reads the studio's lists or a backup, or saves anything for the studio ----
  await tell({ seed: SHOP });
  const untouched = await records();
  const FOR_ALL = [...PAGES, "/api/variations"]; // the names, prices and photos of add-ons
  const STUDIO_ONLY = [
    ...[...LISTS, "/api/db/backups/backup_1/download"].filter((at) => !FOR_ALL.includes(at)).map((at): [string, string, string, unknown] => [at, "GET", at, undefined]),
    ...SAVES.filter(([, , at]) => !asCustomer(at)).map(([name, method, at, body]): [string, string, string, unknown] => [name, method, at, body])
  ];
  for (const [what, method, at, body] of STUDIO_ONLY) {
    const { status } = await askAsCustomer(method, at, body);
    check(status === 401, `${what}: open to everybody (${status})`);
  }
  check(!different(untouched, await records()).length, "somebody who isn't signed in changed the shop's records");

  // ---- A backup stays what it was when it was made, without passwords. One that is gone is said to be gone ----
  await tell({ seed: { ...SHOP, "settings/general": { depositPercent: 35, adminPin: "made-up" } } });
  const made = (await ask("POST", "/api/db/backups/create")).body.data;
  await ask("DELETE", "/api/orders/o1");
  const file = await ask("GET", `/api/db/backups/${made?.id}/download`);
  check(file.body.records?.orders?.o1?.customerName === "Ana" && Boolean(file.body.records.leatherHolds), `a backup doesn't hold everything: ${Object.keys(file.body.records || file.body)}`);
  check(JSON.stringify(file.body.records?.settings?.general) === '{"depositPercent":35}', `a backup holds the settings ${JSON.stringify(file.body.records?.settings?.general)}`);
  const gone = await ask("GET", "/api/db/backups/backup_2/download");
  check(gone.status === 404 && isPlain(gone.body.error), `a backup that isn't there: ${gone.status} ${JSON.stringify(gone.body).slice(0, 80)}`);

  // ---- When no answer comes back, a page sends its save once more (sendSave). Twice is the same as once ----
  const SENT_AGAIN = [
    "add an order", "edit an order", "move an order along", "add a tracking number", "delete an order", "add a payment", "change a payment", "delete a payment",
    "the general save: a new bag", "edit a bag", "put down in the books that a bag was given away", "undo a donation", "delete a bag", "delete a material",
    "add an entry to the books", "add a donation entry to the books", "edit an entry", "make an entry another kind", "edit the donation of a bag", "delete an entry", "clear all expenses",
    "add a recipe", "edit a recipe", "delete a recipe", "add a market", "edit a market", "delete a market",
    "social links", "the first photo", "the story", "the deposit", "the price builder",
    "add an order step", "edit an order step", "move the order steps", "delete an order step",
    "save a quote", "change a quote's status", "make a quote an order", "delete a quote"
  ];
  for (const what of SENT_AGAIN) {
    const save = SAVES.find(([each]) => each === what)!;
    await tell({ seed: SHOP });
    await make(save);
    const once = await records();
    const second = await make(save);
    const off = different(once, await records());
    check(saidYes(second) && !off.length, `${what}, sent twice: answered with ${second.status}, and changed ${off.join(", ") || "nothing"}`);
  }
  // The first answer got lost, and the amount was corrected before the next press.
  await tell({ seed: SHOP });
  for (const amount of [20, 25]) await ask("POST", "/api/orders/o1/payments", { id: "pay_7", amount, method: "cash" });
  const typed = (await saved("orders/o1")).payments.filter(({ id }: any) => id === "pay_7").map(({ amount }: any) => amount);
  check(typed.join() === "25", `a payment that was corrected and sent again is kept as ${typed.join(" and ")}`);

  // A step that was deleted on another device doesn't stop the others from moving, and doesn't come back.
  await tell({ seed: SHOP });
  const moved = await ask("PUT", "/api/commission-steps/reorder", { stepOrders: [{ id: "gone", order: 0 }, { id: "s2", order: 1 }, { id: "s1", order: 2 }] });
  check(saidYes(moved) && (await saved("commissionSteps/s1")).order === 2 && !(await saved("commissionSteps/gone")), "a deleted order step gets in the way of the others");

  // ---- A bag that is kept twice is changed in both places at once ----
  await tell({ seed: { ...SHOP, "materials/doc8": NAVY }, refuseSaves: 2 });
  const both = await ask("PUT", "/api/materials/navy", { stock: 1, Current_Stock: 1 });
  const counts = [(await saved("materials/navy")).stock, (await saved("materials/doc8")).stock];
  check(saidYes(both) && counts.join() === "1,1", `a bag that is kept twice has ${counts.join(" and ")} left`);

  // ---- An older order says in other fields what its payments say now. Once it is saved, those are gone ----
  const OLDER = { id: "o0", customerName: "Ana", total: 100, depositAmount: 50, depositPaid: true, remainingBalance: 50, status: "Placed" };
  for (const [method, at, body] of [["POST", "/api/orders/o0/payments", { amount: 20, method: "cash" }], ["PUT", "/api/orders/o0", { notes: "blue" }]] as const) {
    await tell({ seed: { ...SHOP, "orders/o0": OLDER }, refuseSaves: 1 }); // the first look at such an order tidies it, and this time that isn't taken
    await ask(method, at, body);
    const { payments, ...order } = await saved("orders/o0");
    const kept = ["depositAmount", "depositPaid", "remainingBalance"].filter((field) => field in order);
    check(payments?.[0]?.amount === 50 && !kept.length, `${method} ${at}: an older order keeps its ${kept.join(", ")} beside ${JSON.stringify(payments)}`);
  }

  // ---- A photo that was taken off a recipe is gone ----
  const onlyNavy = { name: "Chelsea", variationPhotos: { Navy: PHOTO } };
  for (const [method, at, body] of [["PUT", "/api/recipes/r1", onlyNavy], ["POST", "/api/db/sync", { collection: "recipes", id: "r1", data: onlyNavy }]] as const) {
    await tell({ seed: SHOP });
    await ask(method, at, body);
    const photos = Object.keys((await saved("recipes/r1")).variationPhotos);
    check(photos.join() === "Navy", `${at}: a photo that was taken off a recipe comes back (${photos.join(" and ")})`);
  }

  // ---- What goes along with a save ----
  const after = async (name: string, at: string) => {
    await tell({ seed: SHOP });
    await make(SAVES.find(([each]) => each === name)!);
    return (await saved(at)) || {};
  };
  check((await after("make a quote an order", "quotes/q1")).status === "accepted", "a quote that became an order is still open");

  // A quote becomes one order, also when it is pressed twice or two devices do it at once
  {
    const become = (id: string) => ask("POST", `/api/quotes/${id}/convert-to-order`, { depositDue: 40 });
    const newOrders = async () => (await paths("orders")).filter((at) => !(at in SHOP));
    await tell({ seed: SHOP });
    const [first, second] = [await become("q1"), await become("q1")];
    check(saidYes(second) && (await newOrders()).length === 1, `a quote that is turned into an order twice makes ${(await newOrders()).join(" and ")}`);
    check(second.body.order?.id === first.body.order.id && second.body.quote?.convertedOrderId === first.body.order.id, `the second press is answered with ${second.body.order?.id}`);
    await tell({ seed: SHOP });
    await tell({ meanwhile: { "quotes/q1": { ...SHOP["quotes/q1"], status: "accepted", convertedOrderId: "o1" } } });
    const beaten = await become("q1");
    check(beaten.body.order?.id === "o1" && !(await newOrders()).length, `a quote that another device turned into an order meanwhile makes ${(await newOrders()).join(" and ")}, and is answered with ${beaten.body.order?.id}`);
    await tell({ seed: SHOP });
    await tell({ meanwhile: { "quotes/q1": { ...SHOP["quotes/q1"], status: "accepted", convertedOrderId: "deleted_since" } } });
    const other = await become("q1");
    check((await newOrders()).length === 1 && other.body.order?.id !== "deleted_since", `a quote whose order another device made and deleted meanwhile is answered with ${other.body.order?.id}`);
    await tell({ seed: SHOP });
    await tell({ squareRefuses: 500 });
    const anew = await become("q0"); // its order was deleted
    await tell({ squareRefuses: false });
    check((await newOrders()).length === 1 && (await saved("quotes/q0")).convertedOrderId === anew.body.order?.id, "a quote whose order was deleted can't become one again");
    // When Square makes no deposit link there is none, and none is made up: that one led to the home page
    const links = (kept: any) => [kept.depositPaymentLinkUrl, kept.balancePaymentLinkUrl, kept.depositLinkUrl].filter(Boolean);
    check(!anew.body.depositLinkUrl && !links(anew.body.order).length && !links(await saved("quotes/q0")).length, `a deposit link that Square didn't make: ${anew.body.depositLinkUrl}`);
    check(!anew.body.order.balanceLinkAmount, `no link, but it is said to be for ${anew.body.order.balanceLinkAmount}`);
    const history = JSON.stringify(anew.body.order.activityLog);
    check(history.includes("from quote #Q0") && !/link/i.test(history), `the new order's history: ${history}`);
  }
  check((await after("the price builder", "settings/general")).laborRate === 20, "the settings go on with the price builder's old rate");
  check((await after("a customer waits for a variation", "waitlists/new_1")).stepId === "s1", "the waitlist doesn't say which step it is about");
  const synced = await after("the general save: an order", "orders/o1");
  check(synced.total === 140 && synced.activityLog.some((entry: any) => entry.id === "log1"), "the general save of an order loses its total or its log");
  for (const percent of [0, 150, "half"]) {
    await tell({ seed: { ...SHOP, "settings/general": { depositPercent: percent } } });
    const { depositPercent } = (await ask("GET", "/api/db/state")).body.data.appSettings;
    check(depositPercent === 50, `a deposit of ${percent}% that can't be right is taken for ${depositPercent}%, not for the usual half`);
  }

  // ---- A leather bag keeps what its form doesn't know: who is paying, which order it went to, and what it cost ----
  const BELGRAVE = SHOP["leatherPieces/lp-belgrave"] as Record<string, unknown>;
  const saveBelgrave = async (there: object, typed: object) => {
    await tell({ seed: { ...SHOP, "leatherPieces/lp-belgrave": { ...BELGRAVE, ...there } } });
    await ask("POST", "/api/leather-pieces", { id: "lp-belgrave", name: "Belgrave 25", colour: "Orange", price: 310, photos: [PHOTO], visible: true, ...typed });
    return saved("leatherPieces/lp-belgrave");
  };
  const onFile = { checkoutHold: SOMEONE_PAYS, preorder: true, preorderReady: "2099-02-01" };
  // The page was opened before the bag was sold, and goes on showing it as available
  const belgrave = await saveBelgrave(onFile, { status: "available", statusSeen: "available" });
  for (const [field, value] of Object.entries({ ...BELGRAVE, ...onFile, price: 310 })) {
    check(alike(belgrave[field]) === alike(value), `saving a leather bag turns its ${field} into ${JSON.stringify(belgrave[field])}`);
  }
  check((await saveBelgrave({}, { status: "available", statusSeen: "sold-out" })).status === "available", "a leather bag can't be put back on sale");

  // ---- Signing up again keeps the name and the first day ----
  await tell({ seed: SHOP });
  const signUp = (body: unknown) => askAsCustomer("POST", "/api/public/leather-signup", body);
  await signUp({ ...BEA, interests: ["custom"] });
  const [bea] = (await paths("leatherSignups")).filter((at) => !(at in SHOP));
  const joined = await saved(bea);
  await signUp({ email: BEA.email, interests: ["ready-made"] });
  const twice = await saved(bea);
  check((await paths("leatherSignups")).length === 2, "signing up again makes a second sign-up");
  check([twice.name, twice.email, twice.createdAt, String(twice.interests)].join() === [BEA.name, BEA.email, joined.createdAt, "ready-made"].join(), `signing up again: ${JSON.stringify(twice)}`);
  await tell({ refuseReads: true });
  await signUp({ email: BEA.email, interests: ["custom"] });
  await tell({ refuseReads: false });
  check((await saved(bea)).name === BEA.name, "signing up again while nothing can be read starts all over");

  // ---- What customers got while something couldn't be read isn't kept for the next one ----
  await readsLast(SHOP);
  const open = await visited();
  await readsLast({});
  await looksAgain();
  await tell({ seed: SHOP });
  await outage();
  const late = different(open, await visited());
  check(!late.length, `after an outage the next customer doesn't get ${late.join(", ")}`);

  // ---- A deleted bag leaves nothing behind that the shop would still show ----
  await tell({ seed: SHOP });
  await ask("DELETE", "/api/ready-made/navy");
  const left = (await Promise.all(["materials", "bags", "ready_made_items", "readyMadeItems"].map(paths))).flat().filter((at) => at.endsWith("/navy"));
  check(!left.length, `a deleted bag is still in ${left.join(", ")}`);

  // ---- What can't be looked up is not "not found", and not "no" ----
  const LOOKED_UP: Save[] = [
    ["a customer's order page", "GET", "/api/public/orders/o1", undefined, ""],
    ["the page of an order that is kept under another name than its number", "GET", "/api/public/orders/doc9", undefined, ""],
    ["a review of an order", "POST", "/api/public/reviews", { orderId: "o9", rating: 5, firstName: "Cleo", text: "The stitching is lovely." }, ""],
    ["a customer's discount code", "POST", "/api/discounts/check", { code: "HELLO", kind: "ready", subtotal: 100 }, ""],
    ["a message to an order", "POST", "/api/orders/o1/messages", { type: "quote", recipient: "Ana", subject: "Hi" }, ""],
    ["a payment", "POST", "/api/orders/o1/payments", { amount: 20, method: "cash" }, ""]
  ];
  for (const look of LOOKED_UP) {
    await tell({ seed: SHOP });
    const found = await make(look);
    for (const [when, refuseReads] of troubles(await tell({ looks: true }))) {
      await readsLast({});
      await tell({ seed: SHOP, refuseReads });
      const reply = await make(look);
      check(reply.status === 500 || (refuseReads !== true && alike(reply) === alike(found)), `${look[0]}, ${when}: answered with ${reply.status} ${JSON.stringify(reply.body).slice(0, 120)}`);
    }
  }
  await tell({ seed: SHOP, refuseReads: "review_orders" });
  const second = await askAsCustomer("POST", "/api/public/reviews", { orderId: "o8", rating: 5, firstName: "Dee", text: "The stitching is lovely." });
  check(second.status === 500 && (await paths("reviews")).every((at) => at in SHOP), `a second review of the same order was taken (${second.status})`);
  // An order number that nothing can be kept under is still "not found".
  await tell({ seed: SHOP });
  check((await askAsCustomer("GET", "/api/public/orders/a%2Fb")).status === 404, "an order number with a slash in it is an error");
  check((await askAsCustomer("GET", "/api/public/review-eligibility/%20")).status === 404, "an empty order number is an error");

  // ---- Nobody is charged while the bag, the code or the prices can't be looked up, or for a bag that isn't there for them ----
  const card = { sourceId: "made-up", deliveryMethod: "pickup", customerName: BEA.name, customerEmail: BEA.email, discountCode: "HELLO" };
  type Fields = Record<string, unknown>;
  const forBag = (typed: Fields) => ({ ...card, bagId: "navy", ...typed });
  const madeToOrder = (typed: Fields) => ({ sourceId: "made-up", commissionOrder: { ...card, baseModel: "Chelsea", yarnId: "yarn", ...typed } });
  const CHECKOUTS: Array<[what: string, at: string, body: (typed: Fields) => unknown, looksUp: string[], keepsTheBag?: true]> = [
    ["buying a bag", "/api/ready-made/checkout", forBag, ["materials", "discountCodes"], true],
    ["paying for a bag on Square's page", "/api/ready-made/checkout-session", forBag, ["materials", "discountCodes"], true],
    ["ordering a bag again", "/api/ready-made/remake-checkout", forBag, ["materials", "discountCodes"]],
    ["a custom order", "/api/commission/checkout", madeToOrder, ["recipes", "materials", "commissionSteps", "discountCodes", "settings"]]
  ];
  for (const [what, at, body, looksUp, keepsTheBag] of CHECKOUTS) {
    const pay = async (trouble: Record<string, unknown>, typed: Fields = {}) => {
      await tell({ seed: SHOP, ...trouble });
      const reply = await askAsCustomer("POST", at, body(typed));
      const [looks, asks]: [number, any[]] = [await tell({ looks: true }), await tell({ squareAsked: true })];
      return { reply, looks, asked: asks.length, charge: alike(asks.map((ask) => [ask.body.amount_money, ask.body.order?.line_items, ask.body.order?.discounts])) };
    };
    const through = await pay({});
    check(saidYes(through.reply) && through.asked === 1, `${what} doesn't go through (${through.reply.status} ${JSON.stringify(through.reply.body).slice(0, 200)})`);
    const broken: Array<[string, Record<string, unknown>]> = [
      ...looksUp.map((part): [string, Record<string, unknown>] => [`when ${part} can't be read`, { refuseReads: part }]),
      ...troubles(through.looks).map(([when, refuseReads]): [string, Record<string, unknown>] => [when, { refuseReads }]),
      ...(keepsTheBag ? [["when the bag can't be kept for them", { refuseSaves: true }] as [string, Record<string, unknown>]] : [])
    ];
    for (const [when, trouble] of broken) {
      const { reply, asked, charge } = await pay(trouble);
      // This one look was about something else: the customer pays what they always pay
      if (typeof trouble.refuseReads === "number" && charge === through.charge) continue;
      check(!asked && reply.status >= 500, `${what}, ${when}: ${asked ? "goes to Square all the same" : `answered with ${reply.status}`}`);
      check(isPlain(reply.body.error), `${what}, ${when}: a customer reads "${reply.body.error}"`);
      check(!(await saved("materials/navy")).checkoutHold, `${what}, ${when}: the bag stays on hold`);
    }

    // What the customer or somebody else did is told as it is
    const inBetween = (navy: unknown) => ({ put: { "materials/navy": navy } });
    const REASONS: Array<[when: string, trouble: Record<string, unknown>, typed: Fields, status: number]> = [
      ["with a code that can't be used", {}, { discountCode: "OLD" }, 400],
      ...(body === forBag ? [["with a bag number that can't be one", {}, { bagId: "na/vy" }, 409] as [string, Fields, Fields, number]] : []),
      ...(keepsTheBag
        ? ([
            ["for a bag that is deleted in between", inBetween(null), {}, 409],
            ["for a bag that somebody else buys in between", inBetween({ ...NAVY, stock: 0, Current_Stock: 0 }), {}, 409],
            ["for a bag that somebody else is paying for", inBetween({ ...NAVY, checkoutHold: SOMEONE_PAYS }), {}, 409]
          ] as Array<[string, Fields, Fields, number]>)
        : [])
    ];
    for (const [when, trouble, typed, status] of REASONS) {
      const { reply, asked } = await pay(trouble, typed);
      check(!asked && reply.status === status, `${what}, ${when}: ${asked ? "goes to Square all the same" : `answered with ${reply.status} instead of ${status}`}`);
      check(isPlain(reply.body.error) && !/right now/.test(reply.body.error), `${what}, ${when}: a customer reads "${reply.body.error}"`);
      check([undefined, "someone"].includes((await saved("materials/navy"))?.checkoutHold?.sessionId), `${what}, ${when}: the bag stays on hold`);
    }
  }
  // The price preview goes on with what was read last.
  await readsLast(SHOP);
  const preview = () => askAsCustomer("POST", "/api/commission/calculate", { baseModel: "Chelsea", yarnId: "yarn" });
  const price = await preview();
  await tell({ refuseReads: true });
  const priceInOutage = await preview();
  check(saidYes(price) && price.body.data.finalOrderTotal === 140, `a custom Chelsea costs ${price.body.data?.finalOrderTotal}`);
  check(alike(priceInOutage) === alike(price), `the price preview, when nothing can be read: ${JSON.stringify(priceInOutage.body).slice(0, 160)}`);

  // ---- A pay link is only made for a sale that is saved ----
  const payLink = { cartItems: [{ item: { id: "navy", name: "Chelsea in Navy", price: 140 }, quantity: 1 }], totalAmount: 140, customerDetails: BEA };
  const linkFor = async (trouble: Record<string, unknown>) => {
    await tell({ seed: SHOP, ...trouble });
    const reply = await ask("POST", "/api/square/create-payment-link", payLink);
    const sale = (await paths("orders")).find((at) => !(at in SHOP));
    return { reply, sale: sale && (await saved(sale)), asked: (await tell({ squareAsked: true })).length };
  };
  const refused = await linkFor({ refuseSaves: true });
  check(refused.reply.status === 500 && !refused.asked, `a pay link was made for a sale that isn't saved (${refused.reply.status})`);
  check(isPlain(refused.reply.body.error), `the seller reads "${refused.reply.body.error}" when no pay link was made`);
  const linked = await linkFor({});
  check(saidYes(linked.reply) && Boolean(linked.sale?.checkoutUrl) && linked.sale.checkoutUrl === linked.reply.body.url, "a pay link is kept with its sale");
  const half = await linkFor({ refuseSaves: true, afterTaking: 1 });
  check(saidYes(half.reply) && Boolean(half.sale), "a pay link that is made is given, also when it can't be kept with its sale");

  assert.deepStrictEqual(wrong, []);
}

run()
  .then(
    () => console.log(`Honest saves: all checks passed (${SAVES.length} saves, ${LISTS.length} lists).`),
    (error) => {
      console.error(error);
      console.error(`--- the end of the server's own log ---\n${log()}`);
      process.exitCode = 1;
    }
  )
  .finally(stop);
