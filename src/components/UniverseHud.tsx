import { useState } from 'react';
import {
  BoxSelect,
  ChevronDown,
  ChevronRight,
  Compass,
  Film,
  Layers,
  Link2,
  Maximize2,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  Galaxy,
  KnowledgeNode,
  MasteryStatus,
  NodeMastery,
} from '../types/nexus';
import type { CinematicFilterSettings } from '../engine/appearance';
import { MASTERY_META, type GalaxyMasterySummary } from '../engine/mastery';
import { getActiveZoomLayer, ZOOM_LAYER_PRESETS } from '../engine/semanticZoom';
import { getMasteryLabel, useI18n } from '../i18n';

interface UniverseHudProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  masteries: Record<string, NodeMastery>;
  galaxySummaries: Record<string, GalaxyMasterySummary>;
  focusedGalaxyId: string | null;
  selectedNodeId: string | null;
  statusFilter: MasteryStatus | 'all';
  connectMode: boolean;
  connectSourceId: string | null;
  multiSelectMode: boolean;
  multiSelectedCount: number;
  semanticZoom: boolean;
  cinematic: CinematicFilterSettings;
  zoom: number;
  overallScore: number;
  totalDueCount: number;
  onSearchSelect: (nodeId: string) => void;
  onFocusGalaxy: (galaxyId: string | null) => void;
  onCreateGalaxy: () => void;
  onStatusFilterChange: (filter: MasteryStatus | 'all') => void;
  onToggleConnectMode: () => void;
  onToggleMultiSelectMode: () => void;
  onClearMultiSelection: () => void;
  onToggleSemanticZoom: () => void;
  onUpdateCinematic: (patch: Partial<CinematicFilterSettings>) => void;
  onJumpToZoom: (zoom: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitAll: () => void;
  onStartReview: () => void;
}

const CINEMATIC_FILTER_OPTIONS: Array<{
  key: Exclude<keyof CinematicFilterSettings, 'enabled'>;
  labelPt: string;
  labelEn: string;
  descPt: string;
  descEn: string;
}> = [
  {
    key: 'hideNodeNames',
    labelPt: 'Nomes dos astros',
    labelEn: 'Astro names',
    descPt: 'Ocultar títulos de sistemas, planetas, estrelas e luas',
    descEn: 'Hide titles of systems, planets, stars, and moons',
  },
  {
    key: 'hidePercentages',
    labelPt: 'Porcentagens',
    labelEn: 'Percentages',
    descPt: 'Ocultar taxas de domínio nos astros e galáxias',
    descEn: 'Hide mastery rates on astros and galaxies',
  },
  {
    key: 'hideLineNames',
    labelPt: 'Nomes nas linhas',
    labelEn: 'Line labels',
    descPt: 'Ocultar rótulos das conexões entre astros',
    descEn: 'Hide labels on connections between astros',
  },
  {
    key: 'hideGalaxyNames',
    labelPt: 'Nomes das galáxias',
    labelEn: 'Galaxy names',
    descPt: 'Ocultar títulos e contadores das galáxias',
    descEn: 'Hide galaxy titles and counters',
  },
  {
    key: 'hideBadges',
    labelPt: 'Emblemas e alertas',
    labelEn: 'Badges and alerts',
    descPt: 'Ocultar contadores +N ocultos e alertas ▲',
    descEn: 'Hide +N hidden counters and ▲ alerts',
  },
  {
    key: 'hideMasteryBorders',
    labelPt: 'Aros de domínio',
    labelEn: 'Mastery rings',
    descPt: 'Ocultar aros coloridos de progresso e bordas de domínio',
    descEn: 'Hide colored progress rings and mastery borders',
  },
  {
    key: 'hideHud',
    labelPt: 'Tela limpa (ocultar painéis)',
    labelEn: 'Clean screen (hide panels)',
    descPt: 'Esconder busca, filtros, barra superior e placar',
    descEn: 'Hide search, filters, top bar, and scoreboard',
  },
];

const ZOOM_LAYER_EN: Record<string, { label: string; shortLabel: string; description: string }> = {
  galaxy: {
    label: 'Galaxies',
    shortLabel: 'Gal.',
    description: 'Macro view showing only galaxies',
  },
  system: {
    label: 'Systems',
    shortLabel: 'Sys.',
    description: 'Main systems and galaxies',
  },
  planet: {
    label: 'Planets',
    shortLabel: 'Pln.',
    description: 'Systems, planets, and stars',
  },
  detail: {
    label: 'Detail',
    shortLabel: 'All',
    description: 'Full detail including moons and subtopics',
  },
};

const FILTER_OPTIONS: Array<{ id: MasteryStatus | 'all'; glyph?: string; color?: string }> = [
  { id: 'all' },
  { id: 'mastered', glyph: '●', color: MASTERY_META.mastered.color },
  { id: 'unstable', glyph: '▲', color: MASTERY_META.unstable.color },
  { id: 'learning', glyph: '◐', color: MASTERY_META.learning.color },
  { id: 'critical', glyph: '✖', color: MASTERY_META.critical.color },
  { id: 'unstudied', glyph: '○', color: MASTERY_META.unstudied.color },
];

export function UniverseHud({
  galaxies,
  nodes,
  masteries,
  galaxySummaries,
  focusedGalaxyId,
  selectedNodeId,
  statusFilter,
  connectMode,
  connectSourceId,
  multiSelectMode,
  multiSelectedCount,
  semanticZoom,
  cinematic,
  zoom,
  overallScore,
  totalDueCount,
  onSearchSelect,
  onFocusGalaxy,
  onCreateGalaxy,
  onStatusFilterChange,
  onToggleConnectMode,
  onToggleMultiSelectMode,
  onClearMultiSelection,
  onToggleSemanticZoom,
  onUpdateCinematic,
  onJumpToZoom,
  onZoomIn,
  onZoomOut,
  onFitAll,
  onStartReview,
}: UniverseHudProps) {
  const { language, isEn, tr } = useI18n();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [galaxiesOpen, setGalaxiesOpen] = useState(false);
  const [cinematicMenuOpen, setCinematicMenuOpen] = useState(false);

  const isCleanHud = cinematic.enabled && cinematic.hideHud && !selectedNodeId;
  const activeFilterCount = CINEMATIC_FILTER_OPTIONS.filter((opt) => cinematic[opt.key]).length;

  const normalized = query.trim().toLowerCase();
  const matches = normalized
    ? nodes
        .filter(
          (n) =>
            n.name.toLowerCase().includes(normalized) ||
            n.category.toLowerCase().includes(normalized) ||
            n.tags.some((t) => t.toLowerCase().includes(normalized))
        )
        .slice(0, 8)
    : [];

  const connectSourceName = connectSourceId
    ? nodes.find((n) => n.id === connectSourceId)?.name
    : null;

  return (
    <>
      {/* Busca e explorador de galáxias (topo esquerdo) */}
      <div
        className={`pointer-events-none fixed left-4 z-20 flex w-[calc(100%-2rem)] max-w-xs flex-col gap-2 ${
          isCleanHud ? 'top-4' : 'top-[72px]'
        }`}
      >
        {!isCleanHud && (
          <>
            <div className="pointer-events-auto relative z-30">
          <div className="flex items-center gap-2 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 px-3 py-2 backdrop-blur-sm">
            <Search className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
              placeholder={tr('Buscar assunto no universo...', 'Search topic in the universe...')}
              aria-label={tr('Buscar assunto no universo', 'Search topic in the universe')}
              className="w-full bg-transparent text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={tr('Limpar busca', 'Clear search')}
                className="text-[#64748B] hover:text-[#E6EDF7]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {searchFocused && normalized.length > 0 && (
            <div className="absolute right-0 left-0 mt-1.5 overflow-hidden rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] shadow-xl">
              {matches.length === 0 ? (
                <div className="px-3 py-3 text-xs text-[#64748B]">
                  {tr(
                    `Nenhum conhecimento encontrado para "${query}".`,
                    `No knowledge found for "${query}".`
                  )}
                </div>
              ) : (
                <ul className="max-h-64 divide-y divide-[var(--nexus-border)] overflow-y-auto">
                  {matches.map((n) => {
                    const m = masteries[n.id];
                    const g = galaxies.find((gal) => gal.id === n.galaxyId);
                    const meta = MASTERY_META[m?.status ?? 'unstudied'];
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            onSearchSelect(n.id);
                            setQuery('');
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-xs hover:bg-[var(--nexus-elevated)]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#E6EDF7]">{n.name}</div>
                            <div className="truncate text-[#64748B]">
                              {g?.name} · {n.category}
                            </div>
                          </div>
                          <span
                            className="shrink-0 font-mono tabular-nums"
                            style={{ color: meta.color }}
                          >
                            {m?.score !== null && m?.score !== undefined ? `${m.score}%` : meta.glyph}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Explorador compacto de galáxias */}
        <div className="pointer-events-auto relative z-10 self-start">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setGalaxiesOpen((v) => !v)}
              aria-expanded={galaxiesOpen}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] backdrop-blur-sm hover:bg-[var(--nexus-surface)] hover:text-[#E6EDF7]"
            >
              {galaxiesOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
              )}
              {tr('Galáxias', 'Galaxies')} ({galaxies.length})
            </button>
            <button
              type="button"
              onClick={onCreateGalaxy}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 px-2.5 py-1.5 text-xs text-[#CBD5E1] backdrop-blur-sm hover:bg-[var(--nexus-surface)] hover:text-[#E6EDF7]"
            >
              <Plus className="h-3.5 w-3.5" />
              {tr('Galáxia', 'Galaxy')}
            </button>
          </div>

          {galaxiesOpen && (
            <div className="mt-1.5 w-64 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/96 p-2 shadow-xl backdrop-blur-sm">
              <button
                type="button"
                onClick={() => {
                  onFocusGalaxy(null);
                  setGalaxiesOpen(false);
                }}
                className={`mb-1 flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs ${
                  focusedGalaxyId === null
                    ? 'bg-[var(--nexus-elevated)] font-medium text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:bg-[var(--nexus-surface)] hover:text-[#E6EDF7]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5" />
                  {tr('Visão global', 'Global view')}
                </span>
                <span className="font-mono tabular-nums">{nodes.length}</span>
              </button>

              <div className="space-y-0.5 border-t border-[var(--nexus-border)] pt-1.5">
                {galaxies.map((g) => {
                  const s = galaxySummaries[g.id];
                  const active = focusedGalaxyId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        onFocusGalaxy(g.id);
                        setGalaxiesOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs ${
                        active
                          ? 'bg-[var(--nexus-elevated)] font-medium text-[#E6EDF7]'
                          : 'text-[#CBD5E1] hover:bg-[var(--nexus-surface)]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: g.color }}
                        />
                        <span className="truncate">{g.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                        {s?.averageScore !== null && s?.averageScore !== undefined
                          ? `${s.averageScore}%`
                          : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
          </>
        )}

        {/* Banner discreto enquanto o modo conectar está ativo */}
        {connectMode && (
          <div className="pointer-events-auto rounded-lg border border-sky-400/50 bg-[var(--nexus-panel)]/95 px-3 py-2 text-xs text-sky-200 backdrop-blur-sm">
            {connectSourceName
              ? tr(
                  `Clique no destino para ligar com "${connectSourceName}".`,
                  `Click the target to link with "${connectSourceName}".`
                )
              : tr('Modo conexão: clique no primeiro círculo.', 'Connect mode: click the first node.')}
            <button
              type="button"
              onClick={onToggleConnectMode}
              className="ml-2 font-semibold text-sky-400 hover:underline"
            >
              {tr('Cancelar', 'Cancel')}
            </button>
          </div>
        )}

        {/* Banner discreto enquanto o modo de seleção múltipla está ativo */}
        {multiSelectMode && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-sky-400/50 bg-[var(--nexus-panel)]/95 px-3 py-2 text-xs text-sky-100 backdrop-blur-sm">
            <span>
              {multiSelectedCount > 0
                ? isEn
                  ? `${multiSelectedCount} ${multiSelectedCount === 1 ? 'astro selected' : 'astros selected'} — drag any of them to move together.`
                  : `${multiSelectedCount} ${multiSelectedCount === 1 ? 'astro selecionado' : 'astros selecionados'} — arraste qualquer um deles para mover juntos.`
                : tr(
                    'Seleção múltipla: clique nos astros ou arraste no vazio para selecionar.',
                    'Multi-select: click astros or drag on empty space to select.'
                  )}
            </span>
            {multiSelectedCount > 0 && (
              <button
                type="button"
                onClick={onClearMultiSelection}
                className="font-semibold text-slate-300 hover:text-white hover:underline"
              >
                {tr('Limpar', 'Clear')}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMultiSelectMode}
              className="font-semibold text-sky-400 hover:underline"
            >
              {tr('Sair', 'Exit')}
            </button>
          </div>
        )}
      </div>

      {/* Resumo compacto no topo direito (oculto quando painel lateral está aberto ou tela limpa ativa) */}
      {!selectedNodeId && !isCleanHud && (
        <div className="fixed top-[72px] right-4 z-20 hidden items-center gap-3 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/90 px-3.5 py-2 text-xs backdrop-blur-sm sm:flex">
          <div className="text-[#94A3B8]">
            {tr('Domínio geral:', 'Overall mastery:')}{' '}
            <span className="font-mono font-semibold text-[#E6EDF7] tabular-nums">
              {overallScore}%
            </span>
          </div>
          {totalDueCount > 0 && (
            <>
              <span className="text-[#253249]" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={onStartReview}
                className="font-medium text-sky-300 hover:text-sky-200 hover:underline tabular-nums"
              >
                {isEn
                  ? `${totalDueCount} ${totalDueCount === 1 ? 'pending review' : 'pending reviews'}`
                  : `${totalDueCount} ${totalDueCount === 1 ? 'revisão pendente' : 'revisões pendentes'}`}
              </button>
            </>
          )}
        </div>
      )}

      {/* Filtros / Legenda de domínio (rodapé esquerdo; oculta quando um astro está aberto) */}
      {!selectedNodeId && !isCleanHud && (
        <div className="fixed bottom-4 left-4 z-20 hidden max-w-[calc(100vw-34rem)] items-center gap-1 overflow-x-auto rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/90 p-1 backdrop-blur-sm lg:flex">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.id;
            const label =
              opt.id === 'all'
                ? tr('Todos', 'All')
                : `${opt.glyph} ${getMasteryLabel(opt.id, language)}`;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onStatusFilterChange(opt.id)}
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
                style={active && opt.color ? { color: opt.color } : undefined}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Controles de navegação espacial, modo cinemático e conexão (rodapé direito) */}
      <div
        className={`fixed bottom-4 z-20 flex flex-col items-end gap-1.5 transition-all ${
          selectedNodeId ? 'right-4 sm:right-[456px]' : 'right-4'
        }`}
      >
        {cinematicMenuOpen && (
          <div
            role="dialog"
            aria-label={tr('Filtros do modo cinemático', 'Cinematic mode filters')}
            className="animate-tab-in mb-1 w-[min(92vw,320px)] rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)]/96 p-3.5 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-[var(--nexus-accent)]" />
                  <h3 className="text-xs font-semibold text-[#E6EDF7]">
                    {tr('Modo cinemático', 'Cinematic mode')}
                  </h3>
                </div>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                  {tr(
                    'Escolha o que ocultar nos modos Por zoom e Todos visíveis.',
                    'Choose what to hide in By zoom and All visible modes.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCinematicMenuOpen(false)}
                aria-label={tr('Fechar filtros do modo cinemático', 'Close cinematic filters')}
                className="rounded-md p-1 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)]/80 px-2.5 py-2">
              <span className="text-xs font-medium text-[#E6EDF7]">
                {tr('Visualização cinemática', 'Cinematic view')}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={cinematic.enabled}
                onClick={() => onUpdateCinematic({ enabled: !cinematic.enabled })}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  cinematic.enabled
                    ? 'bg-[var(--nexus-accent)] text-[#07090E]'
                    : 'bg-[var(--nexus-elevated)] text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                {cinematic.enabled ? tr('Ativo', 'On') : tr('Inativo', 'Off')}
              </button>
            </div>

            <div className="mt-2.5 space-y-1">
              {CINEMATIC_FILTER_OPTIONS.map((opt) => {
                const checked = cinematic[opt.key];
                return (
                  <label
                    key={opt.key}
                    className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--nexus-surface)]/75"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const nextChecked = e.target.checked;
                        onUpdateCinematic({
                          ...(nextChecked && !cinematic.enabled ? { enabled: true } : {}),
                          [opt.key]: nextChecked,
                        });
                      }}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--nexus-accent)]"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-[#E6EDF7]">
                        {isEn ? opt.labelEn : opt.labelPt}
                      </span>
                      <span className="block text-[10.5px] leading-snug text-[#94A3B8]">
                        {isEn ? opt.descEn : opt.descPt}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--nexus-border)] pt-2.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateCinematic({
                    enabled: true,
                    hideNodeNames: true,
                    hidePercentages: true,
                    hideLineNames: true,
                    hideGalaxyNames: true,
                    hideBadges: true,
                    hideHud: false,
                  })
                }
                className="flex-1 rounded-md border border-[var(--nexus-border)] bg-[var(--nexus-surface)] px-2 py-1.5 text-[11px] font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                {tr('Ocultar rótulos', 'Hide labels')}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateCinematic({
                    enabled: true,
                    hideNodeNames: true,
                    hidePercentages: true,
                    hideLineNames: true,
                    hideGalaxyNames: true,
                    hideBadges: true,
                    hideHud: true,
                  })
                }
                className="flex-1 rounded-md border border-[var(--nexus-border)] bg-[var(--nexus-surface)] px-2 py-1.5 text-[11px] font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                {tr('Tela limpa total', 'Full clean view')}
              </button>
            </div>
          </div>
        )}
        {semanticZoom && (
          <div
            role="group"
            aria-label={tr('Níveis de zoom', 'Zoom levels')}
            className="flex items-center rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 p-0.5 backdrop-blur-sm"
          >
            {ZOOM_LAYER_PRESETS.map((preset) => {
              const activeLayer = getActiveZoomLayer(zoom);
              const active = activeLayer === preset.id;
              const en = ZOOM_LAYER_EN[preset.id];
              const pLabel = isEn && en ? en.label : preset.label;
              const pShort = isEn && en ? en.shortLabel : preset.shortLabel;
              const pDesc = isEn && en ? en.description : preset.description;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  title={`${pDesc} (${Math.round(preset.targetZoom * 100)}%)`}
                  onClick={() => onJumpToZoom(preset.targetZoom)}
                  className={`rounded-md px-2 py-1 text-[10.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--nexus-accent)]/20 text-[#E6EDF7]'
                      : 'text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]'
                  }`}
                >
                  <span className="sm:hidden">{pShort}</span>
                  <span className="hidden sm:inline">{pLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => onUpdateCinematic({ enabled: !cinematic.enabled })}
              aria-pressed={cinematic.enabled}
              aria-label={tr('Alternar modo cinemático', 'Toggle cinematic mode')}
              title={
                cinematic.enabled
                  ? isEn
                    ? `Cinematic mode on (${activeFilterCount} ${activeFilterCount === 1 ? 'detail filtered' : 'details filtered'})`
                    : `Modo cinemático ativo (${activeFilterCount} ${activeFilterCount === 1 ? 'detalhe filtrado' : 'detalhes filtrados'})`
                  : tr(
                      'Ativar modo cinemático: observar o universo sem nomes e porcentagens',
                      'Enable cinematic mode: explore the universe without names and percentages'
                    )
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-l-lg px-2.5 text-xs font-medium transition-colors ${
                cinematic.enabled
                  ? 'bg-[var(--nexus-accent)]/15 text-[#E6EDF7]'
                  : 'text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]'
              }`}
            >
              <Film
                className="h-3.5 w-3.5"
                style={cinematic.enabled ? { color: 'var(--nexus-accent)' } : undefined}
              />
              <span className="hidden sm:inline">{tr('Cinemático', 'Cinematic')}</span>
            </button>
            <button
              type="button"
              onClick={() => setCinematicMenuOpen((v) => !v)}
              aria-expanded={cinematicMenuOpen}
              aria-label={tr('Filtrar detalhes do modo cinemático', 'Filter cinematic mode details')}
              title={tr(
                'Escolher detalhes para filtrar no modo cinemático',
                'Choose details to filter in cinematic mode'
              )}
              className={`flex h-9 w-8 items-center justify-center rounded-r-lg border-l border-[var(--nexus-border)] transition-colors ${
                cinematicMenuOpen || cinematic.enabled
                  ? 'text-[var(--nexus-accent)] hover:bg-[var(--nexus-elevated)]'
                  : 'text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleSemanticZoom}
            aria-pressed={semanticZoom}
            aria-label={tr('Alternar visualização por nível de zoom', 'Toggle view by zoom level')}
            title={
              semanticZoom
                ? tr(
                    'Modo por zoom ativo: astros menores surgem ao aproximar',
                    'Zoom mode active: smaller astros appear as you zoom in'
                  )
                : tr(
                    'Ativar modo por zoom: ocultar astros menores ao afastar',
                    'Enable zoom mode: hide smaller astros when zoomed out'
                  )
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur-sm transition-colors ${
              semanticZoom
                ? 'border-[var(--nexus-accent)]/60 bg-[var(--nexus-accent)]/15 text-[#E6EDF7]'
                : 'border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" style={semanticZoom ? { color: 'var(--nexus-accent)' } : undefined} />
            <span className="hidden sm:inline">{tr('Por zoom', 'By zoom')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleConnectMode}
            aria-pressed={connectMode}
            aria-label={tr('Ativar modo de conexão entre círculos', 'Toggle node connection mode')}
            title={tr('Conectar círculos', 'Connect nodes')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur-sm transition-colors sm:px-3 ${
              connectMode
                ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                : 'border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{tr('Conectar', 'Connect')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMultiSelectMode}
            aria-pressed={multiSelectMode}
            aria-label={tr('Ativar modo de seleção múltipla', 'Toggle multi-select mode')}
            title={tr(
              'Seleção múltipla (clique nos astros ou arraste no vazio para mover vários juntos)',
              'Multi-select (click astros or drag on empty space to move multiple together)'
            )}
            className={`inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-medium backdrop-blur-sm transition-colors ${
              multiSelectMode || multiSelectedCount > 0
                ? 'border-[var(--nexus-accent)]/70 bg-[var(--nexus-accent)]/20 text-[#E6EDF7]'
                : 'border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]'
            }`}
          >
            <BoxSelect
              className="h-3.5 w-3.5 shrink-0"
              style={
                multiSelectMode || multiSelectedCount > 0
                  ? { color: 'var(--nexus-accent)' }
                  : undefined
              }
            />
            {multiSelectedCount > 0 && (
              <span className="font-mono text-[11px] font-semibold tabular-nums">
                {multiSelectedCount}
              </span>
            )}
          </button>

          <div className="flex items-center rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 backdrop-blur-sm">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label={tr('Afastar zoom', 'Zoom out')}
              className="flex h-9 w-8 items-center justify-center rounded-l-lg text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] sm:w-9"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center font-mono text-[11px] text-[#94A3B8] tabular-nums sm:w-11">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label={tr('Aproximar zoom', 'Zoom in')}
              className="flex h-9 w-8 items-center justify-center text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] sm:w-9"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onFitAll}
              aria-label={tr('Ajustar universo à tela', 'Fit universe to screen')}
              title={tr('Ajustar visão global', 'Fit global view')}
              className="flex h-9 w-8 items-center justify-center rounded-r-lg border-l border-[var(--nexus-border)] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] sm:w-9"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Dica mínima apenas em telas vazias */}
      {nodes.length === 0 && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center p-6">
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/95 p-6 text-center">
            <Sparkles className="mx-auto mb-2 h-6 w-6 text-sky-400" />
            <p className="text-sm font-medium text-[#E6EDF7]">
              {tr('Seu universo está pronto para começar', 'Your universe is ready to begin')}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(
                'Clique em "Novo conhecimento" para criar seu primeiro círculo.',
                'Click "New knowledge" to create your first node.'
              )}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
