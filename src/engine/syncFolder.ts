import type { UniverseData } from '../types/nexus';
import { validateUniverseData } from './storage';

export const SYNC_ENVELOPE_FORMAT = 'nexus-sync-v1';
export const SYNC_FILE_NAME = 'nexus-sync.json';

export interface SyncEnvelope {
  format: typeof SYNC_ENVELOPE_FORMAT;
  updatedAt: string;
  deviceName: string;
  data: UniverseData;
}

export interface ParsedSyncPayload {
  updatedAt: string | null;
  deviceName: string | null;
  data: UniverseData;
}

export type SyncDecision = 'push' | 'pull' | 'noop';

/**
 * Empacota os dados portáveis do universo em um envelope versionado com carimbo de data/hora e dispositivo.
 */
export function buildSyncEnvelope(
  data: UniverseData,
  deviceName: string,
  updatedAt: string = new Date().toISOString()
): SyncEnvelope {
  return {
    format: SYNC_ENVELOPE_FORMAT,
    updatedAt,
    deviceName: deviceName.trim() || 'desktop',
    data,
  };
}

/**
 * Aceita tanto o envelope `nexus-sync-v1` quanto um backup JSON simples do NEXUS.
 */
export function parseSyncEnvelope(rawJson: string): ParsedSyncPayload | null {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    if (parsed.format === SYNC_ENVELOPE_FORMAT && parsed.data && typeof parsed.data === 'object') {
      if (!validateUniverseData(parsed.data)) return null;
      return {
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        deviceName: typeof parsed.deviceName === 'string' ? parsed.deviceName : null,
        data: parsed.data,
      };
    }

    if (!validateUniverseData(parsed)) return null;
    return {
      updatedAt: null,
      deviceName: null,
      data: parsed,
    };
  } catch {
    return null;
  }
}

/**
 * Decide a direção segura de sincronização com base no arquivo na pasta e no último ponto sincronizado local.
 */
export function decideSyncAction(params: {
  fileExists: boolean;
  fileMtimeMs: number;
  lastSyncedMtimeMs: number;
  remoteUpdatedAt: string | null;
  lastSyncedUpdatedAt: string | null;
  hasLocalDirtyChanges: boolean;
}): SyncDecision {
  const {
    fileExists,
    fileMtimeMs,
    lastSyncedMtimeMs,
    remoteUpdatedAt,
    lastSyncedUpdatedAt,
    hasLocalDirtyChanges,
  } = params;

  if (!fileExists) {
    return 'push';
  }

  const mtimeIsNewer =
    lastSyncedMtimeMs <= 0 ? fileMtimeMs > 0 : fileMtimeMs > lastSyncedMtimeMs + 500;

  let updatedAtIsNewer = false;
  if (remoteUpdatedAt) {
    const remoteMs = Date.parse(remoteUpdatedAt);
    const localMs = lastSyncedUpdatedAt ? Date.parse(lastSyncedUpdatedAt) : NaN;
    if (Number.isFinite(remoteMs)) {
      if (!Number.isFinite(localMs)) {
        updatedAtIsNewer = true;
      } else {
        updatedAtIsNewer = remoteMs > localMs + 500;
      }
    }
  }

  if (mtimeIsNewer || updatedAtIsNewer) {
    return 'pull';
  }

  if (hasLocalDirtyChanges) {
    return 'push';
  }

  return 'noop';
}
