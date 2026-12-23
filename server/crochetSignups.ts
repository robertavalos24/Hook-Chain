import crypto from "crypto";

/**
 * People who asked to hear about new crochet bags. One record per email address: signing up
 * again updates the name and keeps the first date.
 */

export const CROCHET_SIGNUPS = "crochetSignups";

type Db = FirebaseFirestore.Firestore;

export interface CrochetSignup {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

type SignupRead =
  | { kind: "signup"; email: string; name: string }
  | { kind: "refused"; error: string }
  /** The hidden field was filled in, which only bots do. */
  | { kind: "ignored" };

export function readCrochetSignup(body: any): SignupRead {
  if (String(body?.website || "").trim()) return { kind: "ignored" };
  const email = String(body?.email || "").trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { kind: "refused", error: "That email address doesn’t look right. Please check it." };
  }
  return { kind: "signup", email, name: String(body?.name || "").trim().slice(0, 80) };
}

function requireDb(db: Db | null | undefined): Db {
  if (!db) throw new Error("The studio database is unavailable.");
  return db;
}

/** Throws when the address wasn't saved, so nobody is told they're on the list when they aren't. */
export async function saveCrochetSignup(db: Db | null | undefined, signup: { email: string; name: string }): Promise<void> {
  const now = new Date().toISOString();
  const id = crypto.createHash("sha256").update(signup.email).digest("hex").slice(0, 24);
  const ref = requireDb(db).collection(CROCHET_SIGNUPS).doc(id);
  const existing = await ref.get();
  if (existing.exists) {
    await ref.set({ ...(signup.name ? { name: signup.name } : {}), updatedAt: now }, { merge: true });
    return;
  }
  const entry: CrochetSignup = { id, email: signup.email, name: signup.name, createdAt: now, updatedAt: now };
  await ref.set(entry);
}

/** Everyone on the list, newest first. */
export async function listCrochetSignups(db: Db | null | undefined): Promise<CrochetSignup[]> {
  const snap = await requireDb(db).collection(CROCHET_SIGNUPS).get();
  return snap.docs
    .map((doc) => doc.data() as CrochetSignup)
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}
