import { useEffect, useRef, useState } from 'react';
import {
  Compass,
  Globe,
  Image as ImageIcon,
  Orbit,
  Palette,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { Galaxy, NodeType } from '../types/nexus';
import {
  ACCENT_SWATCHES,
  BUILTIN_BACKGROUNDS,
  deriveThemePalette,
  MAX_STAR_DENSITY,
  MIN_STAR_DENSITY,
  normalizeHex,
  resolveEffectiveBackgroundUrl,
  THEME_PRESETS,
  type AppearanceSettings,
  type BuiltinBackgroundId,
  type ThemePreset,
  type CustomAstroImage,
} from '../engine/appearance';
import {
  NODE_SKIN_CATALOG,
  NODE_TYPE_SKIN_LABELS,
  SCORE_FONT_OPTIONS,
} from '../engine/nodeSkins';
import {
  BUILTIN_BG_EN,
  NODE_TYPE_SKIN_LABELS_EN,
  SCORE_FONT_STYLE_EN,
  SKIN_OPTION_EN,
  THEME_PRESET_EN,
  useI18n,
} from '../i18n';
import { SkinPreviewCanvas } from './SkinPreviewCanvas';

interface SettingsScreenProps {
  appearance: AppearanceSettings;
  galaxies: Galaxy[];
  nodeCount: number;
  onChangeAppearance: (patch: Partial<AppearanceSettings>) => void;
  onUploadBackground: (file: File) => void;
  onClearBackground: () => void;
  onResetAppearance: () => void;
  onRandomizeAllNodeSkins: () => void;
  onUpdateGalaxyColor: (galaxyId: string, color: string) => void;
  onOpenUniverse: () => void;
}

const PREVIEW_STARS = Array.from({ length: 180 }, (_, i) => {
  const s1 = ((i * 73 + 17) % 100) / 100;
  const s2 = ((i * 41 + 29) % 100) / 100;
  return {
    left: `${(s1 * 97 + 1.5).toFixed(1)}%`,
    top: `${(s2 * 94 + 3).toFixed(1)}%`,
    size: i % 11 === 0 ? 2.4 : i % 4 === 0 ? 1.7 : 1.1,
    opacity: 0.28 + (i % 7) * 0.095,
  };
});

const PREVIEW_NODE_META: Record<NodeType, { score: number | null; color: string; radius: number }> = {
  system: { score: 84, color: '#22C55E', radius: 22 },
  planet: { score: 72, color: '#38BDF8', radius: 18 },
  moon: { score: 56, color: '#F59E0B', radius: 15 },
  star: { score: null, color: '#A78BFA', radius: 14 },
  white_dwarf: { score: null, color: '#7DD3FC', radius: 14 },
  neutron_star: { score: null, color: '#22D3EE', radius: 13 },
  black_hole: { score: null, color: '#F59E0B', radius: 15 },
};

export function SettingsScreen({
  appearance,
  galaxies,
  nodeCount,
  onChangeAppearance,
  onUploadBackground,
  onClearBackground,
  onResetAppearance,
  onRandomizeAllNodeSkins,
  onUpdateGalaxyColor,
  onOpenUniverse,
}: SettingsScreenProps) {
  const { isEn, tr } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);
  const [fontLoadedTick, setFontLoadedTick] = useState(0);
  const [croppingItem, setCroppingItem] = useState<{
    file: File;
    dataUrl: string;
    nodeType: NodeType;
    name: string;
  } | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let cancelled = false;
    void Promise.allSettled(
      SCORE_FONT_OPTIONS.map((f) => document.fonts.load(`${f.weight} 16px "${f.canvasFamily}"`))
    ).then(() => {
      if (!cancelled) setFontLoadedTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const palette = deriveThemePalette(appearance);
  const effectiveBgUrl = resolveEffectiveBackgroundUrl(appearance);

  const applyPreset = (preset: ThemePreset) => {
    onChangeAppearance({
      themePreset: preset.id,
      bgColor: preset.bgColor,
      panelColor: preset.panelColor,
      accentColor: preset.accentColor,
    });
  };

  const handleSelectBuiltinBg = (id: BuiltinBackgroundId) => {
    if (appearance.bgImageUrl) {
      onClearBackground();
    }
    onChangeAppearance({ builtinBackground: id });
  };

  const handleFileChosen = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    onUploadBackground(file);
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--nexus-bg)] px-4 py-6 sm:px-8 sm:py-8 animate-screen-in">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--nexus-border)] pb-5">
          <div>
            <h1 className="text-2xl font-semibold text-[#E6EDF7]">
              {tr('Configurações', 'Settings')}
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {tr(
                'Personalize idioma, cores, imagem de plano de fundo e atmosfera visual do seu universo. Tudo fica salvo localmente no computador.',
                'Customize language, colors, background image, and visual atmosphere of your universe. Everything is saved locally on your computer.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenUniverse}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] transition-colors hover:bg-[var(--nexus-accent-hover)]"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              {tr('Ver no Universo', 'View in Universe')}
            </button>
            <button
              type="button"
              onClick={onResetAppearance}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {tr('Restaurar padrão', 'Reset defaults')}
            </button>
          </div>
        </div>

        {/* Idioma / Language */}
        <section
          aria-label={tr('Idioma do aplicativo', 'Application language')}
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] px-5 py-4"
        >
          <div className="flex items-start gap-3">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[var(--nexus-accent)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-[#E6EDF7]">
                {tr('Idioma', 'Language')}
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {tr(
                  'Escolha o idioma da interface, datas e calendário de revisões.',
                  'Choose the language for the interface, dates, and review calendar.'
                )}
              </p>
            </div>
          </div>
          <div
            role="group"
            aria-label={tr('Selecionar idioma', 'Select language')}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] p-1"
          >
            <button
              type="button"
              aria-pressed={!isEn}
              onClick={() => onChangeAppearance({ language: 'pt-BR' })}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                !isEn
                  ? 'bg-[var(--nexus-accent)] text-[var(--nexus-accent-ink)]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              Português (BR)
            </button>
            <button
              type="button"
              aria-pressed={isEn}
              onClick={() => onChangeAppearance({ language: 'en' })}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                isEn
                  ? 'bg-[var(--nexus-accent)] text-[var(--nexus-accent-ink)]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </section>

        {/* Pré-visualização ao vivo do Universo */}
        <section
          aria-label={tr('Pré-visualização do tema e fundo', 'Theme and background preview')}
          className="relative h-48 w-full overflow-hidden rounded-2xl border border-[var(--nexus-border)] sm:h-56"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${palette.bgCenter} 0%, ${palette.bgMid} 58%, ${palette.bgEdge} 100%)`,
          }}
        >
          {effectiveBgUrl && (
            <img
              src={effectiveBgUrl}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{
                objectFit: appearance.bgImageFit,
                opacity: appearance.bgImageOpacity,
                filter: appearance.bgImageBlur > 0 ? `blur(${appearance.bgImageBlur}px)` : undefined,
                transform: appearance.bgImageBlur > 0 ? 'scale(1.06)' : undefined,
              }}
            />
          )}

          {effectiveBgUrl && appearance.bgOverlayOpacity > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: palette.bg, opacity: appearance.bgOverlayOpacity }}
            />
          )}

          {/* Estrelas simuladas conforme densidade */}
          {appearance.showStars && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              {PREVIEW_STARS.slice(
                0,
                Math.max(12, Math.round((appearance.starDensity / MAX_STAR_DENSITY) * PREVIEW_STARS.length))
              ).map(
                (star, i) => (
                  <span
                    key={i}
                    className="absolute rounded-full bg-[#DCE9FF]"
                    style={{
                      left: star.left,
                      top: star.top,
                      width: star.size,
                      height: star.size,
                      opacity: star.opacity,
                    }}
                  />
                )
              )}
            </div>
          )}

          {/* Nebulosa e mini-sistema demonstrativo */}
          {appearance.showNebulae && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                background: `radial-gradient(circle, ${palette.accent}2B 0%, ${palette.accent}00 70%)`,
              }}
            />
          )}

          <div className="relative z-10 flex h-full w-full items-center justify-center">
            <div className="relative h-[172px] w-full max-w-[780px]">
              <svg viewBox="0 0 780 172" className="absolute inset-0 h-full w-full" aria-hidden="true">
                {appearance.showOrbits && (
                  <circle
                    cx="278"
                    cy="78"
                    r="66"
                    fill="none"
                    stroke="#94A3B8"
                    strokeOpacity="0.18"
                    strokeDasharray="4 6"
                  />
                )}
                <line
                  x1="110"
                  y1="78"
                  x2="278"
                  y2="78"
                  stroke="#F59E0B"
                  strokeOpacity={0.62 * appearance.connectionOpacity}
                  strokeWidth="1.8"
                  strokeDasharray="5 4"
                />
                <line
                  x1="278"
                  y1="78"
                  x2="434"
                  y2="72"
                  stroke={palette.accent}
                  strokeOpacity={0.75 * appearance.connectionOpacity}
                  strokeWidth="1.8"
                />
                <line
                  x1="434"
                  y1="72"
                  x2="568"
                  y2="82"
                  stroke={palette.accent}
                  strokeOpacity={0.72 * appearance.connectionOpacity}
                  strokeWidth="1.6"
                />
                <line
                  x1="568"
                  y1="82"
                  x2="682"
                  y2="70"
                  stroke={palette.accent}
                  strokeOpacity={0.58 * appearance.connectionOpacity}
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                />
              </svg>

              {/* Buraco Negro */}
              <div
                className="absolute flex -translate-x-1/2 flex-col items-center"
                style={{ top: '24px', left: '14.1%' }}
              >
                <SkinPreviewCanvas
                  nodeType="black_hole"
                  skinId={appearance.nodeSkins.black_hole}
                  size={108}
                  radius={23}
                  score={92}
                  scoreFontId={appearance.scoreFont}
                  masteryColor="#F59E0B"
                  panelColor={palette.panel}
                  bgColor={palette.bg}
                  fontLoadedTick={fontLoadedTick}
                />
                <span className="-mt-1.5 whitespace-nowrap text-[11px] font-semibold text-[#E6EDF7]">
                  {tr('Buraco negro', 'Black hole')}
                </span>
              </div>

              {/* Sistema Solar */}
              <div
                className="absolute flex -translate-x-1/2 flex-col items-center"
                style={{ top: '30px', left: '35.6%' }}
              >
                <SkinPreviewCanvas
                  nodeType="system"
                  skinId={appearance.nodeSkins.system}
                  size={96}
                  radius={24}
                  score={84}
                  scoreFontId={appearance.scoreFont}
                  masteryColor="#22C55E"
                  panelColor={palette.panel}
                  bgColor={palette.bg}
                  fontLoadedTick={fontLoadedTick}
                />
                <span className="-mt-1 whitespace-nowrap text-[11px] font-semibold text-[#E6EDF7]">
                  {tr('Sistema solar', 'Solar system')}
                </span>
              </div>

              {/* Planeta */}
              <div
                className="absolute flex -translate-x-1/2 flex-col items-center"
                style={{ top: '32px', left: '55.6%' }}
              >
                <SkinPreviewCanvas
                  nodeType="planet"
                  skinId={appearance.nodeSkins.planet}
                  size={80}
                  radius={20}
                  score={72}
                  scoreFontId={appearance.scoreFont}
                  masteryColor={palette.accent}
                  panelColor={palette.panel}
                  bgColor={palette.bg}
                  fontLoadedTick={fontLoadedTick}
                />
                <span className="-mt-1 whitespace-nowrap text-[11px] font-medium text-[#CBD5E1]">
                  {tr('Planeta', 'Planet')}
                </span>
              </div>

              {/* Lua */}
              <div
                className="absolute flex -translate-x-1/2 flex-col items-center"
                style={{ top: '48px', left: '72.8%' }}
              >
                <SkinPreviewCanvas
                  nodeType="moon"
                  skinId={appearance.nodeSkins.moon}
                  size={68}
                  radius={16}
                  score={56}
                  scoreFontId={appearance.scoreFont}
                  masteryColor="#F59E0B"
                  panelColor={palette.panel}
                  bgColor={palette.bg}
                  fontLoadedTick={fontLoadedTick}
                />
                <span className="-mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#CBD5E1]">
                  {tr('Lua', 'Moon')}
                </span>
              </div>

              {/* Estrela */}
              <div
                className="absolute flex -translate-x-1/2 flex-col items-center"
                style={{ top: '38px', left: '87.4%' }}
              >
                <SkinPreviewCanvas
                  nodeType="star"
                  skinId={appearance.nodeSkins.star}
                  size={64}
                  radius={16}
                  score={null}
                  scoreFontId={appearance.scoreFont}
                  masteryColor="#A78BFA"
                  panelColor={palette.panel}
                  bgColor={palette.bg}
                  fontLoadedTick={fontLoadedTick}
                />
                <span className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#CBD5E1]">
                  {tr('Estrela', 'Star')}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Skins dos astros */}
        <section className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Orbit className="h-4 w-4 text-[var(--nexus-accent)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#E6EDF7]">
                  {tr('Skins dos astros', 'Node skins')}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {tr(
                  'Escolha um estilo visual para cada tipo de círculo no universo. O aro de domínio continua indicando seu progresso em qualquer skin.',
                  'Choose a visual style for each node type in the universe. The mastery ring continues to show your progress on every skin.'
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={nodeCount === 0}
              onClick={onRandomizeAllNodeSkins}
              title={
                nodeCount === 0
                  ? tr('Crie astros no universo para sortear skins', 'Create nodes in the universe to randomize skins')
                  : tr(
                      'Muda apenas o modelo visual de cada astro, mantendo posições, notas e conexões intactas',
                      'Changes only each node visual model, keeping positions, notes, and connections intact'
                    )
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] transition-colors hover:border-[var(--nexus-accent)]/60 hover:bg-[var(--nexus-elevated)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Shuffle className="h-3.5 w-3.5 text-[var(--nexus-accent)]" aria-hidden="true" />
              {tr('Sortear skins no universo', 'Randomize node skins')}
            </button>
          </div>

          <div className="mt-5 divide-y divide-[var(--nexus-border)]">
            {(
              [
                'black_hole',
                'system',
                'planet',
                'neutron_star',
                'star',
                'white_dwarf',
                'moon',
              ] as NodeType[]
            ).map((nodeType) => {
              const catalog = NODE_SKIN_CATALOG[nodeType];
              const customImages = appearance.customImagePacks?.[nodeType] ?? [];
              const allOptions: Array<{ id: string; name: string; description: string; customImageUrl?: string | null }> = [
                ...catalog.map((opt) =>
                  isEn && SKIN_OPTION_EN[opt.id]
                    ? { ...opt, name: SKIN_OPTION_EN[opt.id].name, description: SKIN_OPTION_EN[opt.id].description }
                    : opt
                ),
                ...customImages.map((img) => ({
                  id: img.id,
                  name: img.name,
                  description: tr('Textura personalizada', 'Custom texture'),
                  customImageUrl: img.dataUrl,
                })),
              ];
              const activeId = appearance.nodeSkins[nodeType];
              const metaLabel = isEn ? NODE_TYPE_SKIN_LABELS_EN[nodeType] : NODE_TYPE_SKIN_LABELS[nodeType];
              const sample = PREVIEW_NODE_META[nodeType];

              return (
                <div key={nodeType} className="py-4 first:pt-0 last:pb-0">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#E6EDF7]">{metaLabel.title}</h3>
                      <p className="text-[11px] text-[#94A3B8]">{metaLabel.subtitle}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {allOptions.map((option) => {
                      const active = activeId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            onChangeAppearance({
                              nodeSkins: {
                                ...appearance.nodeSkins,
                                [nodeType]: option.id,
                              },
                            })
                          }
                          className={`group flex flex-col items-center rounded-xl border p-3 text-center transition-colors ${
                            active
                              ? 'border-[var(--nexus-accent)] bg-[var(--nexus-elevated)] ring-1 ring-[var(--nexus-accent)]'
                              : 'border-[var(--nexus-border)] bg-[var(--nexus-surface)] hover:border-[var(--nexus-border-strong)]'
                          }`}
                        >
                          <div className="flex h-[72px] w-full items-center justify-center">
                            <SkinPreviewCanvas
                              nodeType={nodeType}
                              skinId={option.id}
                              size={72}
                              radius={sample.radius}
                              score={sample.score}
                              scoreFontId={appearance.scoreFont}
                              masteryColor={sample.color}
                              panelColor={palette.panel}
                              bgColor={palette.bg}
                              fontLoadedTick={fontLoadedTick}
                              customImageUrl={option.customImageUrl ?? null}
                            />
                          </div>
                          <div className="mt-1 text-xs font-semibold text-[#E6EDF7]">{option.name}</div>
                          <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#94A3B8]">
                            {option.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pacotes de Imagens Personalizadas (Skins Customizadas) */}
        <section className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[var(--nexus-accent)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#E6EDF7]">
              {tr('Pacotes de Imagens Personalizadas', 'Custom Image Packs')}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {tr(
              'Adicione imagens próprias para formar pacotes customizados para qualquer tipo de astro. O sistema exibe uma pré-visualização da área efetiva de recorte circular.',
              'Upload your own images to build custom packs for any astro type. A preview of the effective circular crop area is shown before saving.'
            )}
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {(
              [
                'black_hole',
                'system',
                'planet',
                'neutron_star',
                'star',
                'white_dwarf',
                'moon',
              ] as NodeType[]
            ).map((nodeType) => {
              const packName =
                nodeType === 'system'
                  ? tr('Pacote Sistemas Solares', 'Solar Systems Pack')
                  : nodeType === 'planet'
                    ? tr('Pacote Planetas', 'Planets Pack')
                    : nodeType === 'moon'
                      ? tr('Pacote Luas', 'Moons Pack')
                      : nodeType === 'star'
                        ? tr('Pacote Estrelas', 'Stars Pack')
                        : nodeType === 'white_dwarf'
                          ? tr('Pacote Anãs Brancas', 'White Dwarfs Pack')
                          : nodeType === 'neutron_star'
                            ? tr('Pacote Estrelas de Nêutrons', 'Neutron Stars Pack')
                            : tr('Pacote Buracos Negros', 'Black Holes Pack');
              const items = appearance.customImagePacks?.[nodeType] ?? [];

              return (
                <div key={nodeType} className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-semibold text-[#E6EDF7]">{packName}</h3>
                      <p className="text-[11px] text-[#94A3B8]">
                        {items.length}{' '}
                        {items.length === 1
                          ? tr('imagem adicionada', 'image added')
                          : tr('imagens adicionadas', 'images added')}
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]">
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {tr('Adicionar imagem', 'Add image')}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                            const cleanName = file.name.replace(/\.[^/.]+$/, '');
                            setCroppingItem({
                              file,
                              dataUrl,
                              nodeType,
                              name: cleanName || tr('Astro Customizado', 'Custom Node'),
                            });
                          };
                          reader.readAsDataURL(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {items.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {items.map((img) => (
                        <div
                          key={img.id}
                          className="group relative flex items-center gap-2 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-1.5 pr-2.5"
                        >
                          <div className="h-8 w-8 overflow-hidden rounded-full border border-[var(--nexus-border-strong)] bg-black/40">
                            <img src={img.dataUrl} alt={img.name} className="h-full w-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <div className="max-w-[120px] truncate text-xs font-medium text-[#E6EDF7]">{img.name}</div>
                            <div className="text-[10px] text-[#94A3B8]">
                              {tr('Textura ativa', 'Active texture')}
                            </div>
                          </div>
                          <button
                            type="button"
                            title={tr('Remover imagem do pacote', 'Remove image from pack')}
                            aria-label={tr(`Remover imagem ${img.name}`, `Remove image ${img.name}`)}
                            onClick={() => {
                              const updatedList = items.filter((x) => x.id !== img.id);
                              const nextPacks = {
                                ...(appearance.customImagePacks ?? {
                                  system: [],
                                  planet: [],
                                  moon: [],
                                  star: [],
                                  white_dwarf: [],
                                  neutron_star: [],
                                  black_hole: [],
                                  galaxy: [],
                                }),
                                [nodeType]: updatedList,
                              };
                              onChangeAppearance({ customImagePacks: nextPacks });
                            }}
                            className="ml-1 rounded p-1 text-[#94A3B8] hover:bg-rose-500/20 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg border border-dashed border-[var(--nexus-border)] p-3 text-center text-[11px] text-[#64748B]">
                      {tr(
                        'Nenhuma imagem personalizada neste pacote. Clique em adicionar para enviar.',
                        'No custom images in this pack yet. Click add to upload.'
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Fonte das porcentagens */}
        <section className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
          <div className="flex items-center gap-2">
            <Type className="h-4 w-4 text-[var(--nexus-accent)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#E6EDF7]">
              {tr('Fonte das porcentagens', 'Percentage font')}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {tr(
              'Personalize a tipografia dos números exibidos dentro de cada sistema solar, planeta e lua.',
              'Customize the typography of the percentages displayed inside each solar system, planet, and moon.'
            )}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {SCORE_FONT_OPTIONS.map((font) => {
              const active = appearance.scoreFont === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeAppearance({ scoreFont: font.id })}
                  className={`flex flex-col items-center rounded-xl border px-3 py-3.5 text-center transition-colors ${
                    active
                      ? 'border-[var(--nexus-accent)] bg-[var(--nexus-elevated)] ring-1 ring-[var(--nexus-accent)]'
                      : 'border-[var(--nexus-border)] bg-[var(--nexus-surface)] hover:border-[var(--nexus-border-strong)]'
                  }`}
                >
                  <span
                    className="text-2xl leading-none text-[#F8FAFC] tabular-nums"
                    style={{
                      fontFamily: font.familyCss,
                      fontWeight: font.weight,
                    }}
                  >
                    84%
                  </span>
                  <span className="mt-2 text-xs font-medium text-[#E6EDF7]">{font.name}</span>
                  <span className="text-[10px] text-[#94A3B8]">
                    {isEn ? (SCORE_FONT_STYLE_EN[font.id] ?? font.styleLabel) : font.styleLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Paletas prontas + Cores personalizadas */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5 lg:col-span-7">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[var(--nexus-accent)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#E6EDF7]">
                {tr('Temas prontos', 'Theme presets')}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(
                'Escolha uma atmosfera base. Você pode ajustar qualquer cor depois.',
                'Choose a base atmosphere. You can fine-tune any color afterwards.'
              )}
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {THEME_PRESETS.map((preset) => {
                const active = appearance.themePreset === preset.id;
                const presetText = isEn && THEME_PRESET_EN[preset.id]
                  ? THEME_PRESET_EN[preset.id]
                  : { name: preset.name, description: preset.description };
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(preset)}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--nexus-accent)] bg-[var(--nexus-elevated)]'
                        : 'border-[var(--nexus-border)] bg-[var(--nexus-surface)] hover:border-[var(--nexus-border-strong)]'
                    }`}
                  >
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10"
                      style={{
                        background: `radial-gradient(circle at 30% 30%, ${preset.panelColor}, ${preset.bgColor})`,
                      }}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#E6EDF7]">{presetText.name}</div>
                      <div className="truncate text-[11px] text-[#94A3B8]">{presetText.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cores personalizadas */}
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5 lg:col-span-5">
            <h2 className="text-sm font-semibold text-[#E6EDF7]">
              {tr('Cores personalizadas', 'Custom colors')}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(
                'Ajuste destaque, fundo e superfícies dos painéis.',
                'Adjust accent, background, and panel surfaces.'
              )}
            </p>

            <div className="mt-4 space-y-4">
              {(
                [
                  { key: 'accentColor', label: tr('Cor de destaque', 'Accent color'), value: appearance.accentColor },
                  { key: 'bgColor', label: tr('Cor do fundo', 'Background color'), value: appearance.bgColor },
                  { key: 'panelColor', label: tr('Cor dos painéis', 'Panel color'), value: appearance.panelColor },
                ] as const
              ).map((field) => (
                <div key={field.key} className="flex items-center justify-between gap-3">
                  <label htmlFor={`color-${field.key}`} className="text-xs font-medium text-[#CBD5E1]">
                    {field.label}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`color-${field.key}`}
                      type="color"
                      value={normalizeHex(field.value, '#38BDF8')}
                      onChange={(e) =>
                        onChangeAppearance({
                          themePreset: 'custom',
                          [field.key]: e.target.value.toUpperCase(),
                        })
                      }
                      className="h-8 w-10 cursor-pointer rounded border border-[var(--nexus-border-strong)] bg-transparent p-0.5"
                    />
                    <span className="w-16 font-mono text-xs text-[#94A3B8] tabular-nums">
                      {field.value.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}

              <div className="border-t border-[var(--nexus-border)] pt-3">
                <div className="mb-2 text-[11px] font-medium text-[#94A3B8]">
                  {tr('Atalhos para cor de destaque', 'Accent color presets')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_SWATCHES.map((swatch) => {
                    const selected = appearance.accentColor.toUpperCase() === swatch;
                    return (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={tr(`Usar cor de destaque ${swatch}`, `Use accent color ${swatch}`)}
                        onClick={() =>
                          onChangeAppearance({ themePreset: 'custom', accentColor: swatch })
                        }
                        className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
                          selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[var(--nexus-panel)]' : ''
                        }`}
                        style={{ backgroundColor: swatch }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Imagem de plano de fundo */}
        <section className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[var(--nexus-accent)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#E6EDF7]">
                  {tr('Imagem de plano de fundo', 'Background image')}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {tr(
                  'Envie qualquer imagem do seu computador (salva direto no banco local, sem limite de 5 MB) ou escolha um fundo espacial pronto.',
                  'Upload any image from your computer (saved directly in local storage, no 5 MB limit) or choose a built-in space background.'
                )}
              </p>
            </div>
            {(appearance.bgImageUrl || appearance.builtinBackground !== 'none') && (
              <button
                type="button"
                onClick={() => {
                  if (appearance.bgImageUrl) onClearBackground();
                  onChangeAppearance({ builtinBackground: 'none' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Remover fundo', 'Remove background')}
              </button>
            )}
          </div>

          {/* Dropzone de upload */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingOver(true);
            }}
            onDragLeave={() => setDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingOver(false);
              handleFileChosen(e.dataTransfer.files?.[0]);
            }}
            className={`mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed p-4 transition-colors ${
              draggingOver
                ? 'border-[var(--nexus-accent)] bg-[var(--nexus-elevated)]'
                : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)]'
            }`}
          >
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#E6EDF7]">
                {appearance.bgImageUrl
                  ? tr(
                      `Imagem ativa: ${appearance.bgImageName ?? 'plano-de-fundo'}`,
                      `Active image: ${appearance.bgImageName ?? 'background'}`
                    )
                  : tr(
                      'Usar imagem própria (PNG, JPG, WebP ou GIF)',
                      'Use your own image (PNG, JPG, WebP, or GIF)'
                    )}
              </div>
              <div className="mt-0.5 text-xs text-[#94A3B8]">
                {tr(
                  'Arraste um arquivo aqui ou clique para selecionar do computador.',
                  'Drag a file here or click to choose from your computer.'
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Escolher imagem', 'Choose image')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleFileChosen(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Fundos espaciais prontos offline */}
          <div className="mt-5">
            <div className="mb-2.5 text-xs font-medium text-[#CBD5E1]">
              {tr('Fundos prontos integrados (100% offline)', 'Built-in backgrounds (100% offline)')}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {BUILTIN_BACKGROUNDS.map((bg) => {
                const active = !appearance.bgImageUrl && appearance.builtinBackground === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectBuiltinBg(bg.id)}
                    className={`group overflow-hidden rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-[var(--nexus-accent)] ring-1 ring-[var(--nexus-accent)]'
                        : 'border-[var(--nexus-border)] hover:border-[var(--nexus-border-strong)]'
                    }`}
                  >
                    <div
                      className="h-14 w-full"
                      style={{
                        background: bg.previewCss,
                        backgroundSize: bg.id === 'star_grid' ? '18px 18px' : 'cover',
                      }}
                    />
                    <div className="bg-[var(--nexus-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[#CBD5E1] group-hover:text-white">
                      {isEn ? (BUILTIN_BG_EN[bg.id] ?? bg.name) : bg.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders de ajuste da imagem */}
          <div className="mt-6 grid grid-cols-1 gap-5 border-t border-[var(--nexus-border)] pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="bg-opacity" className="text-[#CBD5E1]">
                  {tr('Opacidade da imagem', 'Image opacity')}
                </label>
                <span className="font-mono text-[#94A3B8] tabular-nums">
                  {Math.round(appearance.bgImageOpacity * 100)}%
                </span>
              </div>
              <input
                id="bg-opacity"
                type="range"
                min={0}
                max={100}
                value={Math.round(appearance.bgImageOpacity * 100)}
                onChange={(e) => onChangeAppearance({ bgImageOpacity: Number(e.target.value) / 100 })}
                className="w-full accent-[var(--nexus-accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="bg-blur" className="text-[#CBD5E1]">
                  {tr('Desfoque (blur)', 'Blur')}
                </label>
                <span className="font-mono text-[#94A3B8] tabular-nums">
                  {appearance.bgImageBlur}px
                </span>
              </div>
              <input
                id="bg-blur"
                type="range"
                min={0}
                max={20}
                value={appearance.bgImageBlur}
                onChange={(e) => onChangeAppearance({ bgImageBlur: Number(e.target.value) })}
                className="w-full accent-[var(--nexus-accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="bg-overlay" className="text-[#CBD5E1]">
                  {tr('Escurecimento', 'Dimming')}
                </label>
                <span className="font-mono text-[#94A3B8] tabular-nums">
                  {Math.round(appearance.bgOverlayOpacity * 100)}%
                </span>
              </div>
              <input
                id="bg-overlay"
                type="range"
                min={0}
                max={85}
                value={Math.round(appearance.bgOverlayOpacity * 100)}
                onChange={(e) => onChangeAppearance({ bgOverlayOpacity: Number(e.target.value) / 100 })}
                className="w-full accent-[var(--nexus-accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-xs text-[#CBD5E1]">
                {tr('Ajuste da imagem', 'Image fit')}
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-1">
                {(
                  [
                    { id: 'cover', label: tr('Preencher', 'Cover') },
                    { id: 'contain', label: tr('Conter', 'Contain') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={appearance.bgImageFit === opt.id}
                    onClick={() => onChangeAppearance({ bgImageFit: opt.id })}
                    className={`rounded-md py-1 text-xs font-medium transition-colors ${
                      appearance.bgImageFit === opt.id
                        ? 'bg-[var(--nexus-accent)] text-[var(--nexus-accent-ink)]'
                        : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Efeitos visuais do Universo + Cores das galáxias */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5 lg:col-span-7">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--nexus-accent)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#E6EDF7]">
                {tr('Efeitos visuais do Universo', 'Universe visual effects')}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(
                'Controle os elementos decorativos do mapa espacial para deixar o visual mais limpo ou mais imersivo.',
                'Control decorative elements on the star map for a cleaner or more immersive look.'
              )}
            </p>

            <div className="mt-4 divide-y divide-[var(--nexus-border)]">
              {(
                [
                  {
                    key: 'showStars',
                    title: tr('Estrelas de fundo', 'Background stars'),
                    desc: tr(
                      'Exibe o campo estelar com efeito de profundidade ao mover o mapa.',
                      'Shows the starfield with depth parallax when panning the map.'
                    ),
                    value: appearance.showStars,
                  },
                  {
                    key: 'showNebulae',
                    title: tr('Nebulosas das galáxias', 'Galaxy nebulae'),
                    desc: tr(
                      'Mostra o brilho suave colorido ao redor de cada área.',
                      'Displays the soft colored glow around each area.'
                    ),
                    value: appearance.showNebulae,
                  },
                  {
                    key: 'showOrbits',
                    title: tr('Anéis orbitais', 'Orbital rings'),
                    desc: tr(
                      'Desenha órbitas sutis em volta das galáxias e sistemas.',
                      'Draws subtle orbital paths around galaxies and systems.'
                    ),
                    value: appearance.showOrbits,
                  },
                ] as const
              ).map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-[#E6EDF7]">{item.title}</div>
                    <div className="text-xs text-[#94A3B8]">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.value}
                    aria-label={item.title}
                    onClick={() => onChangeAppearance({ [item.key]: !item.value })}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                      item.value ? 'bg-[var(--nexus-accent)]' : 'bg-[var(--nexus-border-strong)]'
                    }`}
                  >
                    <span
                      className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        item.value ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 border-t border-[var(--nexus-border)] pt-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="star-density" className="text-[#CBD5E1]">
                    {tr('Densidade de estrelas', 'Star density')}
                  </label>
                  <span className="font-mono text-[#94A3B8] tabular-nums">
                    {appearance.starDensity}
                  </span>
                </div>
                <input
                  id="star-density"
                  type="range"
                  min={MIN_STAR_DENSITY}
                  max={MAX_STAR_DENSITY}
                  step={50}
                  disabled={!appearance.showStars}
                  value={appearance.starDensity}
                  onChange={(e) => onChangeAppearance({ starDensity: Number(e.target.value) })}
                  className="w-full accent-[var(--nexus-accent)] disabled:opacity-40"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="conn-opacity" className="text-[#CBD5E1]">
                    {tr('Intensidade das conexões', 'Connection intensity')}
                  </label>
                  <span className="font-mono text-[#94A3B8] tabular-nums">
                    {Math.round(appearance.connectionOpacity * 100)}%
                  </span>
                </div>
                <input
                  id="conn-opacity"
                  type="range"
                  min={20}
                  max={100}
                  value={Math.round(appearance.connectionOpacity * 100)}
                  onChange={(e) => onChangeAppearance({ connectionOpacity: Number(e.target.value) / 100 })}
                  className="w-full accent-[var(--nexus-accent)]"
                />
              </div>
            </div>
          </div>

          {/* Cores das galáxias existentes */}
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5 lg:col-span-5">
            <h2 className="text-sm font-semibold text-[#E6EDF7]">
              {tr('Cores das galáxias', 'Galaxy colors')}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(
                'Personalize a cor de identificação de cada grande área no mapa.',
                'Customize the identifying color for each major area on the map.'
              )}
            </p>

            {galaxies.length === 0 ? (
              <p className="mt-4 text-xs text-[#64748B]">
                {tr('Nenhuma galáxia criada ainda.', 'No galaxies created yet.')}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[var(--nexus-border)]">
                {galaxies.map((galaxy) => (
                  <div key={galaxy.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: galaxy.color }}
                      />
                      <span className="truncate text-sm text-[#E6EDF7]">{galaxy.name}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <input
                        type="color"
                        aria-label={tr(`Cor da galáxia ${galaxy.name}`, `Color for galaxy ${galaxy.name}`)}
                        value={normalizeHex(galaxy.color, '#38BDF8')}
                        onChange={(e) => onUpdateGalaxyColor(galaxy.id, e.target.value.toUpperCase())}
                        className="h-7 w-9 cursor-pointer rounded border border-[var(--nexus-border-strong)] bg-transparent p-0.5"
                      />
                      <span className="w-16 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                        {galaxy.color.toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Modal de Pré-visualização da Área Efetiva de Recorte */}
      {croppingItem && (
        <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="animate-modal-in w-full max-w-lg rounded-2xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-[#E6EDF7]">
              {tr('Área Efetiva de Recorte — Textura do Astro', 'Effective Crop Area — Node Texture')}
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(
                'Veja abaixo como sua imagem será recortada circularmente para encaixar perfeitamente no mapa estelar sem distorções.',
                'Preview below how your image will be circularly cropped to fit cleanly on the star map without distortion.'
              )}
            </p>

            <div className="my-6 flex flex-col items-center justify-center gap-4">
              <div className="relative flex h-48 w-48 items-center justify-center overflow-hidden rounded-full border-4 border-dashed border-[var(--nexus-accent)] bg-black/60 shadow-xl">
                <img
                  src={croppingItem.dataUrl}
                  alt={tr('Pré-visualização', 'Preview')}
                  className="absolute h-full w-full object-cover"
                />
                <div className="absolute inset-0 rounded-full border-2 border-white/40 pointer-events-none" />
                <span className="absolute bottom-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                  {tr('Área Efetiva Circular', 'Effective Circular Area')}
                </span>
              </div>

              <div className="w-full space-y-1.5">
                <label className="text-xs font-medium text-[#CBD5E1]" htmlFor="custom-astro-name">
                  {tr('Nome do astro ou skin', 'Node or skin name')}
                </label>
                <input
                  id="custom-astro-name"
                  type="text"
                  value={croppingItem.name}
                  onChange={(e) => setCroppingItem({ ...croppingItem, name: e.target.value })}
                  className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3.5 py-2 text-sm text-[#E6EDF7] focus:border-[var(--nexus-accent)] focus:outline-none"
                  placeholder={tr('Ex: Planeta Cristalino', 'e.g., Crystal Planet')}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCroppingItem(null)}
                className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
              >
                {tr('Cancelar', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const newImg: CustomAstroImage = {
                    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    name: croppingItem.name.trim() || tr('Astro Customizado', 'Custom Node'),
                    dataUrl: croppingItem.dataUrl,
                  };
                  const currentList = appearance.customImagePacks?.[croppingItem.nodeType] ?? [];
                  const nextPacks = {
                    ...(appearance.customImagePacks ?? {
                      system: [],
                      planet: [],
                      moon: [],
                      star: [],
                      white_dwarf: [],
                      neutron_star: [],
                      black_hole: [],
                      galaxy: [],
                    }),
                    [croppingItem.nodeType]: [...currentList, newImg],
                  };
                  onChangeAppearance({
                    customImagePacks: nextPacks,
                    nodeSkins: {
                      ...appearance.nodeSkins,
                      [croppingItem.nodeType]: newImg.id,
                    },
                  });
                  setCroppingItem(null);
                }}
                className="rounded-lg bg-[var(--nexus-accent)] px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
              >
                {tr('Salvar no Pacote', 'Save to Pack')}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
