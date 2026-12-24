/**
 * A small in-memory stand-in for the shop's database, for the checks: documents, lists of them, batches,
 * and transactions that run one at a time. Both save everything or nothing. It refuses what the real one
 * refuses, and can be told to stop saving or reading, or to give no answer, as when the real one is out of reach.
 */
import assert from "assert";

const isDelete = (value: any) => value?.constructor?.name === "DeleteTransform";
const isIncrement = (value: any) => value?.constructor?.name === "NumericIncrementTransform";
const isMap = (value: any) => value?.constructor === Object;

/**
 * What the real database saves of this. It refuses the whole record for one `undefined`, at any depth, unless
 * the server told it to leave such fields out. It always refuses a list directly inside a list.
 */
function asSaved(value: any, at: string, leaveOut: boolean, inList = false): any {
  if (value === null || typeof value !== "object" || value instanceof Date || value instanceof Uint8Array || isDelete(value) || isIncrement(value)) return value;
  const list = Array.isArray(value);
  if (list && inList) throw new Error(`Nested arrays are not supported (found in "${at}")`);
  const kept: Array<[string, any]> = [];
  for (const [key, inside] of Object.entries(value)) {
    if (inside !== undefined) kept.push([key, asSaved(inside, `${at}.${key}`, leaveOut, list)]);
    else if (!leaveOut) throw new Error(`Cannot use "undefined" as a Firestore value (found in "${at}.${key}")`);
  }
  return list ? kept.map(([, inside]) => inside) : Object.fromEntries(kept);
}

/** The real database takes no record bigger than 1 MiB. */
const LARGEST = 1024 * 1024;
const sizeOf = (value: any): number => {
  if (typeof value === "string") return Buffer.byteLength(value);
  if (value instanceof Uint8Array) return value.length;
  if (value === null || typeof value !== "object") return 8;
  return Object.entries(value).reduce((sum, [key, inside]) => sum + key.length + sizeOf(inside), 0);
};

export function memoryDb(seed: Record<string, any> = {}) {
  const store = new Map<string, any>(Object.entries(structuredClone(seed)));
  let turn: Promise<any> = Promise.resolve();
  let failing = 0;
  let leaveOut = false;
  let saves = 0; // how many were tried, and how many of them it took
  let taken = 0;
  let refuses: (nth: number) => boolean = () => false;
  let looks = 0; // how many times something was read
  let hides: (collection: string, nth: number) => boolean = () => false;
  let waits: "everything" | "saves" | "" = "";
  let goOn = () => {};
  let isBack: Promise<void> = Promise.resolve();
  let waiting: Array<() => void> = []; // the transactions that wait
  const next = new Map<string, any>(); // what somebody else makes of a record, right after the next look at it
  const allowed = () => {
    if (refuses(++saves)) throw new Error("database unavailable");
    taken++;
  };
  /** No answer comes in the same instant, so what is asked for together really runs side by side. */
  const answered = async () => {
    await new Promise((soon) => setImmediate(soon));
    if (waits === "everything") await isBack;
  };
  const readable = (collection: string) => {
    if (hides(collection, ++looks)) throw new Error("database unavailable");
  };
  /** Where a document is kept. Like the real one, it takes no empty name, and none with a slash in it. */
  const placeOf = (collection: string, id: unknown) => {
    if (typeof id !== "string" || !id || id.includes("/")) throw new Error(`"${id}" can't be the name of a document (in "${collection}")`);
    return `${collection}/${id}`;
  };

  /** `deep`: also puts a map's fields over those of the map that is there. An empty map takes its place. */
  const over = (there: any, fields: any, deep: boolean): any => {
    const next = { ...there };
    for (const [key, value] of Object.entries(fields)) {
      if (isDelete(value)) delete next[key];
      else if (isIncrement(value)) next[key] = (Number(next[key]) || 0) + (value as any).operand;
      else next[key] = deep && isMap(value) && Object.keys(value as any).length && isMap(next[key]) ? over(next[key], value, deep) : value;
    }
    return next;
  };
  const save = (path: string, data: any, onto: any = {}, deep = false) => {
    const record = over(onto, asSaved(data, path, leaveOut), deep);
    if (sizeOf(record) > LARGEST) throw new Error(`The document "${path}" is larger than ${LARGEST} bytes`);
    store.set(path, record);
  };
  const setDoc = (path: string, data: any, opts?: { merge?: boolean }) => save(path, data, opts?.merge ? store.get(path) : {}, Boolean(opts?.merge));
  const updateDoc = (path: string, data: any) => {
    if (!store.has(path)) throw new Error(`No document to update: ${path}`);
    save(path, data, store.get(path));
  };

  /** Saves everything or nothing. */
  const saveAll = (writes: Array<() => void>) => {
    if (!writes.length) return;
    if (failing > 0 && failing--) throw new Error("database unavailable");
    allowed();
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

  /** What somebody else makes of a record that was just looked at. */
  const goesOn = (path: string) => {
    if (!next.has(path)) return;
    if (next.get(path)) store.set(path, structuredClone(next.get(path)));
    else store.delete(path);
    next.delete(path);
  };

  const refFor = (path: string): any => ({
    id: path.slice(path.indexOf("/") + 1),
    path,
    get: async () => {
      await answered();
      readable(path.slice(0, path.indexOf("/")));
      const snap = snapFor(path);
      goesOn(path);
      return snap;
    },
    set: async (data: any, opts?: any) => (await answered(), allowed(), setDoc(path, data, opts)),
    create: async (data: any) => {
      await answered();
      allowed();
      if (store.has(path)) throw new Error(`Already exists: ${path}`);
      setDoc(path, data);
    },
    update: async (data: any) => (await answered(), allowed(), updateDoc(path, data)),
    delete: async () => (await answered(), allowed(), void store.delete(path))
  });
  /** What is there now. A later change makes a new record, so this stays what was read. */
  const snapFor = (path: string): any => {
    const there = store.get(path);
    return { id: path.slice(path.indexOf("/") + 1), ref: refFor(path), exists: store.has(path), data: () => structuredClone(there) };
  };
  const listOf = (collection: string, fits: (data: any) => boolean = () => true): any => ({
    get: async () => {
      await answered();
      readable(collection);
      const docs = [...store.keys()].filter((path) => path.startsWith(`${collection}/`) && fits(store.get(path))).map(snapFor);
      docs.forEach(({ ref }) => goesOn(ref.path));
      return { docs, empty: docs.length === 0, size: docs.length, forEach: (each: any) => docs.forEach(each) };
    },
    where: (field: string, _equals: "==", value: unknown) => listOf(collection, (data) => fits(data) && data[field] === value),
    /** Only the names of the documents. */
    select: () => ({ get: async () => ({ docs: (await listOf(collection, fits).get()).docs.map((doc: any) => ({ ...doc, data: () => ({}) })) }) })
  });

  let made = 0;
  const db: any = {
    getAll: (...records: any[]) => Promise.all(records.map((record) => record.get())),
    settings: (given: { ignoreUndefinedProperties?: boolean }) => { leaveOut = Boolean(given.ignoreUndefinedProperties); },
    listCollections: async () => {
      readable("the lists themselves");
      return [...new Set([...store.keys()].map((path) => path.slice(0, path.indexOf("/"))))].map((id) => ({ id, ...listOf(id) }));
    },
    collection: (name: string) => ({
      ...listOf(name),
      doc: (...id: unknown[]) => refFor(placeOf(name, id.length ? id[0] : `new_${++made}`)),
      add: async (data: any) => {
        const ref = refFor(`${name}/new_${++made}`);
        await ref.set(data);
        return ref;
      }
    }),
    batch: () => {
      const { writes, ...steps } = planned();
      return { ...steps, commit: async () => (await answered(), saveAll(writes)) };
    },
    runTransaction: async (work: any) => {
      // Those that wait go on in no order that anybody can count on: here the last one goes first
      if (waits) await new Promise<void>((resolve) => waiting.unshift(resolve));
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
    /** Everything that is saved, by path. */
    everything: () => structuredClone(Object.fromEntries([...store].sort(([a], [b]) => (a < b ? -1 : 1)))),
    failNextSaves: (times: number) => { failing = times; },
    /** Refuses every save until told otherwise, or every one after the first few. With a number: only that one from now. */
    refuseSaves: (which: boolean | number, afterTaking = 0) => {
      refuses = (nth) => (typeof which === "number" ? nth === which : which && nth > afterTaking);
      saves = taken = 0;
    },
    /** Lets nothing be read until told otherwise, or nothing from one collection. With a number: only that look from now fails. */
    refuseReads: (which: boolean | string | number) => {
      hides = (collection, nth) => which === true || which === collection || which === nth;
      looks = 0;
    },
    /** Lets everything wait, or only the transactions ("saves"), without an answer. Told "", it all goes on where it was. */
    hang: (what: "everything" | "saves" | "") => {
      goOn();
      waiting.splice(0).forEach((goesOn) => goesOn());
      if (what) isBack = new Promise((resolve) => (goOn = resolve));
      waits = what;
    },
    /** Somebody else saves these records now, or takes them away (null). */
    put: (records: Record<string, any>) =>
      Object.entries(records).forEach(([path, data]) => (data ? store.set(path, structuredClone(data)) : store.delete(path))),
    /** Somebody else is quicker: right after the next look at such a record it becomes this, or it is gone (null). */
    meanwhile: (changes: Record<string, any>) => Object.entries(changes).forEach(([path, data]) => next.set(path, data)),
    /** How many times it was read, since the start or since it was last told which looks fail. */
    looks: () => looks,
    /** How many saves it has taken, and how many it has refused, since the start or since it was last told what to refuse. */
    taken: () => taken,
    refusals: () => saves - taken
  };
}
