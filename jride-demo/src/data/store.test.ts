import { describe, expect, it, vi } from "vitest";
import { createDemoStore, DEMO_STORE_KEY, type KeyValueStorage } from "@/data/store";
import { buildSeed } from "@/data/seed";

const NOW = new Date("2026-12-21T10:00:00.000Z");

const memoryStorage = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
};

const seed = () => buildSeed(NOW);

describe("createDemoStore", () => {
  it("starts from the seed when nothing is saved", () => {
    const store = createDemoStore({ storage: memoryStorage(), seed });
    expect(store.getState()).toEqual(seed());
  });

  it("saves changes so a new store on the same storage sees them (survives a refresh)", () => {
    const storage = memoryStorage();
    const store = createDemoStore({ storage, seed });
    store.update((db) => ({ ...db, rides: db.rides.slice(1) }));

    const reloaded = createDemoStore({ storage, seed });
    expect(reloaded.getState().rides).toHaveLength(seed().rides.length - 1);
  });

  it("ignores saved data from an older schema version and reseeds", () => {
    const storage = memoryStorage();
    storage.setItem(DEMO_STORE_KEY, JSON.stringify({ version: -1, rides: [] }));
    const store = createDemoStore({ storage, seed });
    expect(store.getState().rides.length).toBe(seed().rides.length);
  });

  it("ignores unreadable saved data and reseeds", () => {
    const storage = memoryStorage();
    storage.setItem(DEMO_STORE_KEY, "{not json");
    const store = createDemoStore({ storage, seed });
    expect(store.getState()).toEqual(seed());
  });

  it("notifies subscribers on every change until they unsubscribe", () => {
    const store = createDemoStore({ storage: memoryStorage(), seed });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.update((db) => db);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    store.update((db) => db);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("reset puts every table back to the seed data and notifies", () => {
    const storage = memoryStorage();
    const store = createDemoStore({ storage, seed });
    const listener = vi.fn();
    store.subscribe(listener);
    store.update((db) => ({ ...db, rides: [], profiles: [] }));

    store.reset();

    expect(store.getState()).toEqual(seed());
    expect(JSON.parse(storage.getItem(DEMO_STORE_KEY)!)).toEqual(seed());
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("keeps working when storage throws (private mode, full quota)", () => {
    const storage: KeyValueStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {},
    };
    const store = createDemoStore({ storage, seed });
    expect(() => store.update((db) => ({ ...db, rides: [] }))).not.toThrow();
    expect(store.getState().rides).toEqual([]);
  });
});
