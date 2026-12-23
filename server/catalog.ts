/**
 * The bags, the supplies and the recipes. Bags and supplies are kept in `materials`. A few older bags are in
 * other places as well: the shop looks there for bags that `materials` doesn't have, so a deleted bag has to
 * go from all of them. An older record can carry its id inside it, and the admin knows it by that one.
 */

type Db = FirebaseFirestore.Firestore;
type Kind = "materials" | "recipes";

/** The records of this item in one place: usually one, under its own id. */
async function recordsOf(db: Db, place: string, id: string) {
  const [named, inside] = await Promise.all([db.collection(place).doc(id).get(), db.collection(place).where("id", "==", id).get()]);
  const own = named.exists && (named.data()?.id ?? id) === id ? [named] : [];
  return [...own, ...inside.docs.filter((doc) => doc.id !== id)].map((doc) => doc.ref);
}

/** Saves a change. False when the studio doesn't have the item any more. */
export async function changeItem(db: Db, kind: Kind, id: string, updates: Record<string, unknown>): Promise<boolean> {
  const records = await recordsOf(db, kind, id);
  if (!records.length) return false;
  const batch = db.batch();
  records.forEach((ref) => batch.update(ref, updates));
  await batch.commit();
  return true;
}

/** Something new comes with its name and more. A change or a new name alone is about something the studio has. */
export const isWhole = (item: Record<string, unknown>): boolean => Boolean(item.name) && Object.keys(item).some((field) => !["id", "name", "updatedAt"].includes(field));

/** Saves a change, or adds something new. False when it is a change to something that was deleted. */
export async function saveItem(db: Db, kind: Kind, id: string, item: Record<string, unknown>): Promise<boolean> {
  if (await changeItem(db, kind, id, item)) return true;
  if (!isWhole(item)) return false;
  await db.collection(kind).doc(id).set({ ...item, id }, { merge: true });
  return true;
}

/** Deletes a bag or a supply wherever it is kept, all at once. */
export async function deleteMaterial(db: Db, id: string): Promise<void> {
  const records = await Promise.all(["materials", "bags", "ready_made_items", "readyMadeItems"].map((place) => recordsOf(db, place, id)));
  const batch = db.batch();
  records.flat().forEach((ref) => batch.delete(ref));
  await batch.commit();
}

/** Deletes a recipe together with any copy of it: one with the same id or name, however it is written. Answers their ids. */
export async function deleteRecipe(db: Db, idOrName: string): Promise<string[]> {
  const plain = (value: unknown) => String(value ?? "").trim().toLowerCase();
  const copies = (await db.collection("recipes").get()).docs.filter((doc) => [doc.id, doc.data().id, doc.data().name].map(plain).includes(plain(idOrName)));
  const batch = db.batch();
  copies.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
  return copies.map((doc) => String(doc.data().id ?? doc.id));
}
