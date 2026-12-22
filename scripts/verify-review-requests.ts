/**
 * Checks the review request list on the Reviews page. Run: npm run test:review-requests
 */
import assert from "assert";
import { buildReviewRequests } from "../src/lib/reviewRequests";

const day = (n: number) => new Date(2026, 11, n, 9).toISOString();
const done = { status: "Delivered", bagName: "Sam Clutch" };

const buyers = buildReviewRequests(
  [
    { ...done, id: "a1", customerName: "Maria Lopez", customerEmail: "Maria@example.com", deliveredAt: day(1), reviewRequestDispatchedAt: day(12) },
    { ...done, id: "a2", customerName: "Maria L", customerEmail: "maria@example.com", deliveredAt: day(15), bagName: "Chelsea" },
    { ...done, id: "a3", customerName: "maria  lopez", deliveredAt: day(2) },
    { ...done, id: "a1", customerName: "Maria Lopez", customerEmail: "maria@example.com", deliveredAt: day(1) },
    { ...done, id: "b", customerName: "Not Asked", customerEmail: "b@example.com", deliveredAt: day(20) },
    { ...done, id: "c", customerName: "By Modal", customerEmail: "c@example.com", deliveredAt: day(3), emailsSent: [{ kind: "thanks", at: day(9) }, { kind: "review", at: day(8) }] },
    { ...done, id: "d", customerName: "Old Flag", customerEmail: "d@example.com", deliveredAt: day(3), reviewRequestDispatched: true },
    { ...done, id: "e", orderId: "o-e", customerName: "Has Reviewed", customerEmail: "e@example.com", deliveredAt: day(3), reviewRequestDispatchedAt: day(5) },
    { ...done, id: "f", customerName: "Was Skipped", customerEmail: "f@example.com", deliveredAt: day(3), reviewReminderSkippedAt: day(4) },
    { ...done, id: "g", customerName: "Without Email", deliveredAt: day(3) },
    { ...done, id: "h1", customerName: "Sam Lee", customerEmail: "sam1@example.com", deliveredAt: day(3) },
    { ...done, id: "h2", customerName: "Sam Lee", customerEmail: "sam2@example.com", deliveredAt: day(3) },
    { ...done, id: "h3", customerName: "Sam Lee", deliveredAt: day(3) },
    { ...done, id: "w1", customerName: "Walk-in", deliveredAt: day(3) },
    { ...done, id: "w2", customerName: "Walk-in", deliveredAt: day(3) },
    { ...done, id: "x1", status: "Crocheting", customerName: "Still Making", customerEmail: "x@example.com" },
    { ...done, id: "x2", status: "Refunded", customerName: "Refunded", customerEmail: "y@example.com" },
    { ...done, id: "x3", customerName: "Donation", customerEmail: "z@example.com", isDonation: true },
  ],
  new Set(["o-e"])
);
const buyer = (id: string) => buyers.find((b) => b.bags.some((bag) => bag.id === id))!;

const maria = buyer("a1");
assert.deepStrictEqual(maria.bags.map((b) => [b.id, b.status]), [["a2", "not-sent"], ["a3", "no-email"], ["a1", "sent"]], "one buyer, each bag keeps its own status");
assert.strictEqual(maria.status, "sent", "one ask counts for the buyer");
assert.strictEqual(maria.sentAt!.toISOString(), day(12));

assert.strictEqual(buyer("b").status, "not-sent");
assert.strictEqual(buyer("c").status, "sent");
assert.strictEqual(buyer("c").sentAt!.toISOString(), day(8), "uses the review email's date, not another email's");
assert.strictEqual(buyer("d").status, "sent");
assert.strictEqual(buyer("d").sentAt, null);
assert.strictEqual(buyer("e").status, "reviewed");
assert.strictEqual(buyer("f").status, "skipped");
assert.strictEqual(buyer("g").status, "no-email");

assert.strictEqual(new Set(["h1", "h2", "h3"].map((id) => buyer(id).key)).size, 3, "an unclear name match is never merged");
assert.notStrictEqual(buyer("w1").key, buyer("w2").key, "walk-ins are different people");
for (const id of ["x1", "x2", "x3"]) assert.strictEqual(buyer(id), undefined, `${id} is not listed`);
assert.strictEqual(buyers[0].status, "not-sent", "buyers still to ask come first");

console.log("Review requests: ok");
