import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import type { DrivingSession, Round } from '../types';

type WorkerRequest =
  | { id: number; type: 'init' }
  | { id: number; type: 'getRounds' }
  | { id: number; type: 'saveRound'; payload: Round }
  | { id: number; type: 'deleteRound'; payload: string }
  | { id: number; type: 'getDrivingSessions' }
  | { id: number; type: 'saveDrivingSession'; payload: DrivingSession }
  | { id: number; type: 'deleteDrivingSession'; payload: string }
  | { id: number; type: 'getMeta'; payload: string }
  | { id: number; type: 'setMeta'; payload: { key: string; value: string } }
  | { id: number; type: 'exportDb' }
  | { id: number; type: 'importDb'; payload: ArrayBuffer };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sqlite3: any = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let db: any = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sahPoolUtil: any = null;

const DB_FILENAME = '/golf-field.db';

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rounds (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      current_hole_index INTEGER NOT NULL,
      starting_hole_number INTEGER,
      is_finished INTEGER NOT NULL,
      course_id TEXT,
      scores_json TEXT NOT NULL,
      guests_json TEXT,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS driving_sessions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      club TEXT NOT NULL,
      shots_json TEXT NOT NULL,
      is_finished INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

async function openDatabase() {
  if (!sqlite3) {
    sqlite3 = await sqlite3InitModule();
  }

  if (db) return;

  try {
    sahPoolUtil = await sqlite3.installOpfsSAHPoolVfs({
      name: 'opfs-sahpool',
      initialCapacity: 6,
    });
    db = new sahPoolUtil.OpfsSAHPoolDb(DB_FILENAME);
  } catch (err) {
    console.warn('OPFS SAHPool unavailable, falling back to in-memory DB:', err);
    db = new sqlite3.oo1.DB(DB_FILENAME, 'c');
  }

  initSchema();
}

function getRounds(): Round[] {
  const rows = db.selectObjects(
    'SELECT * FROM rounds ORDER BY date DESC, updated_at DESC'
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.map((row: any) => ({
    id: row.id,
    date: new Date(row.date),
    currentHoleIndex: row.current_hole_index,
    startingHoleNumber: row.starting_hole_number ?? undefined,
    isFinished: row.is_finished === 1,
    courseId: row.course_id ?? undefined,
    scores: JSON.parse(row.scores_json),
    guests: row.guests_json ? JSON.parse(row.guests_json) : undefined,
  }));
}

function saveRound(round: Round) {
  db.exec({
    sql: `
      INSERT INTO rounds (
        id, date, current_hole_index, starting_hole_number,
        is_finished, course_id, scores_json, guests_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        date = excluded.date,
        current_hole_index = excluded.current_hole_index,
        starting_hole_number = excluded.starting_hole_number,
        is_finished = excluded.is_finished,
        course_id = excluded.course_id,
        scores_json = excluded.scores_json,
        guests_json = excluded.guests_json,
        updated_at = excluded.updated_at
    `,
    bind: [
      round.id,
      new Date(round.date).toISOString(),
      round.currentHoleIndex,
      round.startingHoleNumber ?? null,
      round.isFinished ? 1 : 0,
      round.courseId ?? null,
      JSON.stringify(round.scores ?? {}),
      round.guests ? JSON.stringify(round.guests) : null,
      Date.now(),
    ],
  });
}

function deleteRound(id: string) {
  db.exec({
    sql: 'DELETE FROM rounds WHERE id = ?',
    bind: [id],
  });
}

function getDrivingSessions(): DrivingSession[] {
  const rows = db.selectObjects(
    'SELECT * FROM driving_sessions ORDER BY date DESC, updated_at DESC'
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rows.map((row: any) => ({
    id: row.id,
    date: new Date(row.date),
    club: row.club,
    shots: JSON.parse(row.shots_json),
    isFinished: row.is_finished === 1,
  }));
}

function saveDrivingSession(session: DrivingSession) {
  db.exec({
    sql: `
      INSERT INTO driving_sessions (
        id, date, club, shots_json, is_finished, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        date = excluded.date,
        club = excluded.club,
        shots_json = excluded.shots_json,
        is_finished = excluded.is_finished,
        updated_at = excluded.updated_at
    `,
    bind: [
      session.id,
      new Date(session.date).toISOString(),
      session.club,
      JSON.stringify(session.shots ?? []),
      session.isFinished ? 1 : 0,
      Date.now(),
    ],
  });
}

function deleteDrivingSession(id: string) {
  db.exec({
    sql: 'DELETE FROM driving_sessions WHERE id = ?',
    bind: [id],
  });
}

function getMeta(key: string): string | null {
  const row = db.selectObject('SELECT value FROM meta WHERE key = ?', [key]);
  return row ? String(row.value) : null;
}

function setMeta(key: string, value: string) {
  db.exec({
    sql: `
      INSERT INTO meta (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `,
    bind: [key, value],
  });
}

function exportDb(): ArrayBuffer {
  const bytes: Uint8Array = sqlite3.capi.sqlite3_js_db_export(db);
  return bytes.slice().buffer;
}

async function importDb(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  if (db) {
    db.close();
    db = null;
  }

  if (sahPoolUtil) {
    await sahPoolUtil.importDb(DB_FILENAME, bytes);
    db = new sahPoolUtil.OpfsSAHPoolDb(DB_FILENAME);
  } else {
    const pData = sqlite3.wasm.allocFromTypedArray(bytes);
    db = new sqlite3.oo1.DB();
    const rc = sqlite3.capi.sqlite3_deserialize(
      db,
      'main',
      pData,
      bytes.byteLength,
      bytes.byteLength,
      sqlite3.capi.SQLITE_DESERIALIZE_FREEONCLOSE |
        sqlite3.capi.SQLITE_DESERIALIZE_RESIZEABLE
    );
    db.checkRc(rc);
  }

  initSchema();
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    await openDatabase();

    let result: unknown = null;
    switch (req.type) {
      case 'init':
        result = true;
        break;
      case 'getRounds':
        result = getRounds();
        break;
      case 'saveRound':
        saveRound(req.payload);
        break;
      case 'deleteRound':
        deleteRound(req.payload);
        break;
      case 'getDrivingSessions':
        result = getDrivingSessions();
        break;
      case 'saveDrivingSession':
        saveDrivingSession(req.payload);
        break;
      case 'deleteDrivingSession':
        deleteDrivingSession(req.payload);
        break;
      case 'getMeta':
        result = getMeta(req.payload);
        break;
      case 'setMeta':
        setMeta(req.payload.key, req.payload.value);
        break;
      case 'exportDb': {
        const buffer = exportDb();
        self.postMessage({ id: req.id, ok: true, result: buffer }, { transfer: [buffer] });
        return;
      }
      case 'importDb':
        await importDb(req.payload);
        result = true;
        break;
    }

    self.postMessage({ id: req.id, ok: true, result });
  } catch (error) {
    self.postMessage({
      id: req.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
