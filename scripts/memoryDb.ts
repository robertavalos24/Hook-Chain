/**
 * A small in-memory stand-in for the shop's database, for the checks: documents, lists of them, and
 * transactions that run one at a time and save everything or nothing.
 */
import assert from "assert";

const isDelete = (value: any) => value?.constructor?.name === "DeleteTransform";

export function memoryDb(seed: Record<string, any> = {}) {
  const store = new Map<string, any>(Object.entries(structuredClone(seed)));
  let turn: Promise<any> = Promise.resolve();
  let failing = 0;

  const save = (path: string, data: any, onto: any = {}) => {
    const next = { ...onto };
    for (const [key, value] of Object.entries(data)) {
      if (isDelete(value)) delete next[key];
      else next[key] = structuredClone(value);
    }
    store.set(path, next);
  };
  const setDoc = (path: string, data: any, opts?: { merge?: boolean }) => save(path, data, opts?.merge ? store.get(path) : {});
  const updateDoc = (path: string, data: any) => {
    if (!store.has(path)) throw new Error(`No document to update: ${path}`);
    save(path, data, store.get(path));
  };

  const refFor = (path: string): any => ({
    id: path.slice(path.indexOf("/") + 1),
    path,
    get: async () => snapFor(path),
    set: async (data: any, opts?: any) => setDoc(path, data, opts),
    update: async (data: any) => updateDoc(path, data),
    delete: async () => void store.delete(path)
  });
  const snapFor = (path: string): any => ({
    id: path.slice(path.indexOf("/") + 1),
    ref: refFor(path),
    exists: store.has(path),
    data: () => structuredClone(store.get(path))
  });
  const listOf = (collection: string) => ({
    get: async () => {
      const docs = [...store.keys()].filter((path) => path.startsWith(`${collection}/`)).map(snapFor);
      return { docs, empty: docs.length === 0, size: docs.length, forEach: (each: any) => docs.forEach(each) };
    }
  });

  let made = 0;
  const db: any = {
    collection: (name: string) => ({
      ...listOf(name),
      doc: (id: string = `new_${++made}`) => refFor(`${name}/${id}`)
    }),
    runTransaction: (work: any) => {
      const run = turn.then(async () => {
        const writes: Array<() => void> = [];
        const result = await work({
          get: (ref: any) => {
            assert.equal(writes.length, 0, "the database needs every read before the first write");
            return ref.get();
          },
          set: (ref: any, data: any, opts?: any) => void writes.push(() => setDoc(ref.path, data, opts)),
          update: (ref: any, data: any) => void writes.push(() => updateDoc(ref.path, data)),
          delete: (ref: any) => void writes.push(() => store.delete(ref.path))
        });
        if (failing > 0 && failing--) throw new Error("database unavailable");
        writes.forEach((write) => write());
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
    failNextSaves: (times: number) => { failing = times; }
  };
}
