import test from 'node:test';
import assert from 'node:assert/strict';
import { isNativeDesktop, sanitizeBackupFilename } from './desktopBridge';

test('sanitizeBackupFilename remove caracteres inválidos e garante extensão .json', () => {
  assert.equal(sanitizeBackupFilename('Meu Universo: 2026/12?'), 'Meu-Universo--2026-12-.json');
  assert.equal(sanitizeBackupFilename('backup.json'), 'backup.json');
  assert.equal(sanitizeBackupFilename('   '), 'nexus-universo.json');
});

test('isNativeDesktop retorna false no ambiente sem Electron', () => {
  assert.equal(isNativeDesktop(), false);
});
