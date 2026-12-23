/**
 * Checks the crochet email sign-up: bad addresses, bots, signing up twice, and that a failed save is
 * never reported as saved. Run: npm run test:crochet-signups
 * Uses an in-memory database.
 */
import assert from "node:assert/strict";
import { listCrochetSignups, readCrochetSignup, saveCrochetSignup } from "../server/crochetSignups";

function memoryDb() {
  const store = new Map<string, any>();
  return {
    collection: (name: string) => ({
      doc: (id: string) => ({
        get: async () => ({ exists: store.has(`${name}/${id}`), data: () => store.get(`${name}/${id}`) }),
        set: async (data: any, options?: { merge?: boolean }) => {
          store.set(`${name}/${id}`, options?.merge ? { ...store.get(`${name}/${id}`), ...data } : { ...data });
        }
      }),
      get: async () => ({
        docs: [...store.entries()].filter(([path]) => path.startsWith(`${name}/`)).map(([, data]) => ({ data: () => data }))
      })
    })
  } as any;
}

async function run() {
  assert.deepEqual(readCrochetSignup({ email: " Ana@Example.com ", name: " Ana " }), { kind: "signup", email: "ana@example.com", name: "Ana" });
  for (const email of ["", "ana", "ana@example", "ana @example.com", `${"a".repeat(200)}@example.com`]) {
    assert.equal(readCrochetSignup({ email }).kind, "refused", `"${email.slice(0, 20)}" should be refused`);
  }
  assert.equal(readCrochetSignup(undefined).kind, "refused");
  assert.equal(readCrochetSignup({ email: "ana@example.com", website: "spam" }).kind, "ignored");

  const db = memoryDb();
  await saveCrochetSignup(db, { email: "ana@example.com", name: "Ana" });
  const [first] = await listCrochetSignups(db);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await saveCrochetSignup(db, { email: "ana@example.com", name: "" });
  await saveCrochetSignup(db, { email: "bea@example.com", name: "" });

  const list = await listCrochetSignups(db);
  assert.deepEqual(list.map((s) => s.email), ["bea@example.com", "ana@example.com"], "newest first, one record per address");
  assert.equal(list[1].name, "Ana", "signing up again without a name keeps the name");
  assert.equal(list[1].createdAt, first.createdAt, "signing up again keeps the first date");

  await assert.rejects(saveCrochetSignup(null, { email: "ana@example.com", name: "" }), "no database means not saved");
  await assert.rejects(listCrochetSignups(null), "an unreadable list is not an empty list");

  console.log("Crochet sign-up checks passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
