import type { CameraState, Galaxy, KnowledgeNode, NodeType } from '../types/nexus';
import { getZoomOutRadiusMultiplier } from './semanticZoom';

export function getNodeRadius(nodeType: NodeType): number {
  switch (nodeType) {
    case 'system':
      return 34;
    case 'black_hole':
      return 36;
    case 'planet':
      return 24;
    case 'neutron_star':
      return 22;
    case 'star':
      return 20;
    case 'white_dwarf':
      return 18;
    case 'moon':
      return 16;
  }
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  camera: CameraState,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  return {
    x: (worldX - camera.x) * camera.zoom + viewportWidth / 2,
    y: (worldY - camera.y) * camera.zoom + viewportHeight / 2,
  };
}

export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: CameraState,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number } {
  return {
    x: (screenX - viewportWidth / 2) / camera.zoom + camera.x,
    y: (screenY - viewportHeight / 2) / camera.zoom + camera.y,
  };
}

export function hitTestNode(
  worldX: number,
  worldY: number,
  nodes: KnowledgeNode[],
  cameraZoom: number,
  isInteractiveNode?: (node: KnowledgeNode) => boolean
): KnowledgeNode | null {
  // Garante alvo mínimo confortável para clique/toque em qualquer nível de zoom
  const minWorldHit = 20 / Math.max(cameraZoom, 0.25);

  // Testa nós menores primeiro (luas sobre planetas) para seleção precisa
  const ordered = [...nodes]
    .filter((n) => (isInteractiveNode ? isInteractiveNode(n) : true))
    .sort(
      (a, b) =>
        getNodeRadius(a.nodeType) * getZoomOutRadiusMultiplier(a.nodeType, cameraZoom) -
        getNodeRadius(b.nodeType) * getZoomOutRadiusMultiplier(b.nodeType, cameraZoom)
    );

  for (const node of ordered) {
    const effectiveR = getNodeRadius(node.nodeType) * getZoomOutRadiusMultiplier(node.nodeType, cameraZoom);
    const r = Math.max(effectiveR + 6, minWorldHit);
    const dx = worldX - node.positionX;
    const dy = worldY - node.positionY;
    if (dx * dx + dy * dy <= r * r) {
      return node;
    }
  }
  return null;
}

export interface BoundingBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

export function computeNodesBounds(nodes: KnowledgeNode[], padding = 120): BoundingBox {
  if (nodes.length === 0) {
    return { minX: -400, maxX: 400, minY: -300, maxY: 300, centerX: 0, centerY: 0, width: 800, height: 600 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const r = getNodeRadius(node.nodeType);
    minX = Math.min(minX, node.positionX - r);
    maxX = Math.max(maxX, node.positionX + r);
    minY = Math.min(minY, node.positionY - r);
    maxY = Math.max(maxY, node.positionY + r);
  }

  minX -= padding;
  maxX += padding;
  minY -= padding;
  maxY += padding;

  return {
    minX,
    maxX,
    minY,
    maxY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    width: Math.max(100, maxX - minX),
    height: Math.max(100, maxY - minY),
  };
}

export function computeFitCamera(
  nodes: KnowledgeNode[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 150,
  galaxies?: Galaxy[]
): CameraState {
  const baseBounds = computeNodesBounds(nodes, padding);
  let { minX, maxX, minY, maxY } = baseBounds;

  if (galaxies && galaxies.length > 0 && nodes.length > 0) {
    for (const g of galaxies) {
      const members = nodes.filter((n) => n.galaxyId === g.id);
      if (members.length === 0) continue;
      const region = computeGalaxyRegion(g, nodes);
      minX = Math.min(minX, region.centerX - region.radius - 30);
      maxX = Math.max(maxX, region.centerX + region.radius + 30);
      // Espaço extra acima para o título e resumo da galáxia
      minY = Math.min(minY, region.centerY - region.radius - 85);
      maxY = Math.max(maxY, region.centerY + region.radius + 45);
    }
  }

  const width = Math.max(100, maxX - minX);
  const height = Math.max(100, maxY - minY);
  const safeW = Math.max(320, viewportWidth - 40);
  const safeH = Math.max(240, viewportHeight - 60);
  const zoomX = safeW / width;
  const zoomY = safeH / height;
  const zoom = Math.max(0.28, Math.min(1.4, Math.min(zoomX, zoomY)));

  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    zoom,
  };
}

export interface GalaxyVisualRegion {
  galaxyId: string;
  centerX: number;
  centerY: number;
  radius: number;
}

export function computeGalaxyRegion(galaxy: Galaxy, nodes: KnowledgeNode[]): GalaxyVisualRegion {
  const members = nodes.filter((n) => n.galaxyId === galaxy.id);
  if (members.length === 0) {
    return {
      galaxyId: galaxy.id,
      centerX: galaxy.centerX,
      centerY: galaxy.centerY,
      radius: 170,
    };
  }

  const centerX = members.reduce((sum, n) => sum + n.positionX, 0) / members.length;
  const centerY = members.reduce((sum, n) => sum + n.positionY, 0) / members.length;

  let maxDist = 140;
  for (const n of members) {
    const dist = Math.hypot(n.positionX - centerX, n.positionY - centerY) + getNodeRadius(n.nodeType) + 75;
    if (dist > maxDist) maxDist = dist;
  }

  return {
    galaxyId: galaxy.id,
    centerX,
    centerY,
    radius: maxDist,
  };
}

export function computeNewNodePosition(
  galaxy: Galaxy,
  parentNode: KnowledgeNode | null,
  existingNodes: KnowledgeNode[],
  nodeType: NodeType
): { x: number; y: number } {
  const anchorX = parentNode ? parentNode.positionX : galaxy.centerX;
  const anchorY = parentNode ? parentNode.positionY : galaxy.centerY;

  const siblings = existingNodes.filter(
    (n) => n.galaxyId === galaxy.id && (parentNode ? n.parentId === parentNode.id : n.parentId === null)
  );

  const baseDist = parentNode
    ? nodeType === 'moon'
      ? 92
      : 145
    : 150;

  // Distribuição angular dourada para evitar sobreposição
  const angle = siblings.length * 2.399963 + 0.4;
  const dist = baseDist + Math.floor(siblings.length / 6) * 65;

  let candidateX = Math.round(anchorX + Math.cos(angle) * dist);
  let candidateY = Math.round(anchorY + Math.sin(angle) * dist);

  // Ajuste fino caso esteja muito próximo de algum nó existente
  for (let attempt = 0; attempt < 8; attempt++) {
    const overlaps = existingNodes.some(
      (n) => Math.hypot(n.positionX - candidateX, n.positionY - candidateY) < 76
    );
    if (!overlaps) break;
    const nudgeAngle = angle + (attempt + 1) * 0.55;
    const nudgeDist = dist + attempt * 34;
    candidateX = Math.round(anchorX + Math.cos(nudgeAngle) * nudgeDist);
    candidateY = Math.round(anchorY + Math.sin(nudgeAngle) * nudgeDist);
  }

  return { x: candidateX, y: candidateY };
}
