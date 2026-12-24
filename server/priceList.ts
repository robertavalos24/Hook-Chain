/** Saves new prices of custom bags: all of them, or none when one can't be saved. */
import { PLACE, repriced, type PriceChange } from "../src/lib/priceList";

type Db = FirebaseFirestore.Firestore;
type Saved = { place: string; id: string; fields: Record<string, unknown> };

const refusal = (sentence: string) => Object.assign(new Error(sentence), { statusCode: 409 });

/** The changes of each record together, because a style and its sizes are one record. */
function byRecord(changes: PriceChange[]) {
  const records = new Map<string, { place: string; id: string; changes: PriceChange[] }>();
  for (const change of changes) {
    const place = PLACE[change.kind];
    const key = `${place}/${change.id}`;
    if (!records.has(key)) records.set(key, { place, id: change.id, changes: [] });
    records.get(key)!.changes.push(change);
  }
  return [...records.values()];
}

function newPrices(record: any, changes: PriceChange[]) {
  const fields = record ? repriced(record, changes) : { gone: "" };
  if ("gone" in fields) throw refusal("One of these prices is for something that isn't in the studio any more. Nothing was saved. Load the page again.");
  if ("changedMeanwhile" in fields) throw refusal(`The price of ${fields.changedMeanwhile} was changed on another device. Nothing was saved. Load the page again.`);
  return { ...fields, updatedAt: new Date().toISOString() };
}

/** `readRecord` is for a studio without a database, which only has the server's own copy. */
export async function savePrices(db: Db | null, readRecord: (place: string, id: string) => Promise<any>, changes: PriceChange[]): Promise<Saved[]> {
  const records = byRecord(changes);
  if (!db) return Promise.all(records.map(async ({ place, id, changes: own }) => ({ place, id, fields: newPrices(await readRecord(place, id), own) })));

  return db.runTransaction(async (step) => {
    // An older record can carry its id inside it: see catalog.ts
    const found = await Promise.all(
      records.map(async ({ place, id, changes: own }) => {
        const [named, inside] = await Promise.all([id.includes("/") ? null : step.get(db.collection(place).doc(id)), step.get(db.collection(place).where("id", "==", id))]);
        const docs = [...(named?.exists && (named.data()?.id ?? id) === id ? [named] : []), ...inside.docs.filter((doc) => doc.id !== id)];
        return { place, id, own, docs };
      })
    );
    const saved = found.map(({ place, id, own, docs }) => ({ place, id, docs, fields: newPrices(docs[0] && { id, ...docs[0].data() }, own) }));
    for (const { docs, fields } of saved) for (const doc of docs) step.update(doc.ref, fields);
    return saved.map(({ place, id, fields }) => ({ place, id, fields }));
  });
}
