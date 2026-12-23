import type { UniverseData } from '../types/nexus';

const STORAGE_KEY = 'nexus_universe_v1';

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadUniverse(): UniverseData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return validateUniverseData(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveUniverse(data: UniverseData): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Limite de armazenamento local atingido. Remova anexos pesados ou exporte um backup.',
    };
  }
}

export function validateUniverseData(value: unknown): value is UniverseData {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    Array.isArray(obj.galaxies) &&
    Array.isArray(obj.nodes) &&
    Array.isArray(obj.connections) &&
    Array.isArray(obj.questions) &&
    Array.isArray(obj.reviewHistory) &&
    typeof obj.notes === 'object' &&
    obj.notes !== null &&
    typeof obj.learningStates === 'object' &&
    obj.learningStates !== null
  );
}

export function exportUniverseJson(data: UniverseData): void {
  const payload = JSON.stringify(data, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `nexus-universo-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
