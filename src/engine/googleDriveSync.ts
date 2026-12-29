import type { UniverseData } from '../types/nexus';
import { sanitizeAppearanceSettings, type AppearanceSettings } from './appearance';
import { validateUniverseData } from './storage';
import { SYNC_ENVELOPE_FORMAT } from './syncFolder';

export const DRIVE_SYNC_FORMAT = 'nexus-drive-sync-v2';
export const DRIVE_FOLDER_NAME = 'NEXUS Backups';
export const DRIVE_SYNC_FILE_NAME = 'nexus-universe-sync.json';
export const DRIVE_PREFS_STORAGE_KEY = 'nexus_gdrive_prefs_v1';

export type DriveSyncMode = 'manual' | 'interval' | 'on_edit';

export interface PortableAppearancePayload {
  settings: AppearanceSettings;
  bgImageDataUrl: string | null;
  bgImageMimeType: string | null;
}

export interface DriveSyncEnvelope {
  format: typeof DRIVE_SYNC_FORMAT;
  updatedAt: string;
  deviceName: string;
  data: UniverseData;
  appearance: PortableAppearancePayload | null;
}

export interface ParsedDriveSyncPayload {
  format: string;
  updatedAt: string | null;
  deviceName: string | null;
  data: UniverseData;
  appearance: PortableAppearancePayload | null;
}

export interface DriveSyncPreferences {
  mode: DriveSyncMode;
  intervalMinutes: number;
  folderId: string | null;
  fileId: string | null;
  lastSyncedAt: string | null;
  lastSyncedRemoteTime: string | null;
  lastSyncedDevice: string | null;
}

export interface DriveFileMetadata {
  id: string;
  name: string;
  sizeBytes: number | null;
  modifiedTime: string | null;
  updatedAtProp: string | null;
  deviceNameProp: string | null;
}

export const DRIVE_INTERVAL_PRESETS = [1, 5, 15, 30, 60] as const;

export const DEFAULT_DRIVE_SYNC_PREFS: DriveSyncPreferences = {
  mode: 'manual',
  intervalMinutes: 15,
  folderId: null,
  fileId: null,
  lastSyncedAt: null,
  lastSyncedRemoteTime: null,
  lastSyncedDevice: null,
};

export function clampDriveIntervalMinutes(raw: unknown): number {
  if (typeof raw !== 'number' && typeof raw !== 'string') {
    return DEFAULT_DRIVE_SYNC_PREFS.intervalMinutes;
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return DEFAULT_DRIVE_SYNC_PREFS.intervalMinutes;
  }
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_DRIVE_SYNC_PREFS.intervalMinutes;
  return Math.max(1, Math.min(1440, Math.round(num)));
}

export function sanitizeDriveSyncPrefs(raw: unknown): DriveSyncPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DRIVE_SYNC_PREFS };
  }
  const obj = raw as Partial<DriveSyncPreferences>;
  const mode: DriveSyncMode =
    obj.mode === 'interval' || obj.mode === 'on_edit' ? obj.mode : 'manual';
  return {
    mode,
    intervalMinutes: clampDriveIntervalMinutes(obj.intervalMinutes),
    folderId: typeof obj.folderId === 'string' && obj.folderId.trim() ? obj.folderId : null,
    fileId: typeof obj.fileId === 'string' && obj.fileId.trim() ? obj.fileId : null,
    lastSyncedAt: typeof obj.lastSyncedAt === 'string' ? obj.lastSyncedAt : null,
    lastSyncedRemoteTime:
      typeof obj.lastSyncedRemoteTime === 'string' ? obj.lastSyncedRemoteTime : null,
    lastSyncedDevice: typeof obj.lastSyncedDevice === 'string' ? obj.lastSyncedDevice : null,
  };
}

export function loadDriveSyncPrefs(): DriveSyncPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_DRIVE_SYNC_PREFS };
  try {
    const raw = window.localStorage.getItem(DRIVE_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DRIVE_SYNC_PREFS };
    return sanitizeDriveSyncPrefs(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_DRIVE_SYNC_PREFS };
  }
}

export function saveDriveSyncPrefs(prefs: DriveSyncPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRIVE_PREFS_STORAGE_KEY, JSON.stringify(sanitizeDriveSyncPrefs(prefs)));
  } catch {
    // Preferências não críticas; ignora falha de armazenamento.
  }
}

export function buildDriveSyncEnvelope(
  data: UniverseData,
  appearance: PortableAppearancePayload | null,
  deviceName: string,
  updatedAt: string = new Date().toISOString()
): DriveSyncEnvelope {
  return {
    format: DRIVE_SYNC_FORMAT,
    updatedAt,
    deviceName: deviceName.trim() || 'web',
    data,
    appearance,
  };
}

function sanitizePortableAppearance(raw: unknown): PortableAppearancePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.settings || typeof obj.settings !== 'object') return null;
  const settings = sanitizeAppearanceSettings(obj.settings);
  const bgImageDataUrl =
    typeof obj.bgImageDataUrl === 'string' && obj.bgImageDataUrl.startsWith('data:')
      ? obj.bgImageDataUrl
      : null;
  const bgImageMimeType =
    typeof obj.bgImageMimeType === 'string' && obj.bgImageMimeType.trim()
      ? obj.bgImageMimeType
      : null;
  return {
    settings,
    bgImageDataUrl,
    bgImageMimeType,
  };
}

export function parseDriveSyncEnvelope(rawJson: string): ParsedDriveSyncPayload | null {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    if (parsed.format === DRIVE_SYNC_FORMAT && parsed.data && typeof parsed.data === 'object') {
      if (!validateUniverseData(parsed.data)) return null;
      return {
        format: DRIVE_SYNC_FORMAT,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        deviceName: typeof parsed.deviceName === 'string' ? parsed.deviceName : null,
        data: parsed.data,
        appearance: sanitizePortableAppearance(parsed.appearance),
      };
    }

    if (parsed.format === SYNC_ENVELOPE_FORMAT && parsed.data && typeof parsed.data === 'object') {
      if (!validateUniverseData(parsed.data)) return null;
      return {
        format: SYNC_ENVELOPE_FORMAT,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        deviceName: typeof parsed.deviceName === 'string' ? parsed.deviceName : null,
        data: parsed.data,
        appearance: null,
      };
    }

    if (!validateUniverseData(parsed)) return null;
    return {
      format: 'legacy',
      updatedAt: null,
      deviceName: null,
      data: parsed,
      appearance: null,
    };
  } catch {
    return null;
  }
}

export type DriveSyncDirection = 'push' | 'pull' | 'noop';

export function decideDriveSyncAction(params: {
  remoteExists: boolean;
  remoteModifiedTime: string | null;
  remoteUpdatedAt: string | null;
  lastSyncedRemoteTime: string | null;
  lastSyncedAt: string | null;
  hasLocalDirtyChanges: boolean;
}): DriveSyncDirection {
  const {
    remoteExists,
    remoteModifiedTime,
    remoteUpdatedAt,
    lastSyncedRemoteTime,
    lastSyncedAt,
    hasLocalDirtyChanges,
  } = params;

  if (!remoteExists) {
    return 'push';
  }

  const remoteStamp = remoteUpdatedAt || remoteModifiedTime;
  const localRefStamp = lastSyncedRemoteTime || lastSyncedAt;

  if (remoteStamp) {
    const remoteMs = Date.parse(remoteStamp);
    const localMs = localRefStamp ? Date.parse(localRefStamp) : NaN;
    if (Number.isFinite(remoteMs)) {
      if (!Number.isFinite(localMs) || remoteMs > localMs + 1000) {
        return 'pull';
      }
    }
  }

  if (hasLocalDirtyChanges) {
    return 'push';
  }

  return 'noop';
}

export function getBrowserDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'NEXUS';
  const ua = navigator.userAgent;
  if (/Electron/i.test(ua)) {
    if (/Windows/i.test(ua)) return 'NEXUS Desktop (Windows)';
    if (/Mac/i.test(ua)) return 'NEXUS Desktop (macOS)';
    if (/Linux/i.test(ua)) return 'NEXUS Desktop (Linux)';
    return 'NEXUS Desktop';
  }
  if (/Android/i.test(ua)) return 'Android Browser';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Browser';
  if (/Windows/i.test(ua)) return 'Web (Windows)';
  if (/Mac/i.test(ua)) return 'Web (macOS)';
  if (/Linux/i.test(ua)) return 'Web (Linux)';
  return 'Web Browser';
}

/* ------------------------------------------------------------------ */
/*  Google Drive REST API v3 (client-side Bearer token)               */
/* ------------------------------------------------------------------ */

export class DriveApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

async function driveFetch(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    let detail = `Google Drive HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) detail = errBody.error.message;
    } catch {
      // mantém mensagem padrão
    }
    throw new DriveApiError(detail, res.status);
  }
  return res;
}

function toFileMetadata(raw: {
  id: string;
  name?: string;
  size?: string;
  modifiedTime?: string;
  appProperties?: Record<string, string>;
}): DriveFileMetadata {
  const parsedSize = raw.size !== undefined ? Number(raw.size) : NaN;
  return {
    id: raw.id,
    name: raw.name ?? DRIVE_SYNC_FILE_NAME,
    sizeBytes: Number.isFinite(parsedSize) ? parsedSize : null,
    modifiedTime: raw.modifiedTime ?? null,
    updatedAtProp: raw.appProperties?.nexusUpdatedAt ?? null,
    deviceNameProp: raw.appProperties?.nexusDeviceName ?? null,
  };
}

export async function findOrCreateNexusFolder(
  accessToken: string,
  existingFolderId?: string | null
): Promise<string> {
  if (existingFolderId) {
    try {
      const res = await driveFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFolderId)}?fields=id,mimeType,trashed`,
        accessToken
      );
      const data = (await res.json()) as { id?: string; mimeType?: string; trashed?: boolean };
      if (
        data.id &&
        !data.trashed &&
        data.mimeType === 'application/vnd.google-apps.folder'
      ) {
        return data.id;
      }
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) throw err;
    }
  }

  const query = `name = '${DRIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&pageSize=10`,
    accessToken
  );
  const searchJson = (await searchRes.json()) as { files?: Array<{ id: string }> };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0].id;
  }

  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
      appProperties: { nexusApp: 'nexus-universe' },
    }),
  });
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function findDriveSyncFile(
  accessToken: string,
  folderId: string | null,
  existingFileId?: string | null
): Promise<DriveFileMetadata | null> {
  if (existingFileId) {
    try {
      const res = await driveFetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFileId)}?fields=id,name,size,modifiedTime,trashed,appProperties`,
        accessToken
      );
      const data = (await res.json()) as {
        id?: string;
        name?: string;
        size?: string;
        modifiedTime?: string;
        trashed?: boolean;
        appProperties?: Record<string, string>;
      };
      if (data.id && !data.trashed) {
        return toFileMetadata({ ...data, id: data.id });
      }
    } catch (err) {
      if (err instanceof DriveApiError && err.status === 401) throw err;
    }
  }

  const parts = [`name = '${DRIVE_SYNC_FILE_NAME}'`, 'trashed = false'];
  if (folderId) {
    parts.push(`'${folderId}' in parents`);
  }
  const q = parts.join(' and ');
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime desc&fields=files(id,name,size,modifiedTime,appProperties)&pageSize=5`,
    accessToken
  );
  const body = (await res.json()) as {
    files?: Array<{
      id: string;
      name?: string;
      size?: string;
      modifiedTime?: string;
      appProperties?: Record<string, string>;
    }>;
  };
  if (!body.files || body.files.length === 0) return null;
  return toFileMetadata(body.files[0]);
}

export async function uploadDriveSyncFile(
  accessToken: string,
  params: {
    folderId: string;
    fileId: string | null;
    json: string;
    updatedAt: string;
    deviceName: string;
  }
): Promise<DriveFileMetadata> {
  const { folderId, fileId, json, updatedAt, deviceName } = params;
  const boundary = `nexus_drive_boundary_${Date.now().toString(36)}`;
  const metadata: Record<string, unknown> = {
    name: DRIVE_SYNC_FILE_NAME,
    mimeType: 'application/json',
    appProperties: {
      nexusApp: 'nexus-universe',
      nexusFormat: DRIVE_SYNC_FORMAT,
      nexusUpdatedAt: updatedAt,
      nexusDeviceName: deviceName.slice(0, 60),
    },
  };
  if (!fileId) {
    metadata.parents = [folderId];
  }

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    json,
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const endpoint = fileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,size,modifiedTime,appProperties`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,modifiedTime,appProperties';

  const res = await driveFetch(endpoint, accessToken, {
    method: fileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  const result = (await res.json()) as {
    id: string;
    name?: string;
    size?: string;
    modifiedTime?: string;
    appProperties?: Record<string, string>;
  };
  return toFileMetadata(result);
}

export async function downloadDriveSyncFile(
  accessToken: string,
  fileId: string
): Promise<string> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  return await res.text();
}

export async function deleteDriveSyncFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}
