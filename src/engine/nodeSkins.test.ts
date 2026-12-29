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
  assert.equal(isValidSkinForType('white_dwarf', 'sirius_b'), true);
  assert.equal(isValidSkinForType('white_dwarf', 'gargantua'), false);
  assert.equal(isValidSkinForType('neutron_star', 'magnetar'), true);
  assert.equal(isValidSkinForType('neutron_star', 'crystallized'), false);
  assert.equal(isValidSkinForType('black_hole', 'gargantua'), true);
  assert.equal(isValidSkinForType('black_hole', 'quasar'), true);
  assert.equal(isValidSkinForType('black_hole', 'magnetar'), false);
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
  // Astros avançados e compactos resolvem seus padrões corretamente
  assert.equal(resolveNodeSkinId('white_dwarf', undefined, globalSkins), 'sirius_b');
  assert.equal(resolveNodeSkinId('neutron_star', 'kilonova', globalSkins), 'kilonova');
  assert.equal(resolveNodeSkinId('black_hole', 'ringed_gas', globalSkins), 'gargantua');
  // Fallback final quando nem global é fornecido
  assert.equal(resolveNodeSkinId('system', undefined, undefined), DEFAULT_NODE_SKINS.system);
});
