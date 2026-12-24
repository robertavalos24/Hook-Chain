/**
 * The studio's "Markets & pop-ups" screen: when a market is, how its dates read,
 * and where sales are counted. Pure rules only; no server and no database.
 */
import assert from "node:assert";
import {
  toPublicMarkets,
  marketTiming,
  formatStudioMarketDates,
  formatStudioMarketTimes,
  sortStudioMarkets,
  marketWebsiteState,
  pickRegisterMarket
} from "../src/lib/publicMarkets";
import { dallasDay } from "../src/lib/dallasDay";
import { summarizeSalesByPlace } from "../src/lib/marketSales";
import { placeInWords, salePlace, soldInPerson } from "../src/lib/salePlace";

const TODAY = "2026-12-22";

// "Today" is the date in Dallas. At 8:30 in the evening there, the date elsewhere is already tomorrow.
assert.strictEqual(dallasDay("2026-12-23T02:30:00Z"), "2026-12-22", "a market added in the evening is dated today, not tomorrow");

// When a market is. The date decides, as it does on the public "Find us" page.
assert.strictEqual(
  marketTiming({ status: "upcoming", startDate: "2026-11-14", endDate: "2026-11-14" }, TODAY),
  "past",
  "a market whose last day has gone is past, even if nobody marked it as done"
);
assert.strictEqual(marketTiming({ status: "confirmed", startDate: TODAY }, TODAY), "now", "a market dated today is on now");
assert.strictEqual(
  marketTiming({ status: "upcoming", startDate: "2026-12-20", endDate: "2026-12-23" }, TODAY),
  "now",
  "the middle of a market that runs over several days is on now"
);
assert.strictEqual(marketTiming({ status: "active", startDate: "2027-01-16" }, TODAY), "upcoming", "a later date is still to come");
assert.strictEqual(marketTiming({ status: "completed", startDate: "2027-01-16" }, TODAY), "past", "a market marked as done is past");
assert.strictEqual(marketTiming({ status: "past" }, TODAY), "past", "the older wording for done counts too");
assert.strictEqual(marketTiming({ status: "upcoming" }, TODAY), "upcoming", "no date yet: still to come");
assert.strictEqual(marketTiming({ status: "active" }, TODAY), "now", "no date, but marked as on now");
assert.strictEqual(marketTiming({ status: "upcoming", startDate: "soon" }, TODAY), "upcoming", "a date that is not a date is treated as no date");
assert.strictEqual(
  marketTiming({ status: "upcoming", startDate: "2026-12-20", endDate: "2026-12-01" }, TODAY),
  "past",
  "an end date before the start date is ignored, as on the public page"
);
assert.strictEqual(
  marketTiming({ status: "upcoming", startDate: "2027-01-10", endDate: "2026-12-01" }, TODAY),
  "upcoming",
  "a mistyped end date does not turn a market that is still to come into a past one"
);
assert.strictEqual(
  marketTiming({ status: "upcoming", startDate: TODAY, endDate: "2026-12-01" }, TODAY),
  "now",
  "a mistyped end date does not hide a market that is on today"
);

// The studio's list and the public page never disagree: nothing the website lists is shown as past.
const samples = [
  { id: "a", name: "A", status: "upcoming", startDate: "2026-11-14" },
  { id: "b", name: "B", status: "confirmed", startDate: TODAY },
  { id: "c", name: "C", status: "active", startDate: "2027-01-16" },
  { id: "d", name: "D", status: "completed", startDate: "2027-01-16" },
  { id: "e", name: "E", status: "upcoming", startDate: "2026-12-20", endDate: "2026-12-23" },
  { id: "f", name: "F", status: "upcoming" }
];
for (const m of samples) {
  const listed = toPublicMarkets([m], TODAY).length === 1;
  if (listed) assert.notStrictEqual(marketTiming(m, TODAY), "past", `market ${m.id} is on the website, so it is not past`);
  if (marketTiming(m, TODAY) === "past") assert.ok(!listed, `market ${m.id} is past, so the website does not list it`);
}

// How a market's dates read in the studio's list: in words, with the year only when it is not this year.
assert.strictEqual(formatStudioMarketDates({ startDate: "2026-12-26", endDate: "2026-12-26" }, TODAY), "Saturday, December 26");
assert.strictEqual(formatStudioMarketDates({ startDate: "2026-12-26" }, TODAY), "Saturday, December 26", "no end date means one day");
assert.strictEqual(formatStudioMarketDates({ startDate: "2025-11-15" }, TODAY), "Saturday, November 15, 2025", "an older market shows its year");
assert.strictEqual(formatStudioMarketDates({ startDate: "2027-03-13", endDate: "2027-03-14" }, TODAY), "Sat to Sun, March 13 to 14, 2027");
assert.strictEqual(formatStudioMarketDates({ startDate: "" }, TODAY), "", "no date gives no text, so the screen can say so itself");
assert.strictEqual(formatStudioMarketDates({ startDate: "next spring" }, TODAY), "", "a date that is not a date gives no text");
assert.ok(!/\d{4}-\d{2}-\d{2}/.test(formatStudioMarketDates({ startDate: "2026-12-26" }, TODAY)), "never the raw stored date");

// Opening hours in the studio's list. A missing time is never filled in with a made-up one.
assert.strictEqual(formatStudioMarketTimes({ startTime: "10:00 AM", endTime: "4:00 PM" }), "10:00 AM to 4:00 PM");
assert.strictEqual(formatStudioMarketTimes({ endTime: "9:00 PM" }), "Until 9:00 PM", "only a closing time");
assert.strictEqual(formatStudioMarketTimes({ startTime: " 6:00 PM " }), "From 6:00 PM", "only an opening time");
assert.strictEqual(formatStudioMarketTimes({ startTime: "", endTime: "  " }), "", "no times, no text");
assert.strictEqual(formatStudioMarketTimes({}), "");

// The order of the studio's list: what is on now, then what is next (soonest first, no date last),
// then what is over (the latest first).
const unsorted = [
  { id: "old1", name: "Old one", status: "upcoming", startDate: "2026-10-03" },
  { id: "next2", name: "Later", status: "upcoming", startDate: "2027-02-06" },
  { id: "nodate", name: "No date", status: "upcoming" },
  { id: "now", name: "Today", status: "confirmed", startDate: TODAY },
  { id: "next1", name: "Sooner", status: "upcoming", startDate: "2027-01-09" },
  { id: "old2", name: "Latest old", status: "completed", startDate: "2026-12-05" }
];
assert.deepStrictEqual(
  sortStudioMarkets(unsorted, TODAY).map((m) => m.id),
  ["now", "next1", "next2", "nodate", "old2", "old1"]
);
assert.strictEqual(unsorted[0].id, "old1", "the list that was given is left as it was");
assert.deepStrictEqual(sortStudioMarkets(undefined as any, TODAY), [], "a missing list is an empty list");
const sameDay = [
  { id: "b", name: "Bishop Arts", status: "upcoming", startDate: "2027-01-09" },
  { id: "a", name: "Alamo Club", status: "upcoming", startDate: "2027-01-09" }
];
assert.deepStrictEqual(sortStudioMarkets(sameDay, TODAY).map((m) => m.id), ["a", "b"], "two markets on the same day go by name");

// Whether the website lists a market, and when it does not, why.
assert.strictEqual(marketWebsiteState({ name: "A", status: "upcoming", startDate: "2027-01-09" }, TODAY), "listed");
assert.strictEqual(marketWebsiteState({ name: "A", status: "confirmed", startDate: TODAY }, TODAY), "listed", "listed on the day itself");
assert.strictEqual(marketWebsiteState({ name: "A", status: "upcoming", startDate: "2027-01-09", hideFromSite: true }, TODAY), "hidden");
assert.strictEqual(marketWebsiteState({ name: "A", status: "upcoming" }, TODAY), "no-date");
assert.strictEqual(marketWebsiteState({ name: "A", status: "active" }, TODAY), "no-date", "marked as on now, but with no date the website cannot list it");
assert.strictEqual(marketWebsiteState({ name: "A", status: "upcoming", startDate: "2026-11-14" }, TODAY), "over");
assert.strictEqual(marketWebsiteState({ name: "A", status: "completed", startDate: "2027-01-09" }, TODAY), "over", "ended early");
assert.strictEqual(marketWebsiteState({ name: "A", status: "upcoming", startDate: "2026-11-14", hideFromSite: true }, TODAY), "over", "over comes before hidden");
for (const m of [...samples, ...unsorted, { id: "h", name: "H", status: "upcoming", startDate: "2027-01-09", hideFromSite: true }]) {
  assert.strictEqual(
    marketWebsiteState(m, TODAY) === "listed",
    toPublicMarkets([m], TODAY).length === 1,
    `market ${m.id}: the studio's note and the website's own list agree`
  );
}

// The market the register starts on: today's, else the next one, never an old one while a newer one exists.
assert.strictEqual(pickRegisterMarket(unsorted, TODAY)?.id, "now", "today's market first");
assert.strictEqual(pickRegisterMarket(unsorted.filter((m) => m.id !== "now"), TODAY)?.id, "next1", "then the next one coming up");
assert.strictEqual(
  pickRegisterMarket([unsorted[0], unsorted[5]], TODAY)?.id,
  "old2",
  "with only finished markets, the one that finished last"
);
assert.strictEqual(pickRegisterMarket([], TODAY), null, "no markets, nothing to pick");
assert.strictEqual(
  pickRegisterMarket(unsorted, TODAY, "next2")?.id,
  "next2",
  "a market that was asked for (the register was opened from its card) wins"
);
assert.strictEqual(pickRegisterMarket(unsorted, TODAY, "gone")?.id, "now", "a market that was asked for but no longer exists is ignored");
console.log("market timing and date checks passed");

// Where a sale was made. The register stores a place name for a studio sale too; that is not a market.
assert.strictEqual(salePlace({ origin: "Market_POS", marketId: "mkt_1", marketName: "Oak Lawn Pop-Up" }), "market");
assert.strictEqual(salePlace({ marketName: "Quarterly Market" }), "market", "an older sale that only has the market's name");
assert.strictEqual(
  salePlace({ origin: "Studio_In_Person", marketId: null, marketName: "Dallas Atelier Studio (In-Person)" }),
  "studio",
  "a sale rung up at the studio is not a market sale"
);
assert.strictEqual(salePlace({ marketId: "studio-in-person" }), "studio");
assert.strictEqual(salePlace({ marketName: "Dallas Atelier Studio Direct (In-Person)" }), "studio", "the older stored wording too");
assert.strictEqual(salePlace({ source: "boutique", total: 95 }), "online");
assert.strictEqual(salePlace({}), "online");

// A pay link opened on the register is a sale there once it's paid. One that was sent to somebody isn't.
const opened = { origin: "Remote_Invoice", status: "Pending_Payment", totalAmount: 95, inPerson: true, marketId: "mkt_1", marketName: "Oak Lawn Pop-Up" };
const payments = [{ id: "p1", amount: 95, method: "square", type: "balance" }];
assert.deepStrictEqual([salePlace(opened), soldInPerson(opened)], ["online", false], "a link nobody has paid yet isn't a sale at the market");
assert.deepStrictEqual([salePlace({ ...opened, payments }), soldInPerson({ ...opened, payments })], ["market", true]);
assert.deepStrictEqual([salePlace({ ...opened, inPerson: undefined, payments }), soldInPerson({ ...opened, inPerson: undefined, payments })], ["online", false]);
const depositThere = { ...opened, payments, orderType: "Bespoke Commission Deposit" };
assert.deepStrictEqual([salePlace(depositThere), soldInPerson(depositThere)], ["market", false], "a deposit was taken there, but the bag still has to be made");
assert.deepStrictEqual([soldInPerson({ origin: "Market_POS" }), soldInPerson({ origin: "Studio_In_Person" }), soldInPerson({ source: "boutique", total: 95 }), soldInPerson({})], [true, true, false, false]);
assert.deepStrictEqual([soldInPerson({ origin: "Square", inPerson: true, total: 45, amountPaid: 45 }), soldInPerson(null)], [true, false], "taken in the Square app alone");

// The place as a customer reads it, after "at".
assert.deepStrictEqual(
  [
    placeInWords({ origin: "Market_POS", marketId: "mkt_1", marketName: " Oak Lawn Pop-Up " }),
    placeInWords({ origin: "Studio_In_Person", marketName: "Dallas Atelier Studio (In-Person)" }),
    placeInWords({ origin: "Market_POS", marketId: "market-local", marketName: "Dallas Atelier Market" }),
    placeInWords({ origin: "Market_POS", marketId: "market-local", marketName: "Deep Ellum" }),
    placeInWords({ origin: "Market_POS", marketId: "mkt_1" }),
    placeInWords({ source: "boutique" }),
    placeInWords(opened)
  ],
  ["Oak Lawn Pop-Up", "our Dallas studio", "", "Deep Ellum", "", "", ""]
);

const orders = [
  { id: "m1", origin: "Market_POS", marketId: "mkt_1", marketName: "Oak Lawn Pop-Up", totalAmount: 120, items: [{ quantity: 2 }] },
  { id: "m2", origin: "Market_POS", marketId: "mkt_1", marketName: "Oak Lawn Pop-Up", totalAmount: 80, items: [{ quantity: 1 }] },
  { id: "m3", origin: "Market_POS", marketName: "Quarterly Market", totalAmount: 60 },
  { id: "m4", origin: "Market_POS", marketId: "mkt_7", totalAmount: 40, items: [{ quantity: 1 }] },
  { id: "s1", origin: "Studio_In_Person", marketId: null, marketName: "Dallas Atelier Studio (In-Person)", totalAmount: 95, items: [{ quantity: 1 }] },
  { id: "w1", total: 150, totalPrice: 150, status: "In Progress" },
  { id: "w2", customPrice: 110, status: "Deposit Paid" },
  { id: "d1", status: "Donated", totalAmount: 75, marketName: "Oak Lawn Pop-Up" }
];
const markets = [
  { id: "mkt_1", name: "Oak Lawn Pop-Up" },
  { id: "mkt_7", name: "Bishop Arts Fair" },
  { id: "mkt_9", name: "Quarterly Market" },
  { id: "mkt_none", name: "Never Sold There" },
  { id: "mkt_old", name: "Old Fair", bagsSold: 5, grossRevenue: 400 }
];
const sales = summarizeSalesByPlace(orders, markets);
assert.deepStrictEqual(sales.markets, { revenue: 300, bags: 5 }, "market sales: every sale rung up at a market, and nothing else");
assert.deepStrictEqual(sales.studio, { revenue: 95, bags: 1 }, "studio sales are counted on their own");
assert.deepStrictEqual(sales.online, { revenue: 260, bags: 2 }, "a website order that only stores 'total' still counts");
assert.strictEqual(sales.total, 655, "a bag that was given away is not a sale");
assert.strictEqual(sales.marketShare, 46, "share of everything sold that came from markets, as a whole percent");

assert.deepStrictEqual(sales.forMarket(markets[0]), { revenue: 200, bags: 3 }, "one market's sales, found by its id or its name");
assert.deepStrictEqual(sales.forMarket(markets[1]), { revenue: 40, bags: 1 }, "a sale that stored only the market's id");
assert.deepStrictEqual(sales.forMarket(markets[2]), { revenue: 60, bags: 1 }, "a sale that stored only the market's name");
assert.deepStrictEqual(sales.forMarket(markets[3]), { revenue: 0, bags: 0 });
assert.deepStrictEqual(sales.forMarket(markets[4]), { revenue: 400, bags: 5 }, "with no orders to count, the totals kept on the market itself are used");

assert.deepStrictEqual(sales.best, { place: "online", name: "", revenue: 260, bags: 2 }, "the place that sold the most");
const marketWins = summarizeSalesByPlace(orders.filter((o) => o.id !== "w1"), markets);
assert.deepStrictEqual(marketWins.best, { place: "market", name: "Oak Lawn Pop-Up", revenue: 200, bags: 3 }, "one market can be the best place");
const idOnly = summarizeSalesByPlace([orders[3]], markets);
assert.deepStrictEqual(idOnly.best, { place: "market", name: "Bishop Arts Fair", revenue: 40, bags: 1 }, "the market's name is looked up when the sale stored only its id");

const nothing = summarizeSalesByPlace([], markets);
assert.strictEqual(nothing.best, null, "no sales, no best place");
assert.strictEqual(nothing.marketShare, 0);
assert.strictEqual(summarizeSalesByPlace(undefined as any, undefined as any).total, 0, "missing lists are treated as empty");
console.log("market sales checks passed");
