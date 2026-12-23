import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NODE_SKINS,
  isValidSkinForType,
  resolveNodeSkinId,
} from './nodeSkins';

test('isValidSkinForType valida corretamente cada denominação espacial', () => {
  assert.equal(isValidSkinForType('system', 'pulsar'), true);
  assert.equal(isValidSkinForType('system', 'ringed_gas'), false);
  assert.equal(isValidSkinForType('planet', 'ringed_gas'), true);
  assert.equal(isValidSkinForType('planet', 'cratered'), false);
  assert.equal(isValidSkinForType('moon', 'volcanic'), true);
  assert.equal(isValidSkinForType('star', 'supernova'), true);
});

test('resolveNodeSkinId prioriza skin individual válida e cai no padrão global quando ausente ou incompatível', () => {
  const globalSkins = {
    ...DEFAULT_NODE_SKINS,
    planet: 'ice_world' as const,
  };

  // Override individual válido tem prioridade
  assert.equal(resolveNodeSkinId('planet', 'ringed_gas', globalSkins), 'ringed_gas');
  // Sem override usa a skin global do tipo
  assert.equal(resolveNodeSkinId('planet', undefined, globalSkins), 'ice_world');
  // Override incompatível com o tipo espacial (ex.: astro mudou de planeta para lua) cai no padrão global do novo tipo
  assert.equal(resolveNodeSkinId('moon', 'ringed_gas', globalSkins), DEFAULT_NODE_SKINS.moon);
  // Fallback final quando nem global é fornecido
  assert.equal(resolveNodeSkinId('system', undefined, undefined), DEFAULT_NODE_SKINS.system);
});
