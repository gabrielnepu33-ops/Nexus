export interface DesktopInfo {
  isDesktop: true;
  platform: string;
  dataPath: string;
  appVersion: string;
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
