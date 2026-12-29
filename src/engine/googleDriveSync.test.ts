import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedUniverse } from '../data/seedUniverse';
import { DEFAULT_APPEARANCE } from './appearance';
import {
  buildDriveSyncEnvelope,
  clampDriveIntervalMinutes,
  decideDriveSyncAction,
  DEFAULT_DRIVE_SYNC_PREFS,
  DRIVE_SYNC_FORMAT,
  parseDriveSyncEnvelope,
  sanitizeDriveSyncPrefs,
} from './googleDriveSync';
import { buildSyncEnvelope } from './syncFolder';

test('clampDriveIntervalMinutes respects 1..1440 range and handles invalid values', () => {
  assert.equal(clampDriveIntervalMinutes(0), 1);
  assert.equal(clampDriveIntervalMinutes(-10), 1);
  assert.equal(clampDriveIntervalMinutes(5.6), 6);
  assert.equal(clampDriveIntervalMinutes(1440), 1440);
  assert.equal(clampDriveIntervalMinutes(9999), 1440);
  assert.equal(clampDriveIntervalMinutes('invalid'), DEFAULT_DRIVE_SYNC_PREFS.intervalMinutes);
  assert.equal(clampDriveIntervalMinutes(null), DEFAULT_DRIVE_SYNC_PREFS.intervalMinutes);
});

test('sanitizeDriveSyncPrefs normalizes mode, interval, and optional metadata', () => {
  assert.deepEqual(sanitizeDriveSyncPrefs(null), DEFAULT_DRIVE_SYNC_PREFS);

  const sanitized = sanitizeDriveSyncPrefs({
    mode: 'interval',
    intervalMinutes: 30,
    folderId: 'folder-123',
    fileId: 'file-456',
    lastSyncedAt: '2026-12-29T10:00:00.000Z',
    lastSyncedRemoteTime: '2026-12-29T09:59:00.000Z',
    lastSyncedDevice: 'Web (Linux)',
  });
  assert.equal(sanitized.mode, 'interval');
  assert.equal(sanitized.intervalMinutes, 30);
  assert.equal(sanitized.folderId, 'folder-123');
  assert.equal(sanitized.fileId, 'file-456');
  assert.equal(sanitized.lastSyncedDevice, 'Web (Linux)');

  const fallbackMode = sanitizeDriveSyncPrefs({ mode: 'bogus', intervalMinutes: 0, folderId: '  ' });
  assert.equal(fallbackMode.mode, 'manual');
  assert.equal(fallbackMode.intervalMinutes, 1);
  assert.equal(fallbackMode.folderId, null);
});

test('buildDriveSyncEnvelope and parseDriveSyncEnvelope round-trip full universe + appearance + bg image', () => {
  const universe = createSeedUniverse();
  const sampleBgDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const envelope = buildDriveSyncEnvelope(
    universe,
    {
      settings: {
        ...DEFAULT_APPEARANCE,
        themePreset: 'nebula',
        language: 'en',
        bgImageName: 'nebula.png',
      },
      bgImageDataUrl: sampleBgDataUrl,
      bgImageMimeType: 'image/png',
    },
    'Web (Windows)',
    '2026-12-29T12:00:00.000Z'
  );

  assert.equal(envelope.format, DRIVE_SYNC_FORMAT);
  const parsed = parseDriveSyncEnvelope(JSON.stringify(envelope));
  assert.ok(parsed);
  assert.equal(parsed.format, DRIVE_SYNC_FORMAT);
  assert.equal(parsed.deviceName, 'Web (Windows)');
  assert.equal(parsed.updatedAt, '2026-12-29T12:00:00.000Z');
  assert.equal(parsed.data.nodes.length, universe.nodes.length);
  assert.ok(parsed.appearance);
  assert.equal(parsed.appearance.settings.themePreset, 'nebula');
  assert.equal(parsed.appearance.settings.language, 'en');
  assert.equal(parsed.appearance.bgImageDataUrl, sampleBgDataUrl);
  assert.equal(parsed.appearance.bgImageMimeType, 'image/png');
});

test('parseDriveSyncEnvelope accepts nexus-sync-v1 and legacy raw UniverseData and rejects invalid JSON', () => {
  const universe = createSeedUniverse();

  const v1 = buildSyncEnvelope(universe, 'NEXUS Desktop', '2026-12-28T08:00:00.000Z');
  const parsedV1 = parseDriveSyncEnvelope(JSON.stringify(v1));
  assert.ok(parsedV1);
  assert.equal(parsedV1.appearance, null);
  assert.equal(parsedV1.deviceName, 'NEXUS Desktop');
  assert.equal(parsedV1.data.galaxies.length, universe.galaxies.length);

  const parsedLegacy = parseDriveSyncEnvelope(JSON.stringify(universe));
  assert.ok(parsedLegacy);
  assert.equal(parsedLegacy.format, 'legacy');
  assert.equal(parsedLegacy.appearance, null);

  assert.equal(parseDriveSyncEnvelope('{not-json'), null);
  assert.equal(parseDriveSyncEnvelope(JSON.stringify({ hello: 'world' })), null);
});

test('decideDriveSyncAction handles missing remote, newer remote, dirty local, and up-to-date states', () => {
  assert.equal(
    decideDriveSyncAction({
      remoteExists: false,
      remoteModifiedTime: null,
      remoteUpdatedAt: null,
      lastSyncedRemoteTime: null,
      lastSyncedAt: null,
      hasLocalDirtyChanges: false,
    }),
    'push'
  );

  assert.equal(
    decideDriveSyncAction({
      remoteExists: true,
      remoteModifiedTime: '2026-12-29T12:10:00.000Z',
      remoteUpdatedAt: '2026-12-29T12:10:00.000Z',
      lastSyncedRemoteTime: '2026-12-29T12:00:00.000Z',
      lastSyncedAt: '2026-12-29T12:00:00.000Z',
      hasLocalDirtyChanges: false,
    }),
    'pull'
  );

  assert.equal(
    decideDriveSyncAction({
      remoteExists: true,
      remoteModifiedTime: '2026-12-29T12:00:00.000Z',
      remoteUpdatedAt: '2026-12-29T12:00:00.000Z',
      lastSyncedRemoteTime: '2026-12-29T12:00:00.000Z',
      lastSyncedAt: '2026-12-29T12:00:00.000Z',
      hasLocalDirtyChanges: true,
    }),
    'push'
  );

  assert.equal(
    decideDriveSyncAction({
      remoteExists: true,
      remoteModifiedTime: '2026-12-29T12:00:00.000Z',
      remoteUpdatedAt: '2026-12-29T12:00:00.000Z',
      lastSyncedRemoteTime: '2026-12-29T12:00:00.000Z',
      lastSyncedAt: '2026-12-29T12:00:00.000Z',
      hasLocalDirtyChanges: false,
    }),
    'noop'
  );
});
