import type { NodeType } from '../types/nexus';

export type SystemSkinId = 'classic' | 'solar_flare' | 'blue_giant' | 'red_dwarf' | 'pulsar';
export type PlanetSkinId = 'classic' | 'terrestrial' | 'ringed_gas' | 'gas_storm' | 'ice_world';
export type MoonSkinId = 'classic' | 'cratered' | 'crescent' | 'volcanic' | 'icy_europa';
export type StarSkinId = 'classic' | 'radiant' | 'supernova' | 'diamond';

export interface NodeSkinSelection {
  system: SystemSkinId;
  planet: PlanetSkinId;
  moon: MoonSkinId;
  star: StarSkinId;
}

export type ScoreFontId =
  | 'ibm_plex_mono'
  | 'plus_jakarta'
  | 'space_grotesk'
  | 'orbitron'
  | 'cinzel'
  | 'bebas_neue';

export interface NodeSkinOption<T extends string = string> {
  id: T;
  name: string;
  description: string;
}

export interface ScoreFontOption {
  id: ScoreFontId;
  name: string;
  styleLabel: string;
  familyCss: string; // Para CSS / canvas
  canvasFamily: string; // Nome para document.fonts.load
  weight: string;
  sizeMultiplier: number;
}

export const DEFAULT_NODE_SKINS: NodeSkinSelection = {
  system: 'solar_flare',
  planet: 'terrestrial',
  moon: 'cratered',
  star: 'radiant',
};

export const DEFAULT_SCORE_FONT: ScoreFontId = 'ibm_plex_mono';

export const NODE_SKIN_CATALOG: {
  system: NodeSkinOption<SystemSkinId>[];
  planet: NodeSkinOption<PlanetSkinId>[];
  moon: NodeSkinOption<MoonSkinId>[];
  star: NodeSkinOption<StarSkinId>[];
} = {
  system: [
    { id: 'solar_flare', name: 'Sol Dourado', description: 'Coroa quente e plasma âmbar' },
    { id: 'blue_giant', name: 'Gigante Azul', description: 'Núcleo luminoso branco-azul' },
    { id: 'red_dwarf', name: 'Anã Vermelha', description: 'Brilho térmico rubi suave' },
    { id: 'pulsar', name: 'Pulsar', description: 'Jatos polares e anéis de energia' },
    { id: 'classic', name: 'Clássico', description: 'Disco escuro minimalista' },
  ],
  planet: [
    { id: 'terrestrial', name: 'Terrestre', description: 'Oceanos, continentes e atmosfera' },
    { id: 'ringed_gas', name: 'Anelado', description: 'Planeta com anéis inclinados' },
    { id: 'gas_storm', name: 'Gigante Gasoso', description: 'Faixas atmosféricas e tempestade' },
    { id: 'ice_world', name: 'Mundo Gelado', description: 'Superfície cristalina polar' },
    { id: 'classic', name: 'Clássico', description: 'Disco escuro minimalista' },
  ],
  moon: [
    { id: 'cratered', name: 'Craterada', description: 'Relevo prateado com crateras' },
    { id: 'crescent', name: 'Crescente', description: 'Fase lunar com sombra lateral' },
    { id: 'volcanic', name: 'Vulcânica', description: 'Crosta escura e veios de magma' },
    { id: 'icy_europa', name: 'Glacial', description: 'Gelo pálido com fissuras finas' },
    { id: 'classic', name: 'Clássico', description: 'Disco escuro minimalista' },
  ],
  star: [
    { id: 'radiant', name: 'Radiante', description: 'Raios cruzados e brilho estelar' },
    { id: 'supernova', name: 'Supernova', description: 'Onda de choque expansiva' },
    { id: 'diamond', name: 'Cristal', description: 'Facetas geométricas luminosas' },
    { id: 'classic', name: 'Clássico', description: 'Estrela simples de 4 pontas' },
  ],
};

export const SCORE_FONT_OPTIONS: ScoreFontOption[] = [
  {
    id: 'ibm_plex_mono',
    name: 'IBM Plex Mono',
    styleLabel: 'Técnica',
    familyCss: '"IBM Plex Mono", ui-monospace, Menlo, monospace',
    canvasFamily: 'IBM Plex Mono',
    weight: '600',
    sizeMultiplier: 1,
  },
  {
    id: 'space_grotesk',
    name: 'Space Grotesk',
    styleLabel: 'Espacial',
    familyCss: '"Space Grotesk", "Plus Jakarta Sans", sans-serif',
    canvasFamily: 'Space Grotesk',
    weight: '700',
    sizeMultiplier: 1.06,
  },
  {
    id: 'orbitron',
    name: 'Orbitron',
    styleLabel: 'Sci-Fi',
    familyCss: '"Orbitron", "Space Grotesk", sans-serif',
    canvasFamily: 'Orbitron',
    weight: '700',
    sizeMultiplier: 0.86,
  },
  {
    id: 'plus_jakarta',
    name: 'Plus Jakarta',
    styleLabel: 'Limpa',
    familyCss: '"Plus Jakarta Sans", system-ui, sans-serif',
    canvasFamily: 'Plus Jakarta Sans',
    weight: '700',
    sizeMultiplier: 1.02,
  },
  {
    id: 'cinzel',
    name: 'Cinzel',
    styleLabel: 'Clássica',
    familyCss: '"Cinzel", Georgia, serif',
    canvasFamily: 'Cinzel',
    weight: '700',
    sizeMultiplier: 0.94,
  },
  {
    id: 'bebas_neue',
    name: 'Bebas Neue',
    styleLabel: 'Compacta',
    familyCss: '"Bebas Neue", "Space Grotesk", sans-serif',
    canvasFamily: 'Bebas Neue',
    weight: '400',
    sizeMultiplier: 1.24,
  },
];

export const NODE_TYPE_SKIN_LABELS: Record<NodeType, { title: string; subtitle: string }> = {
  system: { title: 'Sistemas solares', subtitle: 'Estrela central de cada assunto principal' },
  planet: { title: 'Planetas', subtitle: 'Tópicos específicos dentro de um sistema' },
  moon: { title: 'Luas', subtitle: 'Subtópicos e conceitos detalhados' },
  star: { title: 'Estrelas', subtitle: 'Conceitos de conexão e referência' },
};

const VALID_SYSTEM = new Set<string>(NODE_SKIN_CATALOG.system.map((s) => s.id));
const VALID_PLANET = new Set<string>(NODE_SKIN_CATALOG.planet.map((s) => s.id));
const VALID_MOON = new Set<string>(NODE_SKIN_CATALOG.moon.map((s) => s.id));
const VALID_STAR = new Set<string>(NODE_SKIN_CATALOG.star.map((s) => s.id));
const VALID_FONTS = new Set<string>(SCORE_FONT_OPTIONS.map((f) => f.id));

export function sanitizeNodeSkins(raw: unknown): NodeSkinSelection {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_NODE_SKINS };
  const obj = raw as Partial<NodeSkinSelection>;
  return {
    system:
      typeof obj.system === 'string' && VALID_SYSTEM.has(obj.system)
        ? (obj.system as SystemSkinId)
        : DEFAULT_NODE_SKINS.system,
    planet:
      typeof obj.planet === 'string' && VALID_PLANET.has(obj.planet)
        ? (obj.planet as PlanetSkinId)
        : DEFAULT_NODE_SKINS.planet,
    moon:
      typeof obj.moon === 'string' && VALID_MOON.has(obj.moon)
        ? (obj.moon as MoonSkinId)
        : DEFAULT_NODE_SKINS.moon,
    star:
      typeof obj.star === 'string' && VALID_STAR.has(obj.star)
        ? (obj.star as StarSkinId)
        : DEFAULT_NODE_SKINS.star,
  };
}

export function isValidSkinForType(nodeType: NodeType, skinId: unknown): skinId is string {
  if (typeof skinId !== 'string') return false;
  if (nodeType === 'system') return VALID_SYSTEM.has(skinId);
  if (nodeType === 'planet') return VALID_PLANET.has(skinId);
  if (nodeType === 'moon') return VALID_MOON.has(skinId);
  return VALID_STAR.has(skinId);
}

/**
 * Resolve qual skin deve ser renderizada para um astro:
 * prioridade para skinId individual válida do próprio nó; caso contrário usa o padrão global do tipo.
 */
export function resolveNodeSkinId(
  nodeType: NodeType,
  nodeSkinId: string | undefined,
  globalSkins?: Partial<NodeSkinSelection>
): string {
  if (isValidSkinForType(nodeType, nodeSkinId)) {
    return nodeSkinId;
  }
  const globalCandidate = globalSkins?.[nodeType];
  if (isValidSkinForType(nodeType, globalCandidate)) {
    return globalCandidate;
  }
  return DEFAULT_NODE_SKINS[nodeType];
}

export function sanitizeScoreFont(raw: unknown): ScoreFontId {
  if (typeof raw === 'string' && VALID_FONTS.has(raw)) {
    return raw as ScoreFontId;
  }
  return DEFAULT_SCORE_FONT;
}

export function getScoreFontOption(id: ScoreFontId): ScoreFontOption {
  return SCORE_FONT_OPTIONS.find((f) => f.id === id) ?? SCORE_FONT_OPTIONS[0];
}

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full || '07090E', 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

/**
 * Desenha uma estrela de N pontas centrada em (cx, cy).
 */
function traceStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
  rotation = -Math.PI / 2
) {
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points + rotation;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export interface DrawNodeSkinOptions {
  x: number;
  y: number;
  r: number;
  nodeType: NodeType;
  skinId: string;
  masteryColor: string;
  panelColor: string;
  bgColor: string;
}

/**
 * Desenha o corpo celestial (parte traseira + disco + detalhes internos) respeitando a skin escolhida.
 * O aro de domínio (score%) é desenhado depois por cima para garantir feedback visual imediato.
 */
export function drawNodeSkinBody(ctx: CanvasRenderingContext2D, opts: DrawNodeSkinOptions): void {
  const { x, y, r, nodeType, skinId, masteryColor, panelColor, bgColor } = opts;

  if (skinId === 'classic') {
    const coreGrad = ctx.createRadialGradient(x - r * 0.28, y - r * 0.28, r * 0.1, x, y, r);
    coreGrad.addColorStop(0, rgba(masteryColor, 0.42));
    coreGrad.addColorStop(0.65, panelColor);
    coreGrad.addColorStop(1, bgColor);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (nodeType === 'system') {
    drawSystemSkin(ctx, x, y, r, skinId as SystemSkinId, bgColor);
    return;
  }
  if (nodeType === 'planet') {
    drawPlanetSkin(ctx, x, y, r, skinId as PlanetSkinId, masteryColor, bgColor);
    return;
  }
  if (nodeType === 'moon') {
    drawMoonSkin(ctx, x, y, r, skinId as MoonSkinId, bgColor);
    return;
  }
  drawStarSkin(ctx, x, y, r, skinId as StarSkinId, masteryColor, panelColor, bgColor);
}

/**
 * Parte frontal opcional desenhada SOBRE o disco principal (ex.: frente do anel de Saturno).
 */
export function drawNodeSkinOverlay(ctx: CanvasRenderingContext2D, opts: DrawNodeSkinOptions): void {
  const { x, y, r, nodeType, skinId, masteryColor } = opts;

  if (nodeType === 'planet' && skinId === 'ringed_gas') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);

    // Anel frontal passando na frente da esfera
    ctx.strokeStyle = 'rgba(245, 222, 179, 0.72)';
    ctx.lineWidth = Math.max(2.2, r * 0.18);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.42, 0, 0, Math.PI);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 244, 214, 0.42)';
    ctx.lineWidth = Math.max(0.8, r * 0.06);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.32, r * 0.36, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (nodeType === 'star') {
    if (skinId === 'classic') {
      traceStar(ctx, x, y, 4, r * 0.48, r * 0.19);
      ctx.fillStyle = rgba(masteryColor, 0.82);
      ctx.fill();
    } else if (skinId === 'radiant') {
      // Raios finos de difração cruzados
      ctx.save();
      ctx.translate(x, y);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.92);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.32, rgba(masteryColor, 0.95));
      grad.addColorStop(1, rgba(masteryColor, 0));
      ctx.fillStyle = grad;
      traceStar(ctx, 0, 0, 4, r * 0.95, r * 0.16);
      ctx.fill();
      traceStar(ctx, 0, 0, 4, r * 0.56, r * 0.14, Math.PI / 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fill();
      ctx.restore();
    } else if (skinId === 'supernova') {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = rgba(masteryColor, 0.72);
      ctx.lineWidth = Math.max(1, r * 0.09);
      ctx.setLineDash([r * 0.25, r * 0.16]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      traceStar(ctx, 0, 0, 6, r * 0.58, r * 0.22);
      ctx.fillStyle = '#FFF7ED';
      ctx.fill();
      traceStar(ctx, 0, 0, 6, r * 0.36, r * 0.14, Math.PI / 6);
      ctx.fillStyle = masteryColor;
      ctx.fill();
      ctx.restore();
    } else if (skinId === 'diamond') {
      ctx.save();
      ctx.translate(x, y);
      traceStar(ctx, 0, 0, 4, r * 0.64, r * 0.42);
      const gemGrad = ctx.createLinearGradient(-r * 0.4, -r * 0.4, r * 0.4, r * 0.4);
      gemGrad.addColorStop(0, '#FFFFFF');
      gemGrad.addColorStop(0.5, masteryColor);
      gemGrad.addColorStop(1, rgba('#0F172A', 0.85));
      ctx.fillStyle = gemGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSystemSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: SystemSkinId,
  bgColor: string
) {
  if (skin === 'solar_flare') {
    // Coroa quente externa
    const corona = ctx.createRadialGradient(x, y, r * 0.75, x, y, r * 1.48);
    corona.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
    corona.addColorStop(0.55, 'rgba(249, 115, 22, 0.16)');
    corona.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.48, 0, Math.PI * 2);
    ctx.fill();

    // Superfície solar
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const sunGrad = ctx.createRadialGradient(x - r * 0.28, y - r * 0.3, r * 0.08, x, y, r * 1.05);
    sunGrad.addColorStop(0, '#FEF08A');
    sunGrad.addColorStop(0.38, '#F59E0B');
    sunGrad.addColorStop(0.78, '#C2410C');
    sunGrad.addColorStop(1, '#5B1A08');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Manchas / granulação sutil de plasma
    const spots = [
      { ox: -0.35, oy: 0.22, sr: 0.24, c: 'rgba(124, 45, 18, 0.32)' },
      { ox: 0.34, oy: -0.26, sr: 0.28, c: 'rgba(254, 240, 138, 0.28)' },
      { ox: 0.22, oy: 0.42, sr: 0.18, c: 'rgba(154, 52, 18, 0.3)' },
      { ox: -0.2, oy: -0.42, sr: 0.16, c: 'rgba(253, 224, 71, 0.26)' },
    ];
    for (const s of spots) {
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(x + s.ox * r, y + s.oy * r, s.sr * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (skin === 'blue_giant') {
    const corona = ctx.createRadialGradient(x, y, r * 0.72, x, y, r * 1.55);
    corona.addColorStop(0, 'rgba(125, 211, 252, 0.48)');
    corona.addColorStop(0.55, 'rgba(59, 130, 246, 0.18)');
    corona.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.24, y - r * 0.28, r * 0.08, x, y, r * 1.05);
    grad.addColorStop(0, '#F0F9FF');
    grad.addColorStop(0.32, '#7DD3FC');
    grad.addColorStop(0.72, '#1D4ED8');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.26)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.68, -0.8, 1.4);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (skin === 'red_dwarf') {
    const corona = ctx.createRadialGradient(x, y, r * 0.78, x, y, r * 1.42);
    corona.addColorStop(0, 'rgba(251, 113, 133, 0.4)');
    corona.addColorStop(0.6, 'rgba(190, 18, 60, 0.16)');
    corona.addColorStop(1, 'rgba(190, 18, 60, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.24, y - r * 0.28, r * 0.08, x, y, r * 1.05);
    grad.addColorStop(0, '#FED7AA');
    grad.addColorStop(0.36, '#FB7185');
    grad.addColorStop(0.74, '#9F1239');
    grad.addColorStop(1, '#3B0714');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.fillStyle = 'rgba(69, 10, 26, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.22, y + r * 0.24, r * 0.28, r * 0.16, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // pulsar
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.62);
  const jetGrad = ctx.createLinearGradient(0, -r * 1.7, 0, r * 1.7);
  jetGrad.addColorStop(0, 'rgba(167, 139, 250, 0)');
  jetGrad.addColorStop(0.28, 'rgba(196, 181, 253, 0.55)');
  jetGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
  jetGrad.addColorStop(0.72, 'rgba(196, 181, 253, 0.55)');
  jetGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
  ctx.fillStyle = jetGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.09, -r * 1.7);
  ctx.lineTo(r * 0.09, -r * 1.7);
  ctx.lineTo(r * 0.03, 0);
  ctx.lineTo(r * 0.09, r * 1.7);
  ctx.lineTo(-r * 0.09, r * 1.7);
  ctx.lineTo(-r * 0.03, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const grad = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.28, '#C4B5FD');
  grad.addColorStop(0.65, '#4C1D95');
  grad.addColorStop(1, bgColor);
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  ctx.strokeStyle = 'rgba(221, 214, 254, 0.35)';
  ctx.lineWidth = Math.max(0.8, r * 0.045);
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.82, r * 0.32, -0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlanetSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: PlanetSkinId,
  masteryColor: string,
  bgColor: string
) {
  if (skin === 'ringed_gas') {
    // Metade traseira do anel (atrás da esfera)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);
    ctx.strokeStyle = 'rgba(214, 189, 146, 0.5)';
    ctx.lineWidth = Math.max(2.2, r * 0.18);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createLinearGradient(x, y - r, x, y + r);
    grad.addColorStop(0, '#6B553B');
    grad.addColorStop(0.22, '#C8A97E');
    grad.addColorStop(0.45, '#E7D1A9');
    grad.addColorStop(0.65, '#B78C5B');
    grad.addColorStop(0.85, '#8A6741');
    grad.addColorStop(1, '#3D2E1E');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Sombreamento esférico
    const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r * 1.05);
    shade.addColorStop(0, 'rgba(255, 250, 235, 0.25)');
    shade.addColorStop(0.6, 'rgba(15, 10, 5, 0)');
    shade.addColorStop(1, 'rgba(8, 6, 4, 0.65)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return;
  }

  if (skin === 'terrestrial') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    // Oceano
    const ocean = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.12, x, y, r * 1.02);
    ocean.addColorStop(0, '#38BDF8');
    ocean.addColorStop(0.45, '#0369A1');
    ocean.addColorStop(1, '#082F49');
    ctx.fillStyle = ocean;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Continentes estilizados
    ctx.fillStyle = 'rgba(34, 197, 94, 0.58)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.28, y - r * 0.14, r * 0.38, r * 0.24, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + r * 0.32, y + r * 0.2, r * 0.32, r * 0.22, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Calota polar sutil
    ctx.fillStyle = 'rgba(241, 245, 249, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.86, r * 0.55, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sombra noturna no canto oposto
    const shadow = ctx.createRadialGradient(x - r * 0.42, y - r * 0.42, r * 0.2, x, y, r * 1.06);
    shadow.addColorStop(0, 'rgba(255,255,255,0.16)');
    shadow.addColorStop(0.62, 'rgba(0,0,0,0)');
    shadow.addColorStop(1, 'rgba(2, 6, 23, 0.62)');
    ctx.fillStyle = shadow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return;
  }

  if (skin === 'gas_storm') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createLinearGradient(x, y - r, x, y + r);
    grad.addColorStop(0, '#5C3A21');
    grad.addColorStop(0.18, '#D9A773');
    grad.addColorStop(0.32, '#F3DFC1');
    grad.addColorStop(0.46, '#B85D3B');
    grad.addColorStop(0.62, '#E8C39A');
    grad.addColorStop(0.78, '#9A4E33');
    grad.addColorStop(1, '#3D2218');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Grande mancha ovalada
    ctx.fillStyle = 'rgba(185, 56, 36, 0.72)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.22, y + r * 0.14, r * 0.24, r * 0.13, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Sombra esférica
    const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.3, r * 0.12, x, y, r * 1.05);
    shade.addColorStop(0, 'rgba(255,245,230,0.2)');
    shade.addColorStop(0.6, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(10, 5, 3, 0.65)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    return;
  }

  // ice_world
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  const iceGrad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.08, x, y, r * 1.02);
  iceGrad.addColorStop(0, '#E0F2FE');
  iceGrad.addColorStop(0.45, '#7DD3FC');
  iceGrad.addColorStop(0.82, '#1E40AF');
  iceGrad.addColorStop(1, bgColor);
  ctx.fillStyle = iceGrad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  // Fraturas glaciais suaves
  ctx.strokeStyle = rgba(masteryColor, 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y - r * 0.1);
  ctx.lineTo(x - r * 0.1, y + r * 0.15);
  ctx.lineTo(x + r * 0.65, y - r * 0.25);
  ctx.moveTo(x - r * 0.2, y - r * 0.6);
  ctx.lineTo(x + r * 0.15, y + r * 0.55);
  ctx.stroke();

  const shade = ctx.createRadialGradient(x - r * 0.38, y - r * 0.38, r * 0.15, x, y, r * 1.06);
  shade.addColorStop(0, 'rgba(255,255,255,0.22)');
  shade.addColorStop(0.65, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2, 6, 23, 0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function drawMoonSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: MoonSkinId,
  bgColor: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  if (skin === 'cratered') {
    const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.08, x, y, r * 1.05);
    grad.addColorStop(0, '#E2E8F0');
    grad.addColorStop(0.5, '#64748B');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    const craters = [
      { ox: -0.34, oy: -0.22, cr: 0.2 },
      { ox: 0.28, oy: -0.3, cr: 0.14 },
      { ox: 0.2, oy: 0.34, cr: 0.22 },
      { ox: -0.25, oy: 0.42, cr: 0.11 },
    ];
    for (const c of craters) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.48)';
      ctx.beginPath();
      ctx.arc(x + c.ox * r, y + c.oy * r, c.cr * r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.3)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(x + c.ox * r, y + c.oy * r, c.cr * r, 0.7, 3.8);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (skin === 'crescent') {
    // Fundo escuro (lado sombreado da lua)
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Lado iluminado prateado
    const litGrad = ctx.createRadialGradient(x - r * 0.5, y - r * 0.3, r * 0.1, x, y, r * 1.1);
    litGrad.addColorStop(0, '#F8FAFC');
    litGrad.addColorStop(0.58, '#94A3B8');
    litGrad.addColorStop(1, '#334155');
    ctx.fillStyle = litGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Terminador escuro criando a fase crescente
    ctx.fillStyle = '#0B1120';
    ctx.beginPath();
    ctx.arc(x + r * 0.52, y - r * 0.08, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (skin === 'volcanic') {
    const grad = ctx.createRadialGradient(x - r * 0.28, y - r * 0.28, r * 0.1, x, y, r);
    grad.addColorStop(0, '#B45309');
    grad.addColorStop(0.52, '#451A03');
    grad.addColorStop(1, '#1C0E0A');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Fissuras luminosas de lava
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = Math.max(0.8, r * 0.075);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y + r * 0.25);
    ctx.lineTo(x - r * 0.1, y - r * 0.05);
    ctx.lineTo(x + r * 0.5, y + r * 0.2);
    ctx.moveTo(x - r * 0.1, y - r * 0.05);
    ctx.lineTo(x + r * 0.15, y - r * 0.65);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // icy_europa
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * 1.05);
  grad.addColorStop(0, '#F1F5F9');
  grad.addColorStop(0.55, '#BAE6FD');
  grad.addColorStop(1, bgColor === '#000000' ? '#1E293B' : '#334155');
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  ctx.strokeStyle = 'rgba(180, 120, 90, 0.42)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.85, y - r * 0.2);
  ctx.quadraticCurveTo(x, y + r * 0.18, x + r * 0.85, y - r * 0.12);
  ctx.moveTo(x - r * 0.45, y + r * 0.65);
  ctx.quadraticCurveTo(x + r * 0.1, y, x + r * 0.55, y - r * 0.65);
  ctx.stroke();
  ctx.restore();
}

function drawStarSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  _skin: StarSkinId,
  masteryColor: string,
  panelColor: string,
  bgColor: string
) {
  const coreGrad = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  coreGrad.addColorStop(0, rgba(masteryColor, 0.45));
  coreGrad.addColorStop(0.68, panelColor);
  coreGrad.addColorStop(1, bgColor);
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Desenha o texto de porcentagem com contraste legível sobre qualquer skin (halo/contorno escuro sutil).
 */
export function drawScoreText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  baseFontSize: number,
  fontOption: ScoreFontOption,
  maxWidth?: number
): void {
  const scaledSize = Math.max(9.5, baseFontSize * fontOption.sizeMultiplier);
  ctx.save();
  ctx.font = `${fontOption.weight} ${scaledSize}px ${fontOption.familyCss}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Contorno escuro suave garante leitura nítida mesmo sobre o Sol Dourado ou Lua Glacial
  ctx.lineWidth = Math.max(2.6, scaledSize * 0.24);
  ctx.strokeStyle = 'rgba(5, 8, 16, 0.86)';
  ctx.lineJoin = 'round';
  if (maxWidth !== undefined) {
    ctx.strokeText(text, x, y + 0.5, maxWidth);
  } else {
    ctx.strokeText(text, x, y + 0.5);
  }

  ctx.fillStyle = '#F8FAFC';
  if (maxWidth !== undefined) {
    ctx.fillText(text, x, y + 0.5, maxWidth);
  } else {
    ctx.fillText(text, x, y + 0.5);
  }
  ctx.restore();
}
