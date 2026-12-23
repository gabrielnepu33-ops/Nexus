import type { KnowledgeNode } from '../types/nexus';
import { getZoomOutRadiusMultiplier } from './semanticZoom';
import { getNodeRadius } from './universeLayout';

export interface NodePositionUpdate {
  id: string;
  x: number;
  y: number;
}

export interface ResolveOverlapOptions {
  /** IDs dos astros recém-movidos ou recém-criados (mantidos fixos ao empurrar os demais) */
  anchorIds?: Iterable<string>;
  /** Zoom atual da câmera para considerar ampliações visuais quando ambos os astros estão visíveis */
  zoom?: number;
  /** Predicado informando se o astro está visível/interativo no zoom atual */
  isInteractiveNode?: (node: KnowledgeNode) => boolean;
  /** Margem extra em unidades do mundo entre as bordas dos astros */
  padding?: number;
  /** Número máximo de iterações para resolver empurrões em cascata */
  maxIterations?: number;
}

export interface MarqueeRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function getEffectiveCollisionRadius(
  node: KnowledgeNode,
  zoom = 1,
  useZoomScale = false
): number {
  const base = getNodeRadius(node.nodeType);
  if (!useZoomScale) return base;
  return base * getZoomOutRadiusMultiplier(node.nodeType, zoom);
}

export function getMinSeparationBetweenNodes(
  a: KnowledgeNode,
  b: KnowledgeNode,
  options?: Pick<ResolveOverlapOptions, 'zoom' | 'isInteractiveNode' | 'padding'>
): number {
  const zoom = options?.zoom ?? 1;
  const padding = options?.padding ?? 16;
  const interactiveFn = options?.isInteractiveNode;
  const bothInteractive = interactiveFn ? interactiveFn(a) && interactiveFn(b) : true;

  const rA = getEffectiveCollisionRadius(a, zoom, bothInteractive);
  const rB = getEffectiveCollisionRadius(b, zoom, bothInteractive);
  const scaledPad = bothInteractive
    ? Math.min(24, padding / Math.max(zoom, 0.45))
    : padding;

  return rA + rB + scaledPad;
}

/**
 * Resolve sobreposições entre círculos empurrando os astros atingidos para fora,
 * preservando ao máximo os astros ancorados (movidos/criados pelo usuário) e
 * propagando em cascata caso um astro empurrado atinja outro.
 */
export function resolveNodeOverlaps(
  nodes: KnowledgeNode[],
  options: ResolveOverlapOptions = {}
): Map<string, { x: number; y: number }> {
  const anchorSet = new Set(options.anchorIds ?? []);
  const maxIterations = options.maxIterations ?? 32;

  const pos = nodes.map((n) => ({
    node: n,
    x: n.positionX,
    y: n.positionY,
  }));

  for (let iter = 0; iter < maxIterations; iter++) {
    let anyMoved = false;

    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const a = pos[i];
        const b = pos[j];

        const minDist = getMinSeparationBetweenNodes(a.node, b.node, options);
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);

        if (dist >= minDist - 0.01) continue;

        let nx: number;
        let ny: number;
        if (dist < 0.001) {
          const fallbackAngle = ((i + 1) * 2.399963 + (j + 1) * 1.13) % (Math.PI * 2);
          nx = Math.cos(fallbackAngle);
          ny = Math.sin(fallbackAngle);
          dist = 0;
        } else {
          nx = dx / dist;
          ny = dy / dist;
        }

        const overlap = minDist - dist + 0.5;
        const aAnchor = anchorSet.has(a.node.id);
        const bAnchor = anchorSet.has(b.node.id);

        if (aAnchor && !bAnchor) {
          b.x += nx * overlap;
          b.y += ny * overlap;
        } else if (bAnchor && !aAnchor) {
          a.x -= nx * overlap;
          a.y -= ny * overlap;
        } else {
          a.x -= nx * overlap * 0.5;
          a.y -= ny * overlap * 0.5;
          b.x += nx * overlap * 0.5;
          b.y += ny * overlap * 0.5;
        }
        anyMoved = true;
      }
    }

    if (!anyMoved) break;
  }

  // Arredonda mantendo separação mínima após o arredondamento
  const result = new Map<string, { x: number; y: number }>();
  for (const item of pos) {
    result.set(item.node.id, {
      x: Math.round(item.x),
      y: Math.round(item.y),
    });
  }

  return result;
}

/**
 * Retorna apenas as alterações de posição em relação ao array original de nós.
 */
export function diffNodePositionUpdates(
  originalNodes: KnowledgeNode[],
  resolvedMap: Map<string, { x: number; y: number }>
): NodePositionUpdate[] {
  const updates: NodePositionUpdate[] = [];
  for (const node of originalNodes) {
    const next = resolvedMap.get(node.id);
    if (!next) continue;
    if (next.x !== Math.round(node.positionX) || next.y !== Math.round(node.positionY)) {
      updates.push({ id: node.id, x: next.x, y: next.y });
    }
  }
  return updates;
}

/**
 * Seleciona os IDs dos astros visíveis/interativos que intersectam um retângulo de seleção em mundo.
 */
export function selectNodesInMarquee(
  nodes: KnowledgeNode[],
  rect: MarqueeRect,
  zoom = 1,
  isInteractiveNode?: (node: KnowledgeNode) => boolean
): string[] {
  const minX = Math.min(rect.x1, rect.x2);
  const maxX = Math.max(rect.x1, rect.x2);
  const minY = Math.min(rect.y1, rect.y2);
  const maxY = Math.max(rect.y1, rect.y2);

  const selected: string[] = [];
  for (const node of nodes) {
    if (isInteractiveNode && !isInteractiveNode(node)) continue;
    const r = getEffectiveCollisionRadius(node, zoom, true);
    const closestX = Math.max(minX, Math.min(node.positionX, maxX));
    const closestY = Math.max(minY, Math.min(node.positionY, maxY));
    const dx = node.positionX - closestX;
    const dy = node.positionY - closestY;
    if (dx * dx + dy * dy <= r * r) {
      selected.push(node.id);
    }
  }
  return selected;
}
