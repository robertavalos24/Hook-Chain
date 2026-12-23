/**
 * A small in-memory stand-in for the shop's database, for the checks: documents, lists of them, batches,
 * and transactions that run one at a time. Both save everything or nothing. It refuses what the real one
 * refuses, and can be told to refuse everything, as when the real one is out of reach.
 */
import assert from "assert";

const isDelete = (value: any) => value?.constructor?.name === "DeleteTransform";

/**
 * What the real database saves of this. It refuses the whole record for one `undefined`, at any depth, unless
 * the server told it to leave such fields out. It always refuses a list directly inside a list.
 */
function asSaved(value: any, at: string, leaveOut: boolean, inList = false): any {
  if (value === null || typeof value !== "object" || value instanceof Date || isDelete(value)) return value;
  const list = Array.isArray(value);
  if (list && inList) throw new Error(`Nested arrays are not supported (found in "${at}")`);
  const kept: Array<[string, any]> = [];
  for (const [key, inside] of Object.entries(value)) {
    if (inside !== undefined) kept.push([key, asSaved(inside, `${at}.${key}`, leaveOut, list)]);
    else if (!leaveOut) throw new Error(`Cannot use "undefined" as a Firestore value (found in "${at}.${key}")`);
  }
  return list ? kept.map(([, inside]) => inside) : Object.fromEntries(kept);
}

export function memoryDb(seed: Record<string, any> = {}) {
  const store = new Map<string, any>(Object.entries(structuredClone(seed)));
  let turn: Promise<any> = Promise.resolve();
  let failing = 0;
  let leaveOut = false;
  let refusing = false;
  let refused = 0;
  const allowed = () => {
    if (!refusing) return;
    refused++;
    throw new Error("database unavailable");
  };

  const save = (path: string, data: any, onto: any = {}) => {
    const next = { ...onto };
    for (const [key, value] of Object.entries(asSaved(data, path, leaveOut))) {
      if (isDelete(value)) delete next[key];
      else next[key] = value;
    }
    store.set(path, next);
  };
  const setDoc = (path: string, data: any, opts?: { merge?: boolean }) => save(path, data, opts?.merge ? store.get(path) : {});
  const updateDoc = (path: string, data: any) => {
    if (!store.has(path)) throw new Error(`No document to update: ${path}`);
    save(path, data, store.get(path));
  };

  /** Saves everything or nothing. */
  const saveAll = (writes: Array<() => void>) => {
    allowed();
    if (failing > 0 && failing--) throw new Error("database unavailable");
    const before = [...store];
    try {
      writes.forEach((write) => write());
    } catch (error) {
      store.clear();
      before.forEach(([path, data]) => store.set(path, data));
      throw error;
    }
  };
  /** What a batch or a transaction is going to save. A record it would refuse is refused here already. */
  const planned = () => {
    const writes: Array<() => void> = [];
    return {
      writes,
      set: (ref: any, data: any, opts?: any) => (asSaved(data, ref.path, leaveOut), void writes.push(() => setDoc(ref.path, data, opts))),
      update: (ref: any, data: any) => (asSaved(data, ref.path, leaveOut), void writes.push(() => updateDoc(ref.path, data))),
      delete: (ref: any) => void writes.push(() => store.delete(ref.path))
    };
  };

  const refFor = (path: string): any => ({
    id: path.slice(path.indexOf("/") + 1),
    path,
    get: async () => snapFor(path),
    set: async (data: any, opts?: any) => (allowed(), setDoc(path, data, opts)),
    create: async (data: any) => {
      allowed();
      if (store.has(path)) throw new Error(`Already exists: ${path}`);
      setDoc(path, data);
    },
    update: async (data: any) => (allowed(), updateDoc(path, data)),
    delete: async () => (allowed(), void store.delete(path))
  });
  const snapFor = (path: string): any => ({
    id: path.slice(path.indexOf("/") + 1),
    ref: refFor(path),
    exists: store.has(path),
    data: () => structuredClone(store.get(path))
  });
  const listOf = (collection: string, fits: (data: any) => boolean = () => true): any => ({
    get: async () => {
      const docs = [...store.keys()].filter((path) => path.startsWith(`${collection}/`) && fits(store.get(path))).map(snapFor);
      return { docs, empty: docs.length === 0, size: docs.length, forEach: (each: any) => docs.forEach(each) };
    },
    where: (field: string, _equals: "==", value: unknown) => listOf(collection, (data) => fits(data) && data[field] === value)
  });

  let made = 0;
  const db: any = {
    settings: (given: { ignoreUndefinedProperties?: boolean }) => { leaveOut = Boolean(given.ignoreUndefinedProperties); },
    collection: (name: string) => ({
      ...listOf(name),
      doc: (id: string = `new_${++made}`) => refFor(`${name}/${id}`),
      add: async (data: any) => {
        const ref = refFor(`${name}/new_${++made}`);
        await ref.set(data);
        return ref;
      }
    }),
    batch: () => {
      const { writes, ...steps } = planned();
      return { ...steps, commit: async () => saveAll(writes) };
    },
    runTransaction: (work: any) => {
      const run = turn.then(async () => {
        const { writes, ...steps } = planned();
        const result = await work({
          ...steps,
          get: (ref: any) => {
            assert.equal(writes.length, 0, "the database needs every read before the first write");
            return ref.get();
          }
        });
        saveAll(writes);
        return result;
      });
      turn = run.catch(() => undefined);
      return run;
    }
  };

  return {
    db,
    /** What is saved under a path such as "materials/b1", or undefined. */
    saved: (path: string) => structuredClone(store.get(path)),
    /** Every path that holds something, in order. */
    paths: () => [...store.keys()].sort(),
    failNextSaves: (times: number) => { failing = times; },
    /** Refuses everything until told otherwise. */
    refuseSaves: (on: boolean) => { refusing = on; refused = 0; },
    /** How many times it has refused since. */
    refusals: () => refused
  };
}
