/**
 * Backups (admin, Settings). A backup holds everything the shop keeps, or there is none. It stays what it was on its
 * date, and those of the last two weeks can be downloaded.
 *
 * Run: npm run test:backups
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { isBackupDue, listBackups, makeBackup, readBackup } from "../server/backups";
import { memoryDb } from "./memoryDb";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const START = Date.parse("2026-12-23T18:00:00.000Z");
let now = START;
Date.now = () => now;

/** Takes out what may never leave the server: a password, and like the real one every name that starts with "_". */
const clean = (value: any): any => {
  if (Array.isArray(value)) return value.map(clean);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "adminPin" && !key.startsWith("_")).map(([key, inside]) => [key, clean(inside)]));
};
const RECORDS = {
  orders: { o1: { customerName: "Ana", items: [{ id: "navy", quantity: 1 }], note: null }, doc9: { id: "o9", customerName: "Cleo" } },
  leatherHolds: { hold_1: { bagId: "lp-1", deposit: 150 } },
  discountCodes: { HELLO: { code: "HELLO", uses: 3 } },
  Donations: { e8: { amount: 80 } },
  settings: { general: { depositPercent: 40 } }
};
/** A shop with these records, and what isn't for a backup: who is signed in, what was emailed, a password, the copies of photos. */
const shop = (more: Record<string, any> = {}) => {
  now = START;
  const kept = Object.entries(RECORDS).flatMap(([list, records]) => Object.entries(records).map(([id, record]) => [`${list}/${id}`, record]));
  return memoryDb({
    ...Object.fromEntries(kept),
    "settings/general": { depositPercent: 40, adminPin: "made-up" },
    "admin_sessions/s1": { token: "made-up" }, "email_payment_locks/p1": { at: 1 }, "email_rate_limits/a": { sent: 1 },
    "photoCopies/v1%2Fnavy.jpg": { type: "image/webp", copiedAt: "2026-12-23T10:00:00.000Z" },
    ...more
  });
};
type Shop = ReturnType<typeof shop>;
const contentOf = async ({ db }: Shop, id: string) => JSON.parse((await readBackup(db, id)) || "null");
const idsOf = async ({ db }: Shop) => (await listBackups(db)).map((backup) => backup.id);
const pathsOf = ({ paths }: Shop) => paths().filter((path) => path.startsWith("backup"));

// ---- It holds every record of every list by its own name, and no sign-in or password ----
const crochet = shop();
const first = await makeBackup(crochet.db, clean);
assert.deepEqual(await contentOf(crochet, first.id), { createdAt: "2026-12-23T18:00:00.000Z", records: RECORDS });
assert.deepEqual(await listBackups(crochet.db), [first], "the list says the same as the backup itself");
assert.equal(first.createdAt, "2026-12-23T18:00:00.000Z");
assert.equal(first.sizeBytes, Buffer.byteLength((await readBackup(crochet.db, first.id)) || ""), "its size is that of the file");

// ---- It stays what it was on its date ----
await crochet.db.collection("orders").doc("o1").delete();
now += HOUR;
const second = await makeBackup(crochet.db, clean);
assert.deepEqual((await contentOf(crochet, first.id)).records, RECORDS, "an earlier one keeps what was deleted since");
assert.deepEqual((await contentOf(crochet, second.id)).records, { ...RECORDS, orders: { doc9: RECORDS.orders.doc9 } }, "no backup holds another");
assert.deepEqual(await idsOf(crochet), [second.id, first.id], "the newest comes first");

// ---- One that isn't there is said to be gone. Nothing takes its place ----
for (const id of ["backup_1", "", "a/b", "../orders/doc9", "backup-2026-12-01T10-00-00-000Z.json"]) {
  assert.equal(await readBackup(crochet.db, id), null, `there is no backup "${id}"`);
}
await crochet.db.collection("backupPieces").doc(`${first.id}_0`).delete();
assert.equal(await readBackup(crochet.db, first.id), null, "nor is one that lost a part");
assert.equal((await idsOf(crochet)).length, 2, "looking for one makes none");

// ---- When a single list can't be read there is no backup ----
const whole = shop();
await makeBackup(whole.db, clean);
for (let nth = 1; nth <= whole.looks(); nth++) {
  const unreadable = shop();
  unreadable.refuseReads(nth);
  await assert.rejects(makeBackup(unreadable.db, clean), `look ${nth} fails, and a backup is made without it`);
  assert.deepEqual(pathsOf(unreadable), []);
}

// ---- A big one is kept in pieces that the database takes, all of them or none ----
const text = (size: number) => randomBytes(size).toString("base64").slice(0, size);
const big = shop({ "reviews/long": { text: text(1_000_000) }, "reviews/longer": { text: text(1_040_000) } });
big.refuseSaves(true);
await assert.rejects(makeBackup(big.db, clean), "a backup that isn't kept is said to be made");
assert.deepEqual(pathsOf(big), [], "one that couldn't be kept leaves nothing behind");
big.refuseSaves(false);
const large = await makeBackup(big.db, clean);
assert.equal(big.taken(), 1, "it is saved at once");
assert.ok(pathsOf(big).length > 2, `more than one piece: ${pathsOf(big)}`);
assert.deepEqual((await contentOf(big, large.id)).records.reviews.longer, big.saved("reviews/longer"));

const lostPiece = big.db.collection("backupPieces").doc(`${large.id}_1`);
const itsBytes = (await lostPiece.get()).data()!;
await lostPiece.delete();
assert.ok((await readBackup(big.db, large.id)) === null, "a part of a backup isn't handed out as a backup");
await lostPiece.set(itsBytes);

// ---- Two weeks later it goes, with all its pieces, once there is a newer one ----
now += 13 * DAY;
const later = await makeBackup(big.db, clean);
assert.deepEqual(await idsOf(big), [later.id, large.id]);
now += 2 * DAY;
big.refuseSaves(true);
await assert.rejects(makeBackup(big.db, clean));
big.refuseSaves(false);
assert.ok(await readBackup(big.db, large.id), "an old one stays while no newer one can be made");
const newest = await makeBackup(big.db, clean);
assert.deepEqual(await idsOf(big), [newest.id, later.id]);
assert.deepEqual(pathsOf(big).filter((path) => path.includes(large.id)), []);

// ---- What earlier versions of the shop wrote down about their files ----
const OLDER = { filename: "backup-2026-11-01.json", createdAt: "2026-11-01T10:00:00.000Z", ordersCount: 3 };
const older = shop({ "backups/backup-2026-11-01": OLDER });
assert.deepEqual(await listBackups(older.db), [], "isn't a backup");
assert.equal(await readBackup(older.db, "backup-2026-11-01"), null, "and has no file to give");
await makeBackup(older.db, clean);
assert.deepEqual(older.saved("backups/backup-2026-11-01"), OLDER, "and is left alone");

// ---- Once a day by itself ----
const daily = shop();
const after = async (hours: number) => {
  now = START + hours * HOUR;
  if (await isBackupDue(daily.db)) await makeBackup(daily.db, clean);
  return (await idsOf(daily)).length;
};
assert.deepEqual([await after(0), await after(1), await after(23.9), await after(24), await after(25), await after(49)], [1, 1, 1, 2, 2, 3]);
daily.refuseReads("backups");
await assert.rejects(isBackupDue(daily.db), "when the backups can't be read, it can't tell whether one is due");

// ---- A moment in the database's own form reads like every other ----
const at = Timestamp.fromDate(new Date("2026-12-01T10:00:00.000Z"));
const { db } = shop();
db.listCollections = async () => [{ id: "orders", get: async () => ({ docs: [{ id: "o1", data: () => ({ at, lines: [{ at }], none: null }) }] }) }];
const { id } = await makeBackup(db, clean);
assert.deepEqual(JSON.parse((await readBackup(db, id)) || "").records, {
  orders: { o1: { at: "2026-12-01T10:00:00.000Z", lines: [{ at: "2026-12-01T10:00:00.000Z" }], none: null } }
});

console.log("backup checks passed");
