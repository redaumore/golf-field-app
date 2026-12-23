import type { DrivingSession, Round } from '../types';

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
};

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, PendingRequest>();
let initPromise: Promise<void> | null = null;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./sqlite.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const { id, ok, result, error } = event.data;
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (ok) {
        entry.resolve(result);
      } else {
        entry.reject(new Error(error ?? 'SQLite worker error'));
      }
    };
    worker.onerror = (err) => {
      console.error('SQLite worker fatal error:', err);
    };
  }
  return worker;
}

function callWorker<T>(type: string, payload?: unknown, transfer?: Transferable[]): Promise<T> {
  const id = nextId++;
  const w = getWorker();
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {
      resolve: resolve as (value: unknown) => void,
      reject,
    });
    if (transfer && transfer.length > 0) {
      w.postMessage({ id, type, payload }, transfer);
    } else {
      w.postMessage({ id, type, payload });
    }
  });
}

export const db = {
  async init(): Promise<void> {
    if (!initPromise) {
      initPromise = (async () => {
        if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
          try {
            await navigator.storage.persist();
          } catch {
            // Ignore persistence request failures
          }
        }
        await callWorker<boolean>('init');
      })();
    }
    return initPromise;
  },

  async getRounds(): Promise<Round[]> {
    await this.init();
    const rounds = await callWorker<Round[]>('getRounds');
    return rounds.map((r) => ({ ...r, date: new Date(r.date) }));
  },

  async saveRound(round: Round): Promise<void> {
    await this.init();
    await callWorker<void>('saveRound', round);
  },

  async deleteRound(id: string): Promise<void> {
    await this.init();
    await callWorker<void>('deleteRound', id);
  },

  async getDrivingSessions(): Promise<DrivingSession[]> {
    await this.init();
    const sessions = await callWorker<DrivingSession[]>('getDrivingSessions');
    return sessions.map((s) => ({ ...s, date: new Date(s.date) }));
  },

  async saveDrivingSession(session: DrivingSession): Promise<void> {
    await this.init();
    await callWorker<void>('saveDrivingSession', session);
  },

  async deleteDrivingSession(id: string): Promise<void> {
    await this.init();
    await callWorker<void>('deleteDrivingSession', id);
  },

  async getMeta(key: string): Promise<string | null> {
    await this.init();
    return callWorker<string | null>('getMeta', key);
  },

  async setMeta(key: string, value: string): Promise<void> {
    await this.init();
    await callWorker<void>('setMeta', { key, value });
  },

  async exportDatabase(): Promise<Uint8Array> {
    await this.init();
    const buffer = await callWorker<ArrayBuffer>('exportDb');
    return new Uint8Array(buffer);
  },

  async importDatabase(bytes: Uint8Array): Promise<void> {
    await this.init();
    const buffer = bytes.slice().buffer;
    await callWorker<boolean>('importDb', buffer, [buffer]);
  },
};
