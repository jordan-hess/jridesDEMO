import { buildSeed, DEMO_SCHEMA_VERSION } from "@/data/seed";
import type { DemoDatabase } from "@/data/types";

export const DEMO_STORE_KEY = "jrides.demo.db";

/** The part of Web Storage the store needs, so tests can pass an in-memory map. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface DemoStore {
  getState(): DemoDatabase;
  /** Replace the database with what `mutate` returns, save it, and notify subscribers. */
  update(mutate: (db: DemoDatabase) => DemoDatabase): DemoDatabase;
  /** Called after every change, like v1's Supabase realtime channels. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Put every table back to the seed data. */
  reset(): void;
}

interface CreateDemoStoreOptions {
  storage?: KeyValueStorage | null;
  seed?: () => DemoDatabase;
}

const browserStorage = (): KeyValueStorage | null => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

export const createDemoStore = ({
  storage = browserStorage(),
  seed = () => buildSeed(),
}: CreateDemoStoreOptions = {}): DemoStore => {
  const listeners = new Set<() => void>();

  const load = (): DemoDatabase | null => {
    try {
      const raw = storage?.getItem(DEMO_STORE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DemoDatabase;
      return parsed?.version === DEMO_SCHEMA_VERSION ? parsed : null;
    } catch {
      return null;
    }
  };

  const save = (db: DemoDatabase) => {
    try {
      storage?.setItem(DEMO_STORE_KEY, JSON.stringify(db));
    } catch {
      // Storage can be full or blocked (private mode). The demo keeps running in memory.
    }
  };

  let state = load() ?? seed();

  const commit = (next: DemoDatabase) => {
    state = next;
    save(state);
    listeners.forEach((listener) => listener());
    return state;
  };

  return {
    getState: () => state,
    update: (mutate) => commit(mutate(state)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reset: () => {
      commit(seed());
    },
  };
};
