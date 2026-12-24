/**
 * Backups (admin, Settings): a copy of everything the shop keeps, made once a day and kept for two weeks.
 *
 * It stands in the shop's own database, packed: `backups/<id>` says when it was made, and `backupPieces/<id>_<n>` hold it
 * in pieces that fit into a record. All of them are saved together. So there is a whole backup or there is none: when
 * one list can't be read, or the copy can't be kept, it isn't made.
 */
import { gunzipSync, gzipSync } from "zlib";
import type { Firestore } from "firebase-admin/firestore";

const BACKUPS = "backups";
const PIECES = "backupPieces";
/** The backups themselves, the copies of photos, who is signed in, and the marks that keep an email from going out twice. */
const LEFT_OUT = [BACKUPS, PIECES, "photoCopies", "admin_sessions", "email_payment_locks", "email_rate_limits"];

const DAY = 24 * 60 * 60 * 1000;
const KEPT_FOR = 14 * DAY;
/** The database takes records of up to 1 MiB. */
const PIECE_SIZE = 900_000;

export interface Backup {
  id: string;
  createdAt: string;
  /** How big its file is. */
  sizeBytes: number;
}

const pieceOf = (db: Firestore, id: string, n: number) => db.collection(PIECES).doc(`${id}_${n}`);
const piecesOf = (db: Firestore, id: string, count: number) => Array.from({ length: count }, (_, n) => pieceOf(db, id, n));

/** A moment in the database's own form becomes text, like all the others. */
function asText(value: any): any {
  if (value === null || typeof value !== "object") return value;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(asText);
  return Object.fromEntries(Object.entries(value).map(([key, inside]) => [key, asText(inside)]));
}

/** The backups there are. An entry without pieces is from before, and only said that there was a file somewhere. */
const backupsIn = async (db: Firestore) => (await db.collection(BACKUPS).get()).docs.filter((doc) => doc.data().pieces);

/** The backups there are, the newest first. */
export async function listBackups(db: Firestore): Promise<Backup[]> {
  return (await backupsIn(db))
    .map((doc) => ({ id: doc.id, createdAt: doc.data().createdAt, sizeBytes: doc.data().sizeBytes }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Makes a backup, and deletes those that are too old. `clean` takes out of a record what may never leave the server. */
export async function makeBackup(db: Firestore, clean: (record: any) => any): Promise<Backup> {
  const lists = (await db.listCollections()).filter((list) => !LEFT_OUT.includes(list.id));
  const records = await Promise.all(
    lists.map(async (list) => [list.id, Object.fromEntries((await list.get()).docs.map((doc) => [doc.id, clean(asText(doc.data()))]))])
  );
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const file = JSON.stringify({ createdAt, records: Object.fromEntries(records) });
  const packed = gzipSync(file);

  const backup = { id: `backup_${now}`, createdAt, sizeBytes: Buffer.byteLength(file) };
  const pieces = piecesOf(db, backup.id, Math.ceil(packed.length / PIECE_SIZE));
  const batch = db.batch();
  batch.set(db.collection(BACKUPS).doc(backup.id), { createdAt, sizeBytes: backup.sizeBytes, pieces: pieces.length });
  pieces.forEach((piece, n) => batch.set(piece, { data: packed.subarray(n * PIECE_SIZE, (n + 1) * PIECE_SIZE) }));
  for (const old of await backupsIn(db)) {
    if (Date.parse(old.data().createdAt) > now - KEPT_FOR) continue;
    [old.ref, ...piecesOf(db, old.id, old.data().pieces)].forEach((ref) => batch.delete(ref));
  }
  await batch.commit();
  return backup;
}

/** It is time for a new one when the newest is a day old, or when there is none. */
export async function isBackupDue(db: Firestore): Promise<boolean> {
  const [newest] = await listBackups(db);
  return !newest || Date.now() - Date.parse(newest.createdAt) >= DAY;
}

/** The file of a backup, or null when there is no such backup (any more). */
export async function readBackup(db: Firestore, id: string): Promise<string | null> {
  const about = /^\w+$/.test(id) ? (await db.collection(BACKUPS).doc(id).get()).data() : undefined;
  if (!about) return null;
  const pieces = await Promise.all(piecesOf(db, id, about.pieces).map((piece) => piece.get()));
  if (!pieces.every((piece) => piece.exists)) return null; // it is being deleted at this very moment
  return gunzipSync(Buffer.concat(pieces.map((piece) => piece.data()!.data))).toString();
}
