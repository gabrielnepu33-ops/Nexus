import type { NodeType } from '../types/nexus';
import {
  DEFAULT_NODE_SKINS,
  DEFAULT_SCORE_FONT,
  sanitizeNodeSkins,
  sanitizeScoreFont,
  type NodeSkinSelection,
  type ScoreFontId,
} from './nodeSkins';
import {
  createEmptyWeeklySchedule,
  sanitizeWeeklySchedule,
  type WeeklyReviewSchedule,
} from './reviewQueue';

export type AppLanguage = 'pt-BR' | 'en';

export type ThemePresetId =
  | 'observatory'
  | 'nebula'
  | 'emerald'
  | 'amber'
  | 'crimson'
  | 'glacial';

export type BuiltinBackgroundId =
  | 'none'
  | 'deep_nebula'
  | 'violet_dust'
  | 'aurora_veil'
  | 'amber_horizon'
  | 'star_grid';

export type BackgroundFit = 'cover' | 'contain';

export interface CinematicFilterSettings {
  enabled: boolean;
  hideNodeNames: boolean;
  hidePercentages: boolean;
  hideLineNames: boolean;
  hideGalaxyNames: boolean;
  hideBadges: boolean;
  hideMasteryBorders: boolean;
  hideHud: boolean;
}

export interface ResolvedCanvasDetails {
  showNodeNames: boolean;
  showPercentages: boolean;
  showLineNames: boolean;
  showGalaxyNames: boolean;
  showBadges: boolean;
  showMasteryBorders: boolean;
  hideHud: boolean;
}

export interface CustomAstroImage {
  id: string;
  name: string;
  dataUrl: string;
}

export type CustomImagePacks = Record<NodeType | 'galaxy', CustomAstroImage[]>;

export interface AppearanceSettings {
  language: AppLanguage;
  themePreset: ThemePresetId | 'custom';
  accentColor: string;
  bgColor: string;
  panelColor: string;
  builtinBackground: BuiltinBackgroundId;
  bgImageName: string | null;
  bgImageUrl: string | null; // Object URL em tempo de execução (Blob no IndexedDB)
  bgImageOpacity: number; // 0..1
  bgImageBlur: number; // 0..20 (px)
  bgImageFit: BackgroundFit;
  bgOverlayOpacity: number; // 0..0.85
  showStars: boolean;
  starDensity: number; // 100..2000
  showNebulae: boolean;
  showOrbits: boolean;
  connectionOpacity: number; // 0.2..1
  semanticZoom: boolean; // Revela astros menores ao dar zoom-in e oculta ao dar zoom-out
  nodeSkins: NodeSkinSelection;
  customImagePacks: CustomImagePacks;
  scoreFont: ScoreFontId;
  cinematic: CinematicFilterSettings;
  weeklyReviewSchedule: WeeklyReviewSchedule;
}

export interface ThemePreset {
  id: ThemePresetId;
  name: string;
  description: string;
  bgColor: string;
  panelColor: string;
  accentColor: string;
}

export interface BuiltinBackground {
  id: BuiltinBackgroundId;
  name: string;
  previewCss: string;
  dataUri: string | null;
}

export interface DerivedThemePalette {
  bg: string;
  bgCenter: string;
  bgMid: string;
  bgEdge: string;
  panel: string;
  surface: string;
  elevated: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentInk: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'observatory',
    name: 'Observatório',
    description: 'Azul profundo clássico de alto contraste',
    bgColor: '#07090E',
    panelColor: '#0E131D',
    accentColor: '#38BDF8',
  },
  {
    id: 'nebula',
    name: 'Nebulosa Violeta',
    description: 'Índigo noturno com destaque lavanda',
    bgColor: '#090712',
    panelColor: '#130F21',
    accentColor: '#A78BFA',
  },
  {
    id: 'emerald',
    name: 'Auréola Esmeralda',
    description: 'Verde-escuro calmo focado em leitura',
    bgColor: '#050C0A',
    panelColor: '#0C1714',
    accentColor: '#34D399',
  },
  {
    id: 'amber',
    name: 'Âmbar Cósmico',
    description: 'Noite quente com luz dourada suave',
    bgColor: '#0D0906',
    panelColor: '#17110C',
    accentColor: '#F59E0B',
  },
  {
    id: 'crimson',
    name: 'Supernova Carmim',
    description: 'Preto-vinho com destaque coral',
    bgColor: '#0E070A',
    panelColor: '#1A0F14',
    accentColor: '#FB7185',
  },
  {
    id: 'glacial',
    name: 'Ardósia Glacial',
    description: 'Cinza-azulado neutro e equilibrado',
    bgColor: '#0A0F17',
    panelColor: '#131B28',
    accentColor: '#60A5FA',
  },
];

export const ACCENT_SWATCHES = [
  '#38BDF8',
  '#60A5FA',
  '#818CF8',
  '#A78BFA',
  '#F472B6',
  '#FB7185',
  '#F59E0B',
  '#34D399',
  '#2DD4BF',
  '#E2E8F0',
];

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const BUILTIN_BACKGROUNDS: BuiltinBackground[] = [
  {
    id: 'none',
    name: 'Nenhum',
    previewCss: 'radial-gradient(circle at 50% 40%, #111827 0%, #07090E 100%)',
    dataUri: null,
  },
  {
    id: 'deep_nebula',
    name: 'Nebulosa Azul',
    previewCss:
      'radial-gradient(circle at 22% 28%, rgba(56,189,248,0.45), transparent 45%), radial-gradient(circle at 78% 68%, rgba(99,102,241,0.38), transparent 48%), #070B14',
    dataUri: svgToDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="a" cx="24%" cy="30%" r="48%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.55"/>
            <stop offset="45%" stop-color="#1d4ed8" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#07090e" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="b" cx="76%" cy="68%" r="52%">
            <stop offset="0%" stop-color="#6366f1" stop-opacity="0.45"/>
            <stop offset="50%" stop-color="#0ea5e9" stop-opacity="0.14"/>
            <stop offset="100%" stop-color="#07090e" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="c" cx="55%" cy="18%" r="36%">
            <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="#07090e" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill="#060911"/>
        <rect width="1600" height="1000" fill="url(#a)"/>
        <rect width="1600" height="1000" fill="url(#b)"/>
        <rect width="1600" height="1000" fill="url(#c)"/>
      </svg>`
    ),
  },
  {
    id: 'violet_dust',
    name: 'Poeira Violeta',
    previewCss:
      'radial-gradient(circle at 28% 72%, rgba(167,139,250,0.48), transparent 46%), radial-gradient(circle at 72% 24%, rgba(244,114,182,0.34), transparent 44%), #090712',
    dataUri: svgToDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="v1" cx="28%" cy="70%" r="52%">
            <stop offset="0%" stop-color="#a78bfa" stop-opacity="0.52"/>
            <stop offset="48%" stop-color="#6d28d9" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#090712" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="v2" cx="76%" cy="26%" r="44%">
            <stop offset="0%" stop-color="#f472b6" stop-opacity="0.38"/>
            <stop offset="55%" stop-color="#4c1d95" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#090712" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill="#080610"/>
        <rect width="1600" height="1000" fill="url(#v1)"/>
        <rect width="1600" height="1000" fill="url(#v2)"/>
      </svg>`
    ),
  },
  {
    id: 'aurora_veil',
    name: 'Aurora Verde',
    previewCss:
      'radial-gradient(ellipse at 35% 22%, rgba(52,211,153,0.42), transparent 50%), radial-gradient(ellipse at 72% 72%, rgba(45,212,191,0.30), transparent 48%), #050C0A',
    dataUri: svgToDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="g1" cx="32%" cy="22%" r="55%">
            <stop offset="0%" stop-color="#34d399" stop-opacity="0.46"/>
            <stop offset="50%" stop-color="#065f46" stop-opacity="0.2"/>
            <stop offset="100%" stop-color="#050c0a" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="g2" cx="74%" cy="74%" r="48%">
            <stop offset="0%" stop-color="#2dd4bf" stop-opacity="0.34"/>
            <stop offset="55%" stop-color="#0f766e" stop-opacity="0.14"/>
            <stop offset="100%" stop-color="#050c0a" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill="#040b09"/>
        <rect width="1600" height="1000" fill="url(#g1)"/>
        <rect width="1600" height="1000" fill="url(#g2)"/>
      </svg>`
    ),
  },
  {
    id: 'amber_horizon',
    name: 'Horizonte Âmbar',
    previewCss:
      'radial-gradient(ellipse at 50% 90%, rgba(245,158,11,0.44), transparent 52%), radial-gradient(circle at 20% 24%, rgba(251,113,133,0.22), transparent 44%), #0D0906',
    dataUri: svgToDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="h1" cx="50%" cy="94%" r="60%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.5"/>
            <stop offset="45%" stop-color="#92400e" stop-opacity="0.2"/>
            <stop offset="100%" stop-color="#0d0906" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="h2" cx="20%" cy="22%" r="40%">
            <stop offset="0%" stop-color="#fb7185" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="#0d0906" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill="#0b0805"/>
        <rect width="1600" height="1000" fill="url(#h1)"/>
        <rect width="1600" height="1000" fill="url(#h2)"/>
      </svg>`
    ),
  },
  {
    id: 'star_grid',
    name: 'Grade Astronômica',
    previewCss:
      'linear-gradient(rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.14) 1px, transparent 1px), #070B12',
    dataUri: svgToDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
        <rect width="160" height="160" fill="#070a11"/>
        <path d="M160 0H0V160" fill="none" stroke="#38bdf8" stroke-opacity="0.16" stroke-width="1"/>
        <path d="M80 0V160M0 80H160" fill="none" stroke="#94a3b8" stroke-opacity="0.06" stroke-width="1"/>
        <circle cx="0" cy="0" r="1.5" fill="#7dd3fc" fill-opacity="0.35"/>
      </svg>`
    ),
  },
];

export const DEFAULT_CINEMATIC_FILTERS: CinematicFilterSettings = {
  enabled: false,
  hideNodeNames: true,
  hidePercentages: true,
  hideLineNames: true,
  hideGalaxyNames: true,
  hideBadges: true,
  hideMasteryBorders: true,
  hideHud: false,
};

export const MIN_STAR_DENSITY = 100;
export const MAX_STAR_DENSITY = 2000;
export const DEFAULT_STAR_DENSITY = 900;

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  language: 'pt-BR',
  themePreset: 'observatory',
  accentColor: '#38BDF8',
  bgColor: '#07090E',
  panelColor: '#0E131D',
  builtinBackground: 'none',
  bgImageName: null,
  bgImageUrl: null,
  bgImageOpacity: 0.55,
  bgImageBlur: 0,
  bgImageFit: 'cover',
  bgOverlayOpacity: 0.35,
  showStars: true,
  starDensity: DEFAULT_STAR_DENSITY,
  showNebulae: true,
  showOrbits: true,
  connectionOpacity: 0.9,
  semanticZoom: true,
  nodeSkins: { ...DEFAULT_NODE_SKINS },
  customImagePacks: {
    system: [],
    planet: [],
    moon: [],
    star: [],
    white_dwarf: [],
    neutron_star: [],
    black_hole: [],
    galaxy: [],
  },
  scoreFont: DEFAULT_SCORE_FONT,
  cinematic: { ...DEFAULT_CINEMATIC_FILTERS },
  weeklyReviewSchedule: createEmptyWeeklySchedule(),
};

export function normalizeHex(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match3 = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (match3) {
    const [r, g, b] = match3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const match6 = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (match6) {
    return `#${match6[1].toUpperCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeHex(hex, '#07090E').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

export function mixHex(hexA: string, hexB: string, ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio));
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

/**
 * Calcula luminância relativa WCAG para escolher texto escuro ou claro sobre uma cor de destaque.
 */
export function computeReadableTextOn(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  const contrastWithDark = (lum + 0.05) / (0.0048 + 0.05); // #06131F ≈ 0.0048
  const contrastWithLight = (0.96 + 0.05) / (lum + 0.05); // #F8FAFC ≈ 0.96
  return contrastWithDark >= contrastWithLight ? '#06131F' : '#F8FAFC';
}

export function deriveThemePalette(settings: AppearanceSettings): DerivedThemePalette {
  const bg = normalizeHex(settings.bgColor, DEFAULT_APPEARANCE.bgColor);
  const panel = normalizeHex(settings.panelColor, DEFAULT_APPEARANCE.panelColor);
  const accent = normalizeHex(settings.accentColor, DEFAULT_APPEARANCE.accentColor);

  const bgCenter = mixHex(mixHex(bg, accent, 0.08), '#1A2438', 0.28);
  const bgMid = bg;
  const bgEdge = mixHex(bg, '#000000', 0.28);
  const surface = mixHex(panel, '#FFFFFF', 0.04);
  const elevated = mixHex(panel, '#FFFFFF', 0.085);
  const border = mixHex(panel, '#94A3B8', 0.16);
  const borderStrong = mixHex(panel, '#94A3B8', 0.28);
  const accentHover = mixHex(accent, '#FFFFFF', 0.22);
  const accentSoft = mixHex(accent, '#FFFFFF', 0.52);
  const accentInk = computeReadableTextOn(accent);

  return {
    bg,
    bgCenter,
    bgMid,
    bgEdge,
    panel,
    surface,
    elevated,
    border,
    borderStrong,
    accent,
    accentHover,
    accentSoft,
    accentInk,
  };
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeCinematicFilters(raw: unknown): CinematicFilterSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CINEMATIC_FILTERS };
  const obj = raw as Partial<CinematicFilterSettings>;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_CINEMATIC_FILTERS.enabled,
    hideNodeNames:
      typeof obj.hideNodeNames === 'boolean'
        ? obj.hideNodeNames
        : DEFAULT_CINEMATIC_FILTERS.hideNodeNames,
    hidePercentages:
      typeof obj.hidePercentages === 'boolean'
        ? obj.hidePercentages
        : DEFAULT_CINEMATIC_FILTERS.hidePercentages,
    hideLineNames:
      typeof obj.hideLineNames === 'boolean'
        ? obj.hideLineNames
        : DEFAULT_CINEMATIC_FILTERS.hideLineNames,
    hideGalaxyNames:
      typeof obj.hideGalaxyNames === 'boolean'
        ? obj.hideGalaxyNames
        : DEFAULT_CINEMATIC_FILTERS.hideGalaxyNames,
    hideBadges:
      typeof obj.hideBadges === 'boolean' ? obj.hideBadges : DEFAULT_CINEMATIC_FILTERS.hideBadges,
    hideMasteryBorders:
      typeof obj.hideMasteryBorders === 'boolean'
        ? obj.hideMasteryBorders
        : DEFAULT_CINEMATIC_FILTERS.hideMasteryBorders,
    hideHud: typeof obj.hideHud === 'boolean' ? obj.hideHud : DEFAULT_CINEMATIC_FILTERS.hideHud,
  };
}

export function resolveCinematicDetails(
  cinematic?: CinematicFilterSettings | null
): ResolvedCanvasDetails {
  if (!cinematic?.enabled) {
    return {
      showNodeNames: true,
      showPercentages: true,
      showLineNames: true,
      showGalaxyNames: true,
      showBadges: true,
      showMasteryBorders: true,
      hideHud: false,
    };
  }
  return {
    showNodeNames: !cinematic.hideNodeNames,
    showPercentages: !cinematic.hidePercentages,
    showLineNames: !cinematic.hideLineNames,
    showGalaxyNames: !cinematic.hideGalaxyNames,
    showBadges: !cinematic.hideBadges,
    showMasteryBorders: !cinematic.hideMasteryBorders,
    hideHud: cinematic.hideHud,
  };
}

export function sanitizeAppearanceSettings(raw: unknown): AppearanceSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_APPEARANCE,
      nodeSkins: { ...DEFAULT_NODE_SKINS },
      cinematic: { ...DEFAULT_CINEMATIC_FILTERS },
      weeklyReviewSchedule: createEmptyWeeklySchedule(),
    };
  }
  const obj = raw as Partial<AppearanceSettings>;

  const validPresets = new Set<string>([...THEME_PRESETS.map((p) => p.id), 'custom']);
  const themePreset =
    typeof obj.themePreset === 'string' && validPresets.has(obj.themePreset)
      ? (obj.themePreset as AppearanceSettings['themePreset'])
      : DEFAULT_APPEARANCE.themePreset;

  const validBgs = new Set<string>(BUILTIN_BACKGROUNDS.map((b) => b.id));
  const builtinBackground =
    typeof obj.builtinBackground === 'string' && validBgs.has(obj.builtinBackground)
      ? (obj.builtinBackground as BuiltinBackgroundId)
      : DEFAULT_APPEARANCE.builtinBackground;

  const language: AppLanguage = obj.language === 'en' ? 'en' : 'pt-BR';

  return {
    language,
    themePreset,
    accentColor: normalizeHex(obj.accentColor, DEFAULT_APPEARANCE.accentColor),
    bgColor: normalizeHex(obj.bgColor, DEFAULT_APPEARANCE.bgColor),
    panelColor: normalizeHex(obj.panelColor, DEFAULT_APPEARANCE.panelColor),
    builtinBackground,
    bgImageName: typeof obj.bgImageName === 'string' ? obj.bgImageName : null,
    bgImageUrl: typeof obj.bgImageUrl === 'string' ? obj.bgImageUrl : null,
    bgImageOpacity: clampNum(obj.bgImageOpacity, 0, 1, DEFAULT_APPEARANCE.bgImageOpacity),
    bgImageBlur: Math.round(clampNum(obj.bgImageBlur, 0, 20, DEFAULT_APPEARANCE.bgImageBlur)),
    bgImageFit: obj.bgImageFit === 'contain' ? 'contain' : 'cover',
    bgOverlayOpacity: clampNum(obj.bgOverlayOpacity, 0, 0.85, DEFAULT_APPEARANCE.bgOverlayOpacity),
    showStars: typeof obj.showStars === 'boolean' ? obj.showStars : DEFAULT_APPEARANCE.showStars,
    starDensity: Math.round(
      clampNum(obj.starDensity, MIN_STAR_DENSITY, MAX_STAR_DENSITY, DEFAULT_APPEARANCE.starDensity)
    ),
    showNebulae: typeof obj.showNebulae === 'boolean' ? obj.showNebulae : DEFAULT_APPEARANCE.showNebulae,
    showOrbits: typeof obj.showOrbits === 'boolean' ? obj.showOrbits : DEFAULT_APPEARANCE.showOrbits,
    connectionOpacity: clampNum(obj.connectionOpacity, 0.2, 1, DEFAULT_APPEARANCE.connectionOpacity),
    semanticZoom: typeof obj.semanticZoom === 'boolean' ? obj.semanticZoom : DEFAULT_APPEARANCE.semanticZoom,
    nodeSkins: sanitizeNodeSkins(obj.nodeSkins),
    customImagePacks: (() => {
      const rawPacks = obj.customImagePacks as Partial<CustomImagePacks> | undefined;
      const sanitizePack = (rawList: unknown): CustomAstroImage[] => {
        if (!Array.isArray(rawList)) return [];
        return rawList
          .filter((item): item is { id?: unknown; name?: unknown; dataUrl?: unknown } => item && typeof item === 'object')
          .map((item, idx) => ({
            id: typeof item.id === 'string' ? item.id : `img_${idx}_${Date.now()}`,
            name: typeof item.name === 'string' ? item.name : `Astro ${idx + 1}`,
            dataUrl: typeof item.dataUrl === 'string' ? item.dataUrl : '',
          }))
          .filter((item) => item.dataUrl.length > 0);
      };
      return {
        system: sanitizePack(rawPacks?.system),
        planet: sanitizePack(rawPacks?.planet),
        moon: sanitizePack(rawPacks?.moon),
        star: sanitizePack(rawPacks?.star),
        white_dwarf: sanitizePack(rawPacks?.white_dwarf),
        neutron_star: sanitizePack(rawPacks?.neutron_star),
        black_hole: sanitizePack(rawPacks?.black_hole),
        galaxy: sanitizePack(rawPacks?.galaxy),
      };
    })(),
    scoreFont: sanitizeScoreFont(obj.scoreFont),
    cinematic: sanitizeCinematicFilters(obj.cinematic),
    weeklyReviewSchedule: sanitizeWeeklySchedule(obj.weeklyReviewSchedule),
  };
}

export function resolveEffectiveBackgroundUrl(settings: AppearanceSettings): string | null {
  if (settings.bgImageUrl) return settings.bgImageUrl;
  const preset = BUILTIN_BACKGROUNDS.find((b) => b.id === settings.builtinBackground);
  return preset?.dataUri ?? null;
}

/**
 * Aplica a paleta derivada às variáveis CSS globais do documento (sem recarregar a página).
 */
export function applyThemeCssVariables(settings: AppearanceSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  const p = deriveThemePalette(settings);

  root.setProperty('--color-void', p.bg);
  root.setProperty('--color-panel', p.panel);
  root.setProperty('--color-surface', p.surface);
  root.setProperty('--color-elevated', p.elevated);
  root.setProperty('--color-hairline', p.border);
  root.setProperty('--color-hairline-strong', p.borderStrong);

  root.setProperty('--color-sky-400', p.accent);
  root.setProperty('--color-sky-300', p.accentHover);
  root.setProperty('--color-sky-200', p.accentSoft);
  root.setProperty('--nexus-accent-ink', p.accentInk);
  root.setProperty('--nexus-bg', p.bg);
  root.setProperty('--nexus-panel', p.panel);
  root.setProperty('--nexus-surface', p.surface);
  root.setProperty('--nexus-elevated', p.elevated);
  root.setProperty('--nexus-border', p.border);
  root.setProperty('--nexus-border-strong', p.borderStrong);
  root.setProperty('--nexus-accent', p.accent);
  root.setProperty('--nexus-accent-hover', p.accentHover);
}
