const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const BACKUP_FILENAME = import.meta.env.DEV
  ? 'golf-field-backup-dev.db'
  : 'golf-field-backup.db';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface TokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
          }) => TokenClient;
        };
      };
    };
  }
}

let cachedToken: string | null = null;
let tokenExpiresAt = 0;
let gisLoadPromise: Promise<void> | null = null;

export function isGoogleDriveConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
}

export function hasActiveDriveSession(): boolean {
  return Boolean(cachedToken && Date.now() < tokenExpiresAt - 30_000);
}

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (!gisLoadPromise) {
    gisLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
      document.head.appendChild(script);
    });
  }
  return gisLoadPromise;
}

export async function getDriveAccessToken(interactive = true): Promise<string> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error('VITE_GOOGLE_CLIENT_ID is not configured');
  }

  if (hasActiveDriveSession() && cachedToken) {
    return cachedToken;
  }

  await loadGisScript();

  return new Promise<string>((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response: TokenResponse) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error ?? 'Google Drive authorization failed'));
          return;
        }
        cachedToken = response.access_token;
        const ttlMs = (response.expires_in ?? 3600) * 1000;
        tokenExpiresAt = Date.now() + ttlMs;
        resolve(response.access_token);
      },
    });

    client.requestAccessToken({ prompt: interactive ? '' : 'none' });
  });
}

async function findBackupFile(
  token: string
): Promise<{ id: string; modifiedTime: string; size?: string } | null> {
  const params = new URLSearchParams({
    spaces: 'appDataFolder',
    q: `name = '${BACKUP_FILENAME}' and trashed = false`,
    fields: 'files(id, name, modifiedTime, size)',
    pageSize: '1',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Drive search failed (${res.status})`);
  }

  const data = (await res.json()) as {
    files?: Array<{ id: string; modifiedTime: string; size?: string }>;
  };

  return data.files?.[0] ?? null;
}

export async function getBackupMetadata(
  interactive = false
): Promise<{ modifiedTime: string; size?: string } | null> {
  if (!isGoogleDriveConfigured()) return null;
  if (!interactive && !hasActiveDriveSession()) return null;

  const token = await getDriveAccessToken(interactive);
  const file = await findBackupFile(token);
  return file ? { modifiedTime: file.modifiedTime, size: file.size } : null;
}

export async function backupToGoogleDrive(
  bytes: Uint8Array,
  interactive = true
): Promise<{ modifiedTime: string }> {
  const token = await getDriveAccessToken(interactive);
  const existing = await findBackupFile(token);

  const boundary = 'golf_field_backup_boundary';
  const metadata = existing
    ? { name: BACKUP_FILENAME }
    : { name: BACKUP_FILENAME, parents: ['appDataFolder'] };

  const metaPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/x-sqlite3\r\n\r\n`;
  const endPart = `\r\n--${boundary}--`;

  const encoder = new TextEncoder();
  const metaBytes = encoder.encode(metaPart);
  const endBytes = encoder.encode(endPart);
  const body = new Uint8Array(metaBytes.length + bytes.length + endBytes.length);
  body.set(metaBytes, 0);
  body.set(bytes, metaBytes.length);
  body.set(endBytes, metaBytes.length + bytes.length);

  const url = existing
    ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart&fields=id,modifiedTime`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime`;

  const res = await fetch(url, {
    method: existing ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    throw new Error(`Drive upload failed (${res.status})`);
  }

  return (await res.json()) as { modifiedTime: string };
}

export async function restoreFromGoogleDrive(): Promise<Uint8Array> {
  const token = await getDriveAccessToken(true);
  const existing = await findBackupFile(token);
  if (!existing) {
    throw new Error('No backup found in Google Drive');
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    throw new Error(`Drive download failed (${res.status})`);
  }

  const buffer = await res.arrayBuffer();
  return new Uint8Array(buffer);
}
