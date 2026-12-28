export interface DesktopInfo {
  isDesktop: true;
  platform: string;
  dataPath: string;
  appVersion: string;
  deviceName?: string;
}

export interface DesktopSyncConfig {
  folderPath: string | null;
  autoSync: boolean;
  lastSyncedMtimeMs: number;
  lastSyncedUpdatedAt: string | null;
  lastSyncedAt: string | null;
  lastSyncedDevice: string | null;
}

export interface DesktopSyncFileInfo {
  exists: boolean;
  folderExists: boolean;
  filePath: string | null;
  mtimeMs: number;
  sizeBytes: number;
}

export interface DesktopSyncStatus {
  config: DesktopSyncConfig;
  file: DesktopSyncFileInfo;
  deviceName: string;
}

export interface DesktopSyncChooseResult {
  status: 'ok' | 'cancelled' | 'error';
  config?: DesktopSyncConfig;
  file?: DesktopSyncFileInfo;
  deviceName?: string;
  error?: string;
}

export interface DesktopSyncReadResult {
  status: 'ok' | 'missing' | 'error';
  json?: string;
  file?: DesktopSyncFileInfo;
  config?: DesktopSyncConfig;
  error?: string;
}

export interface DesktopSyncWriteResult {
  status: 'ok' | 'remote_newer' | 'error';
  file?: DesktopSyncFileInfo;
  config?: DesktopSyncConfig;
  error?: string;
}

export interface DesktopSaveResult {
  status: 'saved' | 'cancelled' | 'error';
  filePath?: string;
  error?: string;
}

export interface DesktopOpenResult {
  status: 'ok' | 'cancelled' | 'error';
  filePath?: string;
  json?: string;
  error?: string;
}

interface NexusDesktopApi {
  isDesktop: true;
  getInfo: () => Promise<DesktopInfo>;
  revealDataFolder: () => Promise<{ ok: boolean; error?: string }>;
  saveBackup: (suggestedName: string, json: string) => Promise<DesktopSaveResult>;
  openBackup: () => Promise<DesktopOpenResult>;
  writeSnapshot: (json: string) => Promise<{ ok: boolean; filePath?: string }>;
  syncGetStatus?: () => Promise<DesktopSyncStatus>;
  syncChooseFolder?: () => Promise<DesktopSyncChooseResult>;
  syncUpdateConfig?: (patch: { autoSync?: boolean }) => Promise<DesktopSyncStatus>;
  syncClearFolder?: () => Promise<DesktopSyncStatus>;
  syncRevealFolder?: () => Promise<{ ok: boolean; error?: string }>;
  syncReadFile?: () => Promise<DesktopSyncReadResult>;
  syncWriteFile?: (payload: {
    json: string;
    updatedAt: string;
    deviceName: string;
    force?: boolean;
  }) => Promise<DesktopSyncWriteResult>;
  syncMarkPulled?: (payload: {
    mtimeMs?: number;
    updatedAt?: string | null;
    deviceName?: string | null;
  }) => Promise<{ config: DesktopSyncConfig; file: DesktopSyncFileInfo }>;
}

declare global {
  interface Window {
    nexusDesktop?: NexusDesktopApi;
  }
}

export function getDesktopApi(): NexusDesktopApi | null {
  if (typeof window === 'undefined') return null;
  return window.nexusDesktop?.isDesktop ? window.nexusDesktop : null;
}

export function isNativeDesktop(): boolean {
  return getDesktopApi() !== null;
}

export function sanitizeBackupFilename(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\s+/g, '-');
  const base = cleaned || 'nexus-universo';
  return base.toLowerCase().endsWith('.json') ? base : `${base}.json`;
}

export async function getDesktopInfo(): Promise<DesktopInfo | null> {
  const api = getDesktopApi();
  if (!api) return null;
  try {
    return await api.getInfo();
  } catch {
    return null;
  }
}

export async function revealDesktopDataFolder(): Promise<boolean> {
  const api = getDesktopApi();
  if (!api) return false;
  try {
    const res = await api.revealDataFolder();
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

export async function saveDesktopBackup(suggestedName: string, json: string): Promise<DesktopSaveResult | null> {
  const api = getDesktopApi();
  if (!api) return null;
  return api.saveBackup(sanitizeBackupFilename(suggestedName), json);
}

export async function openDesktopBackup(): Promise<DesktopOpenResult | null> {
  const api = getDesktopApi();
  if (!api) return null;
  return api.openBackup();
}

export async function writeDesktopSnapshot(json: string): Promise<boolean> {
  const api = getDesktopApi();
  if (!api) return false;
  try {
    const res = await api.writeSnapshot(json);
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

export async function getDesktopSyncStatus(): Promise<DesktopSyncStatus | null> {
  const api = getDesktopApi();
  if (!api?.syncGetStatus) return null;
  try {
    return await api.syncGetStatus();
  } catch {
    return null;
  }
}

export async function chooseDesktopSyncFolder(): Promise<DesktopSyncChooseResult | null> {
  const api = getDesktopApi();
  if (!api?.syncChooseFolder) return null;
  try {
    return await api.syncChooseFolder();
  } catch (err) {
    return { status: 'error', error: String(err) };
  }
}

export async function updateDesktopSyncConfig(patch: {
  autoSync?: boolean;
}): Promise<DesktopSyncStatus | null> {
  const api = getDesktopApi();
  if (!api?.syncUpdateConfig) return null;
  try {
    return await api.syncUpdateConfig(patch);
  } catch {
    return null;
  }
}

export async function clearDesktopSyncFolder(): Promise<DesktopSyncStatus | null> {
  const api = getDesktopApi();
  if (!api?.syncClearFolder) return null;
  try {
    return await api.syncClearFolder();
  } catch {
    return null;
  }
}

export async function revealDesktopSyncFolder(): Promise<boolean> {
  const api = getDesktopApi();
  if (!api?.syncRevealFolder) return false;
  try {
    const res = await api.syncRevealFolder();
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

export async function readDesktopSyncFile(): Promise<DesktopSyncReadResult | null> {
  const api = getDesktopApi();
  if (!api?.syncReadFile) return null;
  try {
    return await api.syncReadFile();
  } catch (err) {
    return { status: 'error', error: String(err) };
  }
}

export async function writeDesktopSyncFile(payload: {
  json: string;
  updatedAt: string;
  deviceName: string;
  force?: boolean;
}): Promise<DesktopSyncWriteResult | null> {
  const api = getDesktopApi();
  if (!api?.syncWriteFile) return null;
  try {
    return await api.syncWriteFile(payload);
  } catch (err) {
    return { status: 'error', error: String(err) };
  }
}

export async function markDesktopSyncPulled(payload: {
  mtimeMs?: number;
  updatedAt?: string | null;
  deviceName?: string | null;
}): Promise<{ config: DesktopSyncConfig; file: DesktopSyncFileInfo } | null> {
  const api = getDesktopApi();
  if (!api?.syncMarkPulled) return null;
  try {
    return await api.syncMarkPulled(payload);
  } catch {
    return null;
  }
}
