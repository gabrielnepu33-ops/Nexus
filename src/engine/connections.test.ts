import test from 'node:test';
import assert from 'node:assert/strict';
import type { KnowledgeConnection, KnowledgeNode } from '../types/nexus';
import {
  getConnectionCurveGeometry,
  hitTestConnection,
  isCrossGalaxyConnection,
} from './connections';

const nodes: KnowledgeNode[] = [
  {
    id: 'a',
    galaxyId: 'g1',
    parentId: null,
    name: 'A',
    description: '',
    nodeType: 'system',
    category: '',
    tags: [],
    positionX: 0,
    positionY: 0,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'b',
    galaxyId: 'g1',
    parentId: null,
    name: 'B',
    description: '',
    nodeType: 'planet',
    category: '',
    tags: [],
    positionX: 200,
    positionY: 0,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'c',
    galaxyId: 'g2',
    parentId: null,
    name: 'C',
    description: '',
    nodeType: 'system',
    category: '',
    tags: [],
    positionX: 0,
    positionY: 300,
    createdAt: '',
    updatedAt: '',
  },
];

const connections: KnowledgeConnection[] = [
  { id: 'c_same', sourceNodeId: 'a', targetNodeId: 'b', connectionType: 'related', label: 'Mesma galáxia' },
  { id: 'c_cross', sourceNodeId: 'a', targetNodeId: 'c', connectionType: 'application', label: 'Entre galáxias' },
];

test('isCrossGalaxyConnection diferencia ligações na mesma galáxia de ligações entre galáxias', () => {
  assert.equal(isCrossGalaxyConnection(nodes[0], nodes[1]), false);
  assert.equal(isCrossGalaxyConnection(nodes[0], nodes[2]), true);
});

test('hitTestConnection detecta clique sobre a curva da conexão visível', () => {
  const geomSame = getConnectionCurveGeometry(nodes[0], nodes[1]);
  const hitSame = hitTestConnection(geomSame.labelX, geomSame.labelY, connections, nodes, 1);
  assert.equal(hitSame?.id, 'c_same');

  const geomCross = getConnectionCurveGeometry(nodes[0], nodes[2]);
  const hitCross = hitTestConnection(geomCross.labelX, geomCross.labelY, connections, nodes, 1);
  assert.equal(hitCross?.id, 'c_cross');

  const miss = hitTestConnection(500, 500, connections, nodes, 1);
  assert.equal(miss, null);
});

test('hitTestConnection ignora conexões ligadas a astros ocultos pelo zoom', () => {
  const geomSame = getConnectionCurveGeometry(nodes[0], nodes[1]);
  const hitHidden = hitTestConnection(
    geomSame.labelX,
    geomSame.labelY,
    connections,
    nodes,
    1,
    (node) => node.id !== 'b'
  );
  assert.equal(hitHidden, null);
});
