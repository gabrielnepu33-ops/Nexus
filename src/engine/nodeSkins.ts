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
  if (skinId.startsWith('custom_')) return true;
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
  seed?: string | number;
  customImageUrl?: string | null;
}

const customImageCache = new Map<string, HTMLImageElement>();
function getCustomImage(url: string): HTMLImageElement {
  let img = customImageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    customImageCache.set(url, img);
  }
  return img;
}

function hashSeed(seed?: string | number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.abs(Math.floor(seed)) || 133791) % 2147483647;
  }
  const str = String(seed ?? 'nexus-cosmos');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) || 133791) % 2147483647;
}

function makePrng(seed?: string | number): () => number {
  let s = hashSeed(seed);
  if (s <= 0) s = 42197;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Halo atmosférico sutil ao redor do limbo iluminado (efeito Rayleigh/Mie).
 */
function drawAtmosphereRim(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: string,
  intensity = 0.42
) {
  const halo = ctx.createRadialGradient(
    x - r * 0.14,
    y - r * 0.14,
    r * 0.86,
    x,
    y,
    r * 1.18
  );
  halo.addColorStop(0, `rgba(${rgb}, 0)`);
  halo.addColorStop(0.55, `rgba(${rgb}, ${intensity * 0.55})`);
  halo.addColorStop(0.76, `rgba(${rgb}, ${intensity})`);
  halo.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.18, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Sombreamento esférico cinemático com terminador dia/noite, dispersão crepuscular e brilho Fresnel interno.
 * Deve ser chamado dentro de um clip circular em (x, y, r).
 */
function drawCinematicTerminator(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  options: {
    rimRgb?: string;
    duskRgb?: string;
    nightAlpha?: number;
    rimStrength?: number;
  } = {}
) {
  const {
    rimRgb = '186, 230, 253',
    duskRgb,
    nightAlpha = 0.86,
    rimStrength = 0.34,
  } = options;

  // Brilho Fresnel atmosférico na borda iluminada (canto superior esquerdo)
  const rimGrad = ctx.createRadialGradient(
    x + r * 0.12,
    y + r * 0.12,
    r * 0.68,
    x,
    y,
    r * 1.01
  );
  rimGrad.addColorStop(0, `rgba(${rimRgb}, 0)`);
  rimGrad.addColorStop(0.78, `rgba(${rimRgb}, ${rimStrength * 0.25})`);
  rimGrad.addColorStop(0.95, `rgba(${rimRgb}, ${rimStrength})`);
  rimGrad.addColorStop(1, `rgba(${rimRgb}, ${rimStrength * 0.6})`);
  ctx.fillStyle = rimGrad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  // Sombra esférica profunda criando terminador curvo realista
  const shade = ctx.createRadialGradient(
    x - r * 0.44,
    y - r * 0.44,
    r * 0.12,
    x - r * 0.12,
    y - r * 0.12,
    r * 1.18
  );
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  shade.addColorStop(0.48, 'rgba(2, 6, 16, 0)');
  if (duskRgb) {
    shade.addColorStop(0.68, `rgba(${duskRgb}, 0.14)`);
  }
  shade.addColorStop(0.84, `rgba(3, 6, 15, ${nightAlpha * 0.78})`);
  shade.addColorStop(1, `rgba(2, 4, 12, ${nightAlpha})`);
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/**
 * Desenha o corpo celestial (parte traseira + disco + detalhes internos) respeitando a skin escolhida.
 * O aro de domínio (score%) é desenhado depois por cima para garantir feedback visual imediato.
 */
export function drawNodeSkinBody(ctx: CanvasRenderingContext2D, opts: DrawNodeSkinOptions): void {
  const { x, y, r, nodeType, skinId, masteryColor, panelColor, bgColor, seed, customImageUrl } = opts;

  if (skinId.startsWith('custom_') && customImageUrl) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const img = getCustomImage(customImageUrl);
    if (img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const size = r * 2;
      const scale = Math.max(size / iw, size / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = x - dw / 2;
      const dy = y - dh / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = panelColor;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '186, 230, 253',
      nightAlpha: 0.65,
      rimStrength: 0.28,
    });
    ctx.restore();
    return;
  }

  if (skinId === 'classic') {
    const coreGrad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.08, x, y, r);
    coreGrad.addColorStop(0, rgba(masteryColor, 0.44));
    coreGrad.addColorStop(0.62, panelColor);
    coreGrad.addColorStop(1, bgColor);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (nodeType === 'system') {
    drawSystemSkin(ctx, x, y, r, skinId as SystemSkinId, bgColor, seed);
    return;
  }
  if (nodeType === 'planet') {
    drawPlanetSkin(ctx, x, y, r, skinId as PlanetSkinId, masteryColor, bgColor, seed);
    return;
  }
  if (nodeType === 'moon') {
    drawMoonSkin(ctx, x, y, r, skinId as MoonSkinId, bgColor, seed);
    return;
  }
  drawStarSkin(ctx, x, y, r, skinId as StarSkinId, masteryColor, panelColor, bgColor);
}

/**
 * Parte frontal opcional desenhada SOBRE o disco principal (ex.: frente dos anéis de Saturno ou difração estelar).
 */
export function drawNodeSkinOverlay(ctx: CanvasRenderingContext2D, opts: DrawNodeSkinOptions): void {
  const { x, y, r, nodeType, skinId, masteryColor } = opts;

  if (nodeType === 'planet' && skinId === 'ringed_gas') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);

    // Anel B principal (denso e luminoso na frente do planeta)
    ctx.strokeStyle = 'rgba(242, 224, 189, 0.78)';
    ctx.lineWidth = Math.max(1.8, r * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.38, r * 0.37, 0, 0.04, Math.PI - 0.04);
    ctx.stroke();

    // Anel A externo após a Divisão de Cassini
    ctx.strokeStyle = 'rgba(218, 195, 158, 0.56)';
    ctx.lineWidth = Math.max(1.1, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.62, r * 0.435, 0, 0.03, Math.PI - 0.03);
    ctx.stroke();

    // Brilho fino na borda iluminada do anel
    ctx.strokeStyle = 'rgba(255, 249, 232, 0.45)';
    ctx.lineWidth = Math.max(0.6, r * 0.03);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.44, r * 0.386, 0, 0.25, Math.PI * 0.72);
    ctx.stroke();

    // Anel C interno translúcido
    ctx.strokeStyle = 'rgba(186, 160, 124, 0.28)';
    ctx.lineWidth = Math.max(0.9, r * 0.075);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.18, r * 0.315, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (nodeType === 'star') {
    if (skinId === 'classic') {
      traceStar(ctx, x, y, 4, r * 0.48, r * 0.19);
      ctx.fillStyle = rgba(masteryColor, 0.85);
      ctx.fill();
    } else if (skinId === 'radiant') {
      ctx.save();
      ctx.translate(x, y);
      const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.05);
      bloom.addColorStop(0, '#FFFFFF');
      bloom.addColorStop(0.22, rgba(masteryColor, 0.82));
      bloom.addColorStop(0.6, rgba(masteryColor, 0.18));
      bloom.addColorStop(1, rgba(masteryColor, 0));
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
      ctx.fill();

      // Raios finos de difração telescópica
      const spikeGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.98);
      spikeGrad.addColorStop(0, '#FFFFFF');
      spikeGrad.addColorStop(0.35, rgba(masteryColor, 0.9));
      spikeGrad.addColorStop(1, rgba(masteryColor, 0));
      ctx.fillStyle = spikeGrad;
      traceStar(ctx, 0, 0, 4, r * 1.02, r * 0.1);
      ctx.fill();
      traceStar(ctx, 0, 0, 4, r * 0.56, r * 0.09, Math.PI / 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.fill();
      ctx.restore();
    } else if (skinId === 'supernova') {
      ctx.save();
      ctx.translate(x, y);
      const shock = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 0.92);
      shock.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      shock.addColorStop(0.45, rgba(masteryColor, 0.45));
      shock.addColorStop(0.75, rgba(masteryColor, 0.22));
      shock.addColorStop(1, rgba(masteryColor, 0));
      ctx.fillStyle = shock;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = rgba(masteryColor, 0.72);
      ctx.lineWidth = Math.max(0.9, r * 0.075);
      ctx.setLineDash([r * 0.24, r * 0.14]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      traceStar(ctx, 0, 0, 6, r * 0.58, r * 0.16);
      ctx.fillStyle = '#FFFBEB';
      ctx.fill();
      traceStar(ctx, 0, 0, 6, r * 0.34, r * 0.12, Math.PI / 6);
      ctx.fillStyle = masteryColor;
      ctx.fill();
      ctx.restore();
    } else if (skinId === 'diamond') {
      ctx.save();
      ctx.translate(x, y);
      traceStar(ctx, 0, 0, 4, r * 0.66, r * 0.4);
      const gemGrad = ctx.createLinearGradient(-r * 0.45, -r * 0.45, r * 0.45, r * 0.45);
      gemGrad.addColorStop(0, '#FFFFFF');
      gemGrad.addColorStop(0.45, masteryColor);
      gemGrad.addColorStop(1, rgba('#020617', 0.9));
      ctx.fillStyle = gemGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSolarGranulation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rand: () => number,
  hotRgb: string,
  coolRgb: string
) {
  // Micro-granulação convectiva fina da fotosfera
  for (let i = 0; i < 38; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * 0.78 * r;
    const cx = x + Math.cos(angle) * dist;
    const cy = y + Math.sin(angle) * dist;
    const cellR = r * (0.025 + rand() * 0.045);
    const isHot = rand() > 0.42;
    ctx.fillStyle = isHot
      ? `rgba(${hotRgb}, ${0.07 + rand() * 0.08})`
      : `rgba(${coolRgb}, ${0.08 + rand() * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cellR * 1.25, cellR * (0.65 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Filamentos térmicos suaves acompanhando a curvatura estelar
  for (let w = 0; w < 3; w++) {
    const arcR = r * (0.34 + w * 0.22);
    const startA = rand() * Math.PI * 2;
    ctx.strokeStyle = `rgba(${hotRgb}, 0.14)`;
    ctx.lineWidth = Math.max(0.7, r * 0.032);
    ctx.beginPath();
    ctx.arc(x, y, arcR, startA, startA + 0.75 + rand() * 0.7);
    ctx.stroke();
  }
}

function drawSystemSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: SystemSkinId,
  bgColor: string,
  seed?: string | number
) {
  const rand = makePrng(seed ?? `sys-${skin}`);

  if (skin === 'solar_flare') {
    // Coroa solar multicamada + proeminências suaves
    const coronaOuter = ctx.createRadialGradient(x, y, r * 0.72, x, y, r * 1.66);
    coronaOuter.addColorStop(0, 'rgba(253, 224, 71, 0.56)');
    coronaOuter.addColorStop(0.32, 'rgba(245, 158, 11, 0.26)');
    coronaOuter.addColorStop(0.66, 'rgba(234, 88, 12, 0.09)');
    coronaOuter.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = coronaOuter;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.66, 0, Math.PI * 2);
    ctx.fill();

    // Arco de proeminência solar na borda
    const flareAngle = rand() * Math.PI * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(flareAngle);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.lineWidth = Math.max(1, r * 0.055);
    ctx.beginPath();
    ctx.arc(r * 0.96, 0, r * 0.2, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();
    ctx.restore();

    // Fotosfera com escurecimento de limbo solar realístico
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const sunGrad = ctx.createRadialGradient(x - r * 0.14, y - r * 0.16, r * 0.05, x, y, r * 1.02);
    sunGrad.addColorStop(0, '#FFFBEB');
    sunGrad.addColorStop(0.3, '#FDE047');
    sunGrad.addColorStop(0.66, '#F59E0B');
    sunGrad.addColorStop(0.88, '#C2410C');
    sunGrad.addColorStop(1, '#431407');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    drawSolarGranulation(ctx, x, y, r, rand, '254, 249, 195', '124, 45, 18');

    // Par discreto de manchas solares (umbra + penumbra)
    for (let s = 0; s < 2; s++) {
      const sx = x + (s === 0 ? -0.32 : 0.3) * r + (rand() - 0.5) * 0.1 * r;
      const sy = y + (s === 0 ? 0.24 : -0.22) * r + (rand() - 0.5) * 0.1 * r;
      const sr = r * (0.024 + rand() * 0.018);
      ctx.fillStyle = 'rgba(124, 45, 18, 0.36)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 1.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(67, 20, 7, 0.65)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  if (skin === 'blue_giant') {
    const corona = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.72);
    corona.addColorStop(0, 'rgba(186, 230, 253, 0.62)');
    corona.addColorStop(0.32, 'rgba(56, 189, 248, 0.28)');
    corona.addColorStop(0.68, 'rgba(37, 99, 235, 0.1)');
    corona.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.15, y - r * 0.16, r * 0.05, x, y, r * 1.02);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.28, '#E0F2FE');
    grad.addColorStop(0.62, '#38BDF8');
    grad.addColorStop(0.86, '#1D4ED8');
    grad.addColorStop(1, '#091330');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    drawSolarGranulation(ctx, x, y, r, rand, '240, 249, 255', '30, 58, 138');

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.34)';
    ctx.lineWidth = Math.max(0.9, r * 0.045);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.68, -0.9, 1.35);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (skin === 'red_dwarf') {
    const corona = ctx.createRadialGradient(x, y, r * 0.74, x, y, r * 1.56);
    corona.addColorStop(0, 'rgba(251, 113, 133, 0.48)');
    corona.addColorStop(0.42, 'rgba(225, 29, 72, 0.2)');
    corona.addColorStop(0.75, 'rgba(136, 19, 55, 0.07)');
    corona.addColorStop(1, 'rgba(136, 19, 55, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(x - r * 0.16, y - r * 0.18, r * 0.06, x, y, r * 1.02);
    grad.addColorStop(0, '#FFEDD5');
    grad.addColorStop(0.28, '#FB7185');
    grad.addColorStop(0.65, '#BE123C');
    grad.addColorStop(0.9, '#6B0F28');
    grad.addColorStop(1, '#2D0610');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    drawSolarGranulation(ctx, x, y, r, rand, '254, 215, 170', '69, 10, 26');

    ctx.fillStyle = 'rgba(45, 6, 16, 0.56)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.22, y + r * 0.24, r * 0.22, r * 0.13, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // pulsar
  const aura = ctx.createRadialGradient(x, y, r * 0.35, x, y, r * 1.6);
  aura.addColorStop(0, 'rgba(221, 214, 254, 0.52)');
  aura.addColorStop(0.45, 'rgba(139, 92, 246, 0.2)');
  aura.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.62);

  // Cone externo relativístico
  const jetCone = ctx.createLinearGradient(0, -r * 1.85, 0, r * 1.85);
  jetCone.addColorStop(0, 'rgba(167, 139, 250, 0)');
  jetCone.addColorStop(0.24, 'rgba(167, 139, 250, 0.34)');
  jetCone.addColorStop(0.5, 'rgba(255, 255, 255, 0.86)');
  jetCone.addColorStop(0.76, 'rgba(167, 139, 250, 0.34)');
  jetCone.addColorStop(1, 'rgba(167, 139, 250, 0)');
  ctx.fillStyle = jetCone;
  ctx.beginPath();
  ctx.moveTo(-r * 0.13, -r * 1.85);
  ctx.lineTo(r * 0.13, -r * 1.85);
  ctx.lineTo(r * 0.025, 0);
  ctx.lineTo(r * 0.13, r * 1.85);
  ctx.lineTo(-r * 0.13, r * 1.85);
  ctx.lineTo(-r * 0.025, 0);
  ctx.closePath();
  ctx.fill();

  // Núcleo colimado branco dos jatos
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.moveTo(-r * 0.035, -r * 1.5);
  ctx.lineTo(r * 0.035, -r * 1.5);
  ctx.lineTo(r * 0.01, 0);
  ctx.lineTo(r * 0.035, r * 1.5);
  ctx.lineTo(-r * 0.035, r * 1.5);
  ctx.lineTo(-r * 0.01, 0);
  ctx.closePath();
  ctx.fill();

  // Linhas de campo magnetosférico (dipolo)
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.28)';
  ctx.lineWidth = Math.max(0.7, r * 0.035);
  ctx.beginPath();
  ctx.ellipse(r * 0.56, 0, r * 0.55, r * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-r * 0.56, 0, r * 0.55, r * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const grad = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.24, '#DDD6FE');
  grad.addColorStop(0.62, '#5B21B6');
  grad.addColorStop(1, bgColor);
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  ctx.strokeStyle = 'rgba(237, 233, 254, 0.36)';
  ctx.lineWidth = Math.max(0.8, r * 0.045);
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.84, r * 0.28, -0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawOrganicContinent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  rand: () => number
) {
  const lobes = 5;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rot;
    const dist = i === 0 ? 0 : 0.36 + rand() * 0.32;
    const lx = cx + Math.cos(a) * rx * dist;
    const ly = cy + Math.sin(a) * ry * dist;
    const lrX = rx * (0.45 + rand() * 0.38);
    const lrY = ry * (0.42 + rand() * 0.36);

    // Plataforma costeira rasa azul-turquesa
    ctx.fillStyle = 'rgba(20, 184, 166, 0.24)';
    ctx.beginPath();
    ctx.ellipse(lx, ly, lrX * 1.18, lrY * 1.18, a, 0, Math.PI * 2);
    ctx.fill();

    // Vegetação costeira e interior árido/montanhoso sutil
    ctx.fillStyle = i % 3 === 1 ? 'rgba(132, 169, 76, 0.68)' : 'rgba(22, 134, 74, 0.72)';
    ctx.beginPath();
    ctx.ellipse(lx, ly, lrX, lrY, a, 0, Math.PI * 2);
    ctx.fill();

    if (rand() > 0.45) {
      ctx.fillStyle = 'rgba(180, 132, 72, 0.42)';
      ctx.beginPath();
      ctx.ellipse(lx + lrX * 0.1, ly, lrX * 0.46, lrY * 0.44, a + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlanetSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: PlanetSkinId,
  masteryColor: string,
  bgColor: string,
  seed?: string | number
) {
  const rand = makePrng(seed ?? `planet-${skin}`);

  if (skin === 'ringed_gas') {
    // Metade traseira do anel (atrás da esfera, com divisão de Cassini)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);

    ctx.strokeStyle = 'rgba(205, 181, 142, 0.5)';
    ctx.lineWidth = Math.max(1.8, r * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.38, r * 0.37, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(184, 162, 128, 0.36)';
    ctx.lineWidth = Math.max(1.1, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.62, r * 0.435, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Sombra projetada pelo planeta sobre a parte traseira direita do anel
    ctx.strokeStyle = 'rgba(4, 7, 15, 0.72)';
    ctx.lineWidth = Math.max(2.6, r * 0.34);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.47, r * 0.395, 0, Math.PI * 1.62, Math.PI * 1.96);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    // Faixas atmosféricas estilo Saturno alinhadas à inclinação do anel
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);
    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, '#4E3D2A');
    grad.addColorStop(0.18, '#B89A6E');
    grad.addColorStop(0.32, '#DFC89E');
    grad.addColorStop(0.46, '#F2E2BE');
    grad.addColorStop(0.58, '#C8A675');
    grad.addColorStop(0.74, '#9B7B52');
    grad.addColorStop(0.88, '#6B5338');
    grad.addColorStop(1, '#2B2014');
    ctx.fillStyle = grad;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);

    // Sombra sutil do anel projetada sobre o equador do planeta
    ctx.fillStyle = 'rgba(18, 12, 6, 0.32)';
    ctx.fillRect(-r, r * 0.02, r * 2, r * 0.14);
    ctx.restore();

    drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '253, 230, 185',
      nightAlpha: 0.85,
      rimStrength: 0.28,
    });
    ctx.restore();
    return;
  }

  if (skin === 'terrestrial') {
    // Dispersão atmosférica Rayleigh externa
    drawAtmosphereRim(ctx, x, y, r, '56, 189, 248', 0.44);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    // Oceano profundo batimétrico + brilho especular solar sutil
    const ocean = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.08, x, y, r * 1.05);
    ocean.addColorStop(0, '#38BDF8');
    ocean.addColorStop(0.34, '#0284C7');
    ocean.addColorStop(0.7, '#075985');
    ocean.addColorStop(1, '#02182B');
    ctx.fillStyle = ocean;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Continentes orgânicos com relevo e plataforma costeira
    const shiftX = (rand() - 0.5) * 0.18 * r;
    const shiftY = (rand() - 0.5) * 0.16 * r;
    drawOrganicContinent(ctx, x - r * 0.3 + shiftX, y - r * 0.12 + shiftY, r * 0.34, r * 0.24, -0.35, rand);
    drawOrganicContinent(ctx, x + r * 0.26 - shiftX, y + r * 0.18 - shiftY, r * 0.3, r * 0.22, 0.55, rand);

    // Calota polar norte natural
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.06, y - r * 0.88, r * 0.52, r * 0.19, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Camadas de nuvens atmosféricas translúcidas
    ctx.fillStyle = 'rgba(248, 250, 252, 0.3)';
    for (let c = 0; c < 4; c++) {
      const cy = y + (-0.42 + c * 0.27 + (rand() - 0.5) * 0.08) * r;
      const cx = x + (rand() - 0.5) * 0.55 * r;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * (0.34 + rand() * 0.22), r * 0.065, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '125, 211, 252',
      duskRgb: '251, 146, 60',
      nightAlpha: 0.88,
      rimStrength: 0.44,
    });
    ctx.restore();
    return;
  }

  if (skin === 'gas_storm') {
    drawAtmosphereRim(ctx, x, y, r, '251, 191, 136', 0.28);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.14);

    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, '#452817');
    grad.addColorStop(0.14, '#B88456');
    grad.addColorStop(0.26, '#F2DFC4');
    grad.addColorStop(0.38, '#9F4E32');
    grad.addColorStop(0.5, '#EAD0AE');
    grad.addColorStop(0.64, '#C66B43');
    grad.addColorStop(0.78, '#874830');
    grad.addColorStop(0.9, '#573020');
    grad.addColorStop(1, '#29150E');
    ctx.fillStyle = grad;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);

    // Faixas turbulentas e festões de nuvens jovianas
    ctx.fillStyle = 'rgba(255, 245, 230, 0.22)';
    for (let b = 0; b < 5; b++) {
      const by = (-0.56 + b * 0.26) * r;
      const bx = (rand() - 0.5) * 0.45 * r;
      ctx.beginPath();
      ctx.ellipse(bx, by, r * (0.48 + rand() * 0.24), r * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grande Mancha Vermelha em camadas (halo claro + vórtice + olho)
    const sx = r * 0.18;
    const sy = r * 0.16;
    ctx.fillStyle = 'rgba(248, 226, 198, 0.34)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 0.29, r * 0.165, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(185, 62, 38, 0.85)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 0.23, r * 0.128, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(234, 118, 72, 0.65)';
    ctx.beginPath();
    ctx.ellipse(sx - r * 0.02, sy - r * 0.01, r * 0.13, r * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '253, 224, 190',
      nightAlpha: 0.86,
      rimStrength: 0.28,
    });
    ctx.restore();
    return;
  }

  // ice_world
  drawAtmosphereRim(ctx, x, y, r, '186, 230, 253', 0.38);

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  const iceGrad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.06, x, y, r * 1.04);
  iceGrad.addColorStop(0, '#F8FAFC');
  iceGrad.addColorStop(0.32, '#BAE6FD');
  iceGrad.addColorStop(0.68, '#0284C7');
  iceGrad.addColorStop(1, bgColor === '#000000' ? '#082F49' : '#0B2545');
  ctx.fillStyle = iceGrad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  // Planícies glaciais + fendas tectônicas em relevo (sombra + borda iluminada)
  const rifts = [
    [
      [-0.72, -0.14],
      [-0.18, 0.12],
      [0.64, -0.26],
    ],
    [
      [-0.24, -0.68],
      [0.06, -0.05],
      [0.24, 0.62],
    ],
    [
      [-0.58, 0.44],
      [0.12, 0.24],
      [0.68, 0.42],
    ],
  ];

  for (const pts of rifts) {
    ctx.strokeStyle = 'rgba(12, 74, 110, 0.52)';
    ctx.lineWidth = Math.max(1.2, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(x + pts[0][0] * r, y + pts[0][1] * r);
    ctx.lineTo(x + pts[1][0] * r, y + pts[1][1] * r);
    ctx.lineTo(x + pts[2][0] * r, y + pts[2][1] * r);
    ctx.stroke();

    ctx.strokeStyle = rgba(masteryColor, 0.35);
    ctx.lineWidth = Math.max(0.7, r * 0.025);
    ctx.beginPath();
    ctx.moveTo(x + pts[0][0] * r - 0.8, y + pts[0][1] * r - 0.8);
    ctx.lineTo(x + pts[1][0] * r - 0.8, y + pts[1][1] * r - 0.8);
    ctx.lineTo(x + pts[2][0] * r - 0.8, y + pts[2][1] * r - 0.8);
    ctx.stroke();
  }

  drawCinematicTerminator(ctx, x, y, r, {
    rimRgb: '224, 242, 254',
    nightAlpha: 0.82,
    rimStrength: 0.4,
  });
  ctx.restore();
}

function drawMoonCrater(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cr: number
) {
  // Borda de ejeção clara sutil
  ctx.fillStyle = 'rgba(226, 232, 240, 0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, cr * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // Interior da cratera
  ctx.fillStyle = 'rgba(30, 41, 59, 0.54)';
  ctx.beginPath();
  ctx.arc(cx, cy, cr, 0, Math.PI * 2);
  ctx.fill();

  // Sombra lançada pela parede superior esquerda (direção da luz = -135deg)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
  ctx.beginPath();
  ctx.arc(cx - cr * 0.14, cy - cr * 0.14, cr * 0.86, Math.PI * 0.72, Math.PI * 1.78);
  ctx.fill();

  // Parede oposta iluminada pela luz solar
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
  ctx.lineWidth = Math.max(0.65, cr * 0.18);
  ctx.beginPath();
  ctx.arc(cx, cy, cr * 0.94, -0.35, 1.9);
  ctx.stroke();
}

function drawMoonSkin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skin: MoonSkinId,
  bgColor: string,
  seed?: string | number
) {
  const rand = makePrng(seed ?? `moon-${skin}`);

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  if (skin === 'cratered') {
    const grad = ctx.createRadialGradient(x - r * 0.34, y - r * 0.34, r * 0.06, x, y, r * 1.04);
    grad.addColorStop(0, '#F1F5F9');
    grad.addColorStop(0.45, '#94A3B8');
    grad.addColorStop(0.84, '#334155');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Mares lunares basálticos escuros
    ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.24, y - r * 0.1, r * 0.36, r * 0.26, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + r * 0.28, y + r * 0.12, r * 0.28, r * 0.22, 0.5, 0, Math.PI * 2);
    ctx.fill();

    const craters = [
      { ox: -0.34 + (rand() - 0.5) * 0.12, oy: -0.22 + (rand() - 0.5) * 0.12, cr: 0.19 },
      { ox: 0.26 + (rand() - 0.5) * 0.12, oy: -0.3 + (rand() - 0.5) * 0.12, cr: 0.13 },
      { ox: 0.16 + (rand() - 0.5) * 0.12, oy: 0.34 + (rand() - 0.5) * 0.12, cr: 0.21 },
      { ox: -0.28 + (rand() - 0.5) * 0.12, oy: 0.4 + (rand() - 0.5) * 0.12, cr: 0.11 },
      { ox: -0.02, oy: -0.46, cr: 0.09 },
    ];
    for (const c of craters) {
      drawMoonCrater(ctx, x + c.ox * r, y + c.oy * r, c.cr * r);
    }

    drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '226, 232, 240',
      nightAlpha: 0.86,
      rimStrength: 0.22,
    });
    ctx.restore();
    return;
  }

  if (skin === 'crescent') {
    // Luz cinérea (Earthshine) sutil no lado noturno
    const earthshine = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    earthshine.addColorStop(0, '#1E293B');
    earthshine.addColorStop(1, '#080D1A');
    ctx.fillStyle = earthshine;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Lado iluminado prateado com terminador profundo
    const litGrad = ctx.createRadialGradient(x - r * 0.62, y - r * 0.34, r * 0.08, x - r * 0.22, y - r * 0.1, r * 1.08);
    litGrad.addColorStop(0, '#FFFFFF');
    litGrad.addColorStop(0.45, '#CBD5E1');
    litGrad.addColorStop(0.85, '#475569');
    litGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = litGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Relevo lunar suave visível no crescente
    drawMoonCrater(ctx, x - r * 0.42, y - r * 0.16, r * 0.14);
    drawMoonCrater(ctx, x - r * 0.26, y + r * 0.32, r * 0.11);

    // Terminador suave em fase crescente
    const term = ctx.createRadialGradient(x + r * 0.54, y - r * 0.06, r * 0.45, x + r * 0.46, y - r * 0.06, r * 1.06);
    term.addColorStop(0, 'rgba(6, 10, 22, 0.96)');
    term.addColorStop(0.78, 'rgba(6, 10, 22, 0.88)');
    term.addColorStop(1, 'rgba(6, 10, 22, 0)');
    ctx.fillStyle = term;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.restore();
    return;
  }

  if (skin === 'volcanic') {
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.08, x, y, r * 1.04);
    grad.addColorStop(0, '#78350F');
    grad.addColorStop(0.48, '#3B1608');
    grad.addColorStop(1, '#120806');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Caldeira vulcânica incandescente
    const calX = x - r * 0.14;
    const calY = y - r * 0.08;
    const calGlow = ctx.createRadialGradient(calX, calY, 0, calX, calY, r * 0.32);
    calGlow.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
    calGlow.addColorStop(0.45, 'rgba(249, 115, 22, 0.45)');
    calGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = calGlow;
    ctx.beginPath();
    ctx.arc(calX, calY, r * 0.32, 0, Math.PI * 2);
    ctx.fill();

    // Brilho térmico e núcleo das fissuras de magma
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.55)';
    ctx.lineWidth = Math.max(1.8, r * 0.13);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.65, y + r * 0.28);
    ctx.lineTo(calX, calY);
    ctx.lineTo(x + r * 0.55, y + r * 0.22);
    ctx.moveTo(calX, calY);
    ctx.lineTo(x + r * 0.16, y - r * 0.68);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
    ctx.lineWidth = Math.max(0.7, r * 0.045);
    ctx.stroke();
    ctx.lineCap = 'butt';

    drawCinematicTerminator(ctx, x, y, r, {
      rimRgb: '251, 146, 60',
      nightAlpha: 0.72,
      rimStrength: 0.2,
    });
    ctx.restore();
    return;
  }

  // icy_europa
  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.06, x, y, r * 1.04);
  grad.addColorStop(0, '#F8FAFC');
  grad.addColorStop(0.52, '#BAE6FD');
  grad.addColorStop(0.86, bgColor === '#000000' ? '#334155' : '#1E3A5F');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  // Lineae duplas mineralizadas (típicas de Europa)
  const lineae = [
    [-0.86, -0.2, 0, 0.16, 0.86, -0.1],
    [-0.45, 0.66, 0.12, -0.02, 0.56, -0.66],
    [-0.65, 0.24, -0.08, -0.34, 0.72, 0.18],
  ];
  for (const [x1, y1, cx1, cy1, x2, y2] of lineae) {
    ctx.strokeStyle = 'rgba(161, 98, 62, 0.45)';
    ctx.lineWidth = Math.max(1.1, r * 0.065);
    ctx.beginPath();
    ctx.moveTo(x + x1 * r, y + y1 * r);
    ctx.quadraticCurveTo(x + cx1 * r, y + cy1 * r, x + x2 * r, y + y2 * r);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(241, 245, 249, 0.5)';
    ctx.lineWidth = Math.max(0.5, r * 0.025);
    ctx.beginPath();
    ctx.moveTo(x + x1 * r, y + y1 * r - 0.6);
    ctx.quadraticCurveTo(x + cx1 * r, y + cy1 * r - 0.6, x + x2 * r, y + y2 * r - 0.6);
    ctx.stroke();
  }

  drawCinematicTerminator(ctx, x, y, r, {
    rimRgb: '224, 242, 254',
    nightAlpha: 0.84,
    rimStrength: 0.34,
  });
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
  const coreGrad = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
  coreGrad.addColorStop(0, rgba(masteryColor, 0.5));
  coreGrad.addColorStop(0.65, panelColor);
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
