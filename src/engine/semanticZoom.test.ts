import test from 'node:test';
import assert from 'node:assert/strict';
import type { KnowledgeNode } from '../types/nexus';
import {
  computeHiddenDirectChildCounts,
  getActiveZoomLayer,
  getNodeZoomVisibility,
  getRecommendedFocusZoom,
  NODE_ZOOM_BANDS,
} from './semanticZoom';

function makeNode(
  id: string,
  nodeType: KnowledgeNode['nodeType'],
  galaxyId: string,
  parentId: string | null = null
): KnowledgeNode {
  return {
    id,
    galaxyId,
    parentId,
    name: id,
    description: '',
    nodeType,
    category: '',
    tags: [],
    positionX: 0,
    positionY: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

test('semanticZoom mantém sistemas solares sempre visíveis e oculta menores ao afastar', () => {
  const sys = getNodeZoomVisibility('system', 0.22, true);
  assert.equal(sys.visible, true);
  assert.equal(sys.opacity, 1);
  assert.equal(sys.interactive, true);

  const planetFar = getNodeZoomVisibility('planet', 0.36, true);
  assert.equal(planetFar.visible, false);
  assert.equal(planetFar.opacity, 0);
  assert.equal(planetFar.interactive, false);

  const starFar = getNodeZoomVisibility('star', 0.56, true);
  assert.equal(starFar.visible, false);

  const moonMid = getNodeZoomVisibility('moon', 0.78, true);
  assert.equal(moonMid.visible, false);
});

test('semanticZoom revela progressivamente planetas, estrelas e luas com transição suave', () => {
  const midPlanetZoom = (NODE_ZOOM_BANDS.planet.fadeInStart + NODE_ZOOM_BANDS.planet.fadeInEnd) / 2;
  const planetMid = getNodeZoomVisibility('planet', midPlanetZoom, true);
  assert.equal(planetMid.visible, true);
  assert.ok(planetMid.opacity > 0.3 && planetMid.opacity < 0.7);
  assert.ok(planetMid.scale > 0.8 && planetMid.scale < 1);

  assert.equal(getNodeZoomVisibility('planet', 0.56, true).opacity, 1);
  assert.equal(getNodeZoomVisibility('star', 0.78, true).opacity, 1);
  assert.equal(getNodeZoomVisibility('moon', 1.05, true).opacity, 1);
});

test('semanticZoom respeita modo desativado e forceVisible para nós selecionados', () => {
  const moonDisabled = getNodeZoomVisibility('moon', 0.22, false);
  assert.equal(moonDisabled.visible, true);
  assert.equal(moonDisabled.opacity, 1);
  assert.equal(moonDisabled.interactive, true);

  const moonForced = getNodeZoomVisibility('moon', 0.22, true, true);
  assert.equal(moonForced.visible, true);
  assert.equal(moonForced.opacity, 1);
  assert.equal(moonForced.interactive, true);
});

test('getActiveZoomLayer e getRecommendedFocusZoom acompanham a hierarquia espacial', () => {
  assert.equal(getActiveZoomLayer(0.32), 'system');
  assert.equal(getActiveZoomLayer(0.56), 'planet');
  assert.equal(getActiveZoomLayer(0.78), 'star');
  assert.equal(getActiveZoomLayer(1.12), 'moon');

  assert.ok(getRecommendedFocusZoom('moon', true) > NODE_ZOOM_BANDS.moon.fadeInEnd);
  assert.ok(getRecommendedFocusZoom('star', true) > NODE_ZOOM_BANDS.star.fadeInEnd);
  assert.ok(getRecommendedFocusZoom('planet', true) > NODE_ZOOM_BANDS.planet.fadeInEnd);
});

test('computeHiddenDirectChildCounts conta apenas filhos diretos ocultos na mesma galáxia', () => {
  const nodes: KnowledgeNode[] = [
    makeNode('sys_a', 'system', 'gal_1', null),
    makeNode('p_a1', 'planet', 'gal_1', 'sys_a'),
    makeNode('p_a2', 'planet', 'gal_1', 'sys_a'),
    makeNode('m_a1', 'moon', 'gal_1', 'p_a1'),
    makeNode('m_cross', 'moon', 'gal_2', 'p_a1'), // outra galáxia: ignorado
  ];

  // Zoom 0.36: planetas ocultos => sistema conta 2 filhos diretos ocultos
  const far = computeHiddenDirectChildCounts(nodes, 0.36, true);
  assert.equal(far.sys_a, 2);
  assert.equal(far.p_a1, 1);

  // Zoom 0.56: planetas visíveis, lua oculta => apenas p_a1 conta 1
  const mid = computeHiddenDirectChildCounts(nodes, 0.56, true);
  assert.equal(mid.sys_a, undefined);
  assert.equal(mid.p_a1, 1);

  // Zoom 0.56 com m_a1 selecionada (sempre visível) => p_a1 fica zerado
  const midWithSelected = computeHiddenDirectChildCounts(nodes, 0.56, true, new Set(['m_a1']));
  assert.equal(midWithSelected.p_a1, undefined);

  // Zoom 1.12: tudo visível => nenhum contador
  assert.deepEqual(computeHiddenDirectChildCounts(nodes, 1.12, true), {});

  // Modo desativado => nenhum contador
  assert.deepEqual(computeHiddenDirectChildCounts(nodes, 0.22, false), {});
});
