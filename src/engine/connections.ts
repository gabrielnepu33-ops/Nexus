import type { KnowledgeConnection, KnowledgeNode } from '../types/nexus';

export interface ConnectionGeometry {
  crossGalaxy: boolean;
  mx: number;
  my: number;
  labelX: number;
  labelY: number;
}

/**
 * Indica se a conexão atravessa galáxias diferentes (linha pontilhada)
 * ou liga astros dentro da mesma galáxia (linha contínua).
 */
export function isCrossGalaxyConnection(
  src: Pick<KnowledgeNode, 'galaxyId'>,
  tgt: Pick<KnowledgeNode, 'galaxyId'>
): boolean {
  return src.galaxyId !== tgt.galaxyId;
}

/**
 * Calcula o ponto de controle da curva quadrática e a posição do rótulo da conexão.
 */
export function getConnectionCurveGeometry(
  src: Pick<KnowledgeNode, 'galaxyId' | 'positionX' | 'positionY'>,
  tgt: Pick<KnowledgeNode, 'galaxyId' | 'positionX' | 'positionY'>
): ConnectionGeometry {
  const crossGalaxy = isCrossGalaxyConnection(src, tgt);
  const dx = tgt.positionX - src.positionX;
  const dy = tgt.positionY - src.positionY;
  const dist = Math.hypot(dx, dy) || 1;
  const curveOffset = crossGalaxy ? Math.min(75, dist * 0.14) : Math.min(36, dist * 0.12);
  const mx = (src.positionX + tgt.positionX) / 2 - (dy / dist) * curveOffset;
  const my = (src.positionY + tgt.positionY) / 2 + (dx / dist) * curveOffset;

  return {
    crossGalaxy,
    mx,
    my,
    labelX: 0.25 * src.positionX + 0.5 * mx + 0.25 * tgt.positionX,
    labelY: 0.25 * src.positionY + 0.5 * my + 0.25 * tgt.positionY,
  };
}

function distancePointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const projX = ax + t * abx;
  const projY = ay + t * aby;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Calcula a menor distância entre um ponto e uma curva de Bézier quadrática.
 */
export function distanceToQuadraticBezier(
  px: number,
  py: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  steps = 20
): number {
  let minDist = Infinity;
  let prevX = x0;
  let prevY = y0;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const nx = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
    const ny = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
    const d = distancePointToSegment(px, py, prevX, prevY, nx, ny);
    if (d < minDist) minDist = d;
    prevX = nx;
    prevY = ny;
  }

  return minDist;
}

/**
 * Localiza a conexão visível mais próxima do ponteiro no espaço do universo.
 */
export function hitTestConnection(
  worldX: number,
  worldY: number,
  connections: KnowledgeConnection[],
  nodes: KnowledgeNode[],
  zoom: number,
  isNodeVisible: (node: KnowledgeNode) => boolean = () => true
): KnowledgeConnection | null {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const threshold = Math.max(8, 12 / Math.max(0.2, zoom));

  let bestConn: KnowledgeConnection | null = null;
  let bestDist = threshold;

  for (const conn of connections) {
    const src = nodeMap.get(conn.sourceNodeId);
    const tgt = nodeMap.get(conn.targetNodeId);
    if (!src || !tgt) continue;
    if (!isNodeVisible(src) || !isNodeVisible(tgt)) continue;

    const geom = getConnectionCurveGeometry(src, tgt);
    const d = distanceToQuadraticBezier(
      worldX,
      worldY,
      src.positionX,
      src.positionY,
      geom.mx,
      geom.my,
      tgt.positionX,
      tgt.positionY
    );

    if (d <= bestDist) {
      bestDist = d;
      bestConn = conn;
    }
  }

  return bestConn;
}
