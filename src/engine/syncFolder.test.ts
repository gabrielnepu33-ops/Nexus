import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedUniverse } from '../data/seedUniverse';
import {
  buildSyncEnvelope,
  decideSyncAction,
  parseSyncEnvelope,
  SYNC_ENVELOPE_FORMAT,
} from './syncFolder';

test('buildSyncEnvelope e parseSyncEnvelope preservam metadados e validam universo', () => {
  const seed = createSeedUniverse();
  const ts = '2026-12-28T17:55:00.000Z';
  const env = buildSyncEnvelope(seed, 'PC-Estudo', ts);
  assert.equal(env.format, SYNC_ENVELOPE_FORMAT);
  assert.equal(env.updatedAt, ts);
  assert.equal(env.deviceName, 'PC-Estudo');

  const parsed = parseSyncEnvelope(JSON.stringify(env));
  assert.ok(parsed);
  assert.equal(parsed.updatedAt, ts);
  assert.equal(parsed.deviceName, 'PC-Estudo');
  assert.equal(parsed.data.galaxies.length, seed.galaxies.length);
  assert.equal(parsed.data.nodes.length, seed.nodes.length);
});

test('parseSyncEnvelope aceita backup JSON legado e rejeita payload inválido', () => {
  const seed = createSeedUniverse();
  const parsedLegacy = parseSyncEnvelope(JSON.stringify(seed));
  assert.ok(parsedLegacy);
  assert.equal(parsedLegacy.updatedAt, null);
  assert.equal(parsedLegacy.data.nodes.length, seed.nodes.length);

  assert.equal(parseSyncEnvelope('{json quebrado'), null);
  assert.equal(parseSyncEnvelope(JSON.stringify({ format: SYNC_ENVELOPE_FORMAT, data: {} })), null);
});

test('decideSyncAction prioriza push quando pasta ainda não possui arquivo', () => {
  const action = decideSyncAction({
    fileExists: false,
    fileMtimeMs: 0,
    lastSyncedMtimeMs: 0,
    remoteUpdatedAt: null,
    lastSyncedUpdatedAt: null,
    hasLocalDirtyChanges: false,
  });
  assert.equal(action, 'push');
});

test('decideSyncAction puxa quando o arquivo externo é mais novo que o último ponto sincronizado', () => {
  const firstLink = decideSyncAction({
    fileExists: true,
    fileMtimeMs: 10000,
    lastSyncedMtimeMs: 0,
    remoteUpdatedAt: '2026-12-28T17:00:00.000Z',
    lastSyncedUpdatedAt: null,
    hasLocalDirtyChanges: false,
  });
  assert.equal(firstLink, 'pull');

  const remoteChanged = decideSyncAction({
    fileExists: true,
    fileMtimeMs: 25000,
    lastSyncedMtimeMs: 10000,
    remoteUpdatedAt: '2026-12-28T18:00:00.000Z',
    lastSyncedUpdatedAt: '2026-12-28T17:00:00.000Z',
    hasLocalDirtyChanges: true,
  });
  assert.equal(remoteChanged, 'pull');
});

test('decideSyncAction envia quando há mudanças locais e arquivo remoto não avançou', () => {
  const push = decideSyncAction({
    fileExists: true,
    fileMtimeMs: 10000,
    lastSyncedMtimeMs: 10000,
    remoteUpdatedAt: '2026-12-28T17:00:00.000Z',
    lastSyncedUpdatedAt: '2026-12-28T17:00:00.000Z',
    hasLocalDirtyChanges: true,
  });
  assert.equal(push, 'push');

  const noop = decideSyncAction({
    fileExists: true,
    fileMtimeMs: 10200,
    lastSyncedMtimeMs: 10000,
    remoteUpdatedAt: '2026-12-28T17:00:00.000Z',
    lastSyncedUpdatedAt: '2026-12-28T17:00:00.000Z',
    hasLocalDirtyChanges: false,
  });
  assert.equal(noop, 'noop');
});
