import type { KnowledgeNode, NodeType } from '../types/nexus';

export interface ZoomBand {
  /** Zoom em que o astro começa a aparecer (opacidade = 0) */
  fadeInStart: number;
  /** Zoom em que o astro está 100% visível (opacidade = 1) */
  fadeInEnd: number;
}

export interface ZoomLayerPreset {
  id: NodeType;
  label: string;
  shortLabel: string;
  targetZoom: number;
  description: string;
}

export interface NodeZoomVisibility {
  visible: boolean;
  /** Opacidade suave de 0 a 1 */
  opacity: number;
  /** Escala suave para o astro surgir com fluidez (0.78..1) */
  scale: number;
  /** Verdadeiro quando o usuário pode clicar/selecionar este astro */
  interactive: boolean;
}

export const MIN_UNIVERSE_ZOOM = 0.22;
export const MAX_UNIVERSE_ZOOM = 2.8;
export const SYSTEM_COMPENSATION_START_ZOOM = 0.85;
export const PLANET_COMPENSATION_START_ZOOM = 0.78;

/**
 * Faixas de aparição progressiva ordenadas do maior corpo para o menor:
 * Buraco negro (r=36) / Sistema solar (r=34) -> Planeta (r=24) / Estrela de nêutrons (r=22)
 * -> Estrela (r=20) / Anã branca (r=18) -> Lua (r=16)
 */
export const NODE_ZOOM_BANDS: Record<NodeType, ZoomBand> = {
  black_hole: { fadeInStart: 0, fadeInEnd: 0 },
  system: { fadeInStart: 0, fadeInEnd: 0 },
  planet: { fadeInStart: 0.42, fadeInEnd: 0.52 },
  neutron_star: { fadeInStart: 0.42, fadeInEnd: 0.52 },
  star: { fadeInStart: 0.62, fadeInEnd: 0.76 },
  white_dwarf: { fadeInStart: 0.62, fadeInEnd: 0.76 },
  moon: { fadeInStart: 0.82, fadeInEnd: 0.98 },
};

/**
 * Presets de profundidade para o indicador interativo de camadas no HUD.
 */
export const ZOOM_LAYER_PRESETS: ZoomLayerPreset[] = [
  {
    id: 'system',
    label: 'Sistemas',
    shortLabel: 'Sist.',
    targetZoom: 0.36,
    description: 'Buracos negros e sistemas solares principais',
  },
  {
    id: 'planet',
    label: 'Planetas',
    shortLabel: 'Plan.',
    targetZoom: 0.56,
    description: 'Pilares, sistemas, planetas e estrelas de nêutrons',
  },
  {
    id: 'star',
    label: 'Estrelas',
    shortLabel: 'Estr.',
    targetZoom: 0.78,
    description: 'Inclui estrelas transversais e anãs brancas',
  },
  {
    id: 'moon',
    label: 'Tudo',
    shortLabel: 'Tudo',
    targetZoom: 1.12,
    description: 'Todos os astros, incluindo luas e subtópicos',
  },
];

/**
 * Amplia progressivamente os astros que permanecem visíveis durante o zoom-out
 * para que fiquem bem legíveis, grandes e com máxima nitidez visual na tela.
 */
export function getZoomOutRadiusMultiplier(nodeType: NodeType, zoom: number): number {
  const safeZoom = Math.max(MIN_UNIVERSE_ZOOM, zoom);
  if (nodeType === 'system' || nodeType === 'black_hole') {
    if (safeZoom >= SYSTEM_COMPENSATION_START_ZOOM) return 1;
    return Math.min(5.6, Math.pow(SYSTEM_COMPENSATION_START_ZOOM / safeZoom, 1.24));
  }
  if (nodeType === 'planet' || nodeType === 'neutron_star') {
    if (safeZoom >= PLANET_COMPENSATION_START_ZOOM) return 1;
    return Math.min(2.1, Math.pow(PLANET_COMPENSATION_START_ZOOM / safeZoom, 1.05));
  }
  if (nodeType === 'star' || nodeType === 'white_dwarf') {
    if (safeZoom >= PLANET_COMPENSATION_START_ZOOM) return 1;
    return Math.min(1.65, Math.pow(PLANET_COMPENSATION_START_ZOOM / safeZoom, 0.85));
  }
  return 1;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Calcula opacidade, escala e interatividade de um tipo de astro em dado zoom.
 */
export function getNodeZoomVisibility(
  nodeType: NodeType,
  zoom: number,
  semanticZoomEnabled: boolean,
  forceVisible = false
): NodeZoomVisibility {
  if (!semanticZoomEnabled || forceVisible || nodeType === 'system' || nodeType === 'black_hole') {
    return { visible: true, opacity: 1, scale: 1, interactive: true };
  }

  const band = NODE_ZOOM_BANDS[nodeType];
  if (zoom <= band.fadeInStart) {
    return { visible: false, opacity: 0, scale: 0.78, interactive: false };
  }
  if (zoom >= band.fadeInEnd) {
    return { visible: true, opacity: 1, scale: 1, interactive: true };
  }

  const t = (zoom - band.fadeInStart) / (band.fadeInEnd - band.fadeInStart);
  const eased = smoothstep(t);
  return {
    visible: true,
    opacity: eased,
    scale: 0.78 + 0.22 * eased,
    interactive: eased >= 0.25,
  };
}

/**
 * Retorna a camada ativa mais detalhada visível no zoom atual.
 */
export function getActiveZoomLayer(zoom: number): NodeType {
  if (zoom >= NODE_ZOOM_BANDS.moon.fadeInStart + 0.04) return 'moon';
  if (zoom >= NODE_ZOOM_BANDS.star.fadeInStart + 0.04) return 'star';
  if (zoom >= NODE_ZOOM_BANDS.planet.fadeInStart + 0.03) return 'planet';
  return 'system';
}

/**
 * Zoom mínimo recomendado para focar um astro via busca ou painel lateral,
 * garantindo que ele apareça naturalmente quando o modo "Por zoom" estiver ativo.
 */
export function getRecommendedFocusZoom(nodeType: NodeType, semanticZoomEnabled: boolean): number {
  if (!semanticZoomEnabled) return 1.05;
  switch (nodeType) {
    case 'moon':
      return 1.12;
    case 'star':
    case 'white_dwarf':
      return 0.92;
    case 'planet':
    case 'neutron_star':
      return 0.72;
    case 'system':
    case 'black_hole':
      return 0.62;
  }
}

/**
 * Conta quantos filhos diretos (na mesma galáxia) estão atualmente ocultos pelo zoom.
 * Usado para exibir um indicador sutil "+N" na borda do astro pai.
 */
export function computeHiddenDirectChildCounts(
  nodes: KnowledgeNode[],
  zoom: number,
  semanticZoomEnabled: boolean,
  alwaysVisibleIds?: Set<string>
): Record<string, number> {
  if (!semanticZoomEnabled) return {};

  const nodeMap = new Map<string, KnowledgeNode>();
  for (const n of nodes) {
    nodeMap.set(n.id, n);
  }

  const counts: Record<string, number> = {};
  for (const node of nodes) {
    if (!node.parentId) continue;
    const parent = nodeMap.get(node.parentId);
    if (!parent || parent.galaxyId !== node.galaxyId) continue;

    const vis = getNodeZoomVisibility(
      node.nodeType,
      zoom,
      true,
      alwaysVisibleIds?.has(node.id) ?? false
    );
    if (!vis.interactive) {
      counts[parent.id] = (counts[parent.id] ?? 0) + 1;
    }
  }
  return counts;
}
