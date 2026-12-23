import test from 'node:test';
import assert from 'node:assert/strict';
import type { KnowledgeNode, NodeType } from '../types/nexus';
import {
  diffNodePositionUpdates,
  getMinSeparationBetweenNodes,
  resolveNodeOverlaps,
  selectNodesInMarquee,
} from './collision';
import { createSeedUniverse } from '../data/seedUniverse';

function makeNode(
  id: string,
  x: number,
  y: number,
  nodeType: NodeType = 'planet'
): KnowledgeNode {
  const now = '2026-01-01T00:00:00.000Z';
  return {
    id,
    galaxyId: 'gal_1',
    parentId: null,
    name: id,
    description: '',
    nodeType,
    category: 'Geral',
    tags: [],
    positionX: x,
    positionY: y,
    createdAt: now,
    updatedAt: now,
  };
}

test('empurra o astro parado quando outro astro é solto sobre ele', () => {
  const moved = makeNode('a', 100, 100, 'planet');
  const stationary = makeNode('b', 112, 104, 'planet');

  const resolved = resolveNodeOverlaps([moved, stationary], {
    anchorIds: ['a'],
    zoom: 1,
  });

  const posA = resolved.get('a')!;
  const posB = resolved.get('b')!;
  assert.deepEqual(posA, { x: 100, y: 100 }, 'Astro ancorado permanece onde foi solto');
  const dist = Math.hypot(posB.x - posA.x, posB.y - posA.y);
  const minSep = getMinSeparationBetweenNodes(moved, stationary, { zoom: 1 });
  assert.ok(dist >= minSep - 1.5, `Distância final (${dist}) deve ser >= ${minSep}`);
});

test('separa deterministicamente dois astros exatamente na mesma coordenada', () => {
  const a = makeNode('a', 200, 200, 'system');
  const b = makeNode('b', 200, 200, 'planet');

  const resolved = resolveNodeOverlaps([a, b], {
    anchorIds: ['a'],
    zoom: 1,
  });

  const posA = resolved.get('a')!;
  const posB = resolved.get('b')!;
  const dist = Math.hypot(posB.x - posA.x, posB.y - posA.y);
  assert.ok(!Number.isNaN(dist) && dist >= 65, `Deve separar sem NaN: dist=${dist}`);
});

test('propaga empurrão em cascata quando um astro empurrado atinge um terceiro', () => {
  const a = makeNode('a', 0, 0, 'planet');
  const b = makeNode('b', 20, 0, 'planet');
  const c = makeNode('c', 78, 0, 'planet');

  const resolved = resolveNodeOverlaps([a, b, c], {
    anchorIds: ['a'],
    zoom: 1,
  });

  const pA = resolved.get('a')!;
  const pB = resolved.get('b')!;
  const pC = resolved.get('c')!;
  const minSep = getMinSeparationBetweenNodes(a, b, { zoom: 1 });

  assert.ok(Math.hypot(pB.x - pA.x, pB.y - pA.y) >= minSep - 1.5);
  assert.ok(Math.hypot(pC.x - pB.x, pC.y - pB.y) >= minSep - 1.5);
  assert.ok(Math.hypot(pC.x - pA.x, pC.y - pA.y) >= minSep - 1.5);
});

test('movimento em grupo preserva posições relativas dos selecionados e empurra apenas terceiros', () => {
  const sel1 = makeNode('s1', 100, 100, 'planet');
  const sel2 = makeNode('s2', 220, 100, 'planet');
  const other = makeNode('other', 235, 105, 'planet');

  const resolved = resolveNodeOverlaps([sel1, sel2, other], {
    anchorIds: ['s1', 's2'],
    zoom: 1,
  });

  assert.deepEqual(resolved.get('s1'), { x: 100, y: 100 });
  assert.deepEqual(resolved.get('s2'), { x: 220, y: 100 });
  const pOther = resolved.get('other')!;
  const dist = Math.hypot(pOther.x - 220, pOther.y - 100);
  const minSep = getMinSeparationBetweenNodes(sel2, other, { zoom: 1 });
  assert.ok(dist >= minSep - 1.5);
});

test('não altera nenhum astro do universo inicial quando não há sobreposição', () => {
  const seed = createSeedUniverse();
  const resolved = resolveNodeOverlaps(seed.nodes, { zoom: 1 });
  const diff = diffNodePositionUpdates(seed.nodes, resolved);
  assert.equal(diff.length, 0);
});

test('não empurra planetas ocultos pelo zoom quando um sistema em zoom-out passa longe do centro real', () => {
  const sys = makeNode('sys', 0, 0, 'system');
  const hiddenPlanet = makeNode('p1', 160, 0, 'planet');

  const resolved = resolveNodeOverlaps([sys, hiddenPlanet], {
    anchorIds: ['sys'],
    zoom: 0.25,
    isInteractiveNode: (n) => n.nodeType === 'system',
  });

  assert.deepEqual(resolved.get('p1'), { x: 160, y: 0 });
});

test('selectNodesInMarquee retorna apenas astros interativos dentro ou tocando o retângulo', () => {
  const nodes = [
    makeNode('inside', 100, 100, 'planet'),
    makeNode('edge', 210, 100, 'planet'), // r=24 toca x=200
    makeNode('outside', 400, 400, 'planet'),
    makeNode('hiddenMoon', 120, 120, 'moon'),
  ];

  const selected = selectNodesInMarquee(
    nodes,
    { x1: 50, y1: 50, x2: 200, y2: 200 },
    1,
    (n) => n.nodeType !== 'moon'
  );

  assert.deepEqual(selected, ['inside', 'edge']);
});
