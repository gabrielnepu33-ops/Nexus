import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Layers,
  Link2,
  Maximize2,
  Minus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  Galaxy,
  KnowledgeNode,
  MasteryStatus,
  NodeMastery,
} from '../types/nexus';
import { MASTERY_META, type GalaxyMasterySummary } from '../engine/mastery';
import { getActiveZoomLayer, ZOOM_LAYER_PRESETS } from '../engine/semanticZoom';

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
  semanticZoom: boolean;
  zoom: number;
  overallScore: number;
  totalDueCount: number;
  onSearchSelect: (nodeId: string) => void;
  onFocusGalaxy: (galaxyId: string | null) => void;
  onCreateGalaxy: () => void;
  onStatusFilterChange: (filter: MasteryStatus | 'all') => void;
  onToggleConnectMode: () => void;
  onToggleSemanticZoom: () => void;
  onJumpToZoom: (zoom: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitAll: () => void;
  onStartReview: () => void;
}

const FILTER_OPTIONS: Array<{ id: MasteryStatus | 'all'; label: string; color?: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'mastered', label: '● Dominado', color: MASTERY_META.mastered.color },
  { id: 'unstable', label: '▲ Instável', color: MASTERY_META.unstable.color },
  { id: 'learning', label: '◐ Em aprendizagem', color: MASTERY_META.learning.color },
  { id: 'critical', label: '✖ Crítico', color: MASTERY_META.critical.color },
  { id: 'unstudied', label: '○ Não estudado', color: MASTERY_META.unstudied.color },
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
  semanticZoom,
  zoom,
  overallScore,
  totalDueCount,
  onSearchSelect,
  onFocusGalaxy,
  onCreateGalaxy,
  onStatusFilterChange,
  onToggleConnectMode,
  onToggleSemanticZoom,
  onJumpToZoom,
  onZoomIn,
  onZoomOut,
  onFitAll,
  onStartReview,
}: UniverseHudProps) {
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [galaxiesOpen, setGalaxiesOpen] = useState(false);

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
      <div className="pointer-events-none fixed top-[72px] left-4 z-20 flex w-[calc(100%-2rem)] max-w-xs flex-col gap-2">
        <div className="pointer-events-auto relative z-30">
          <div className="flex items-center gap-2 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 px-3 py-2 backdrop-blur-sm">
            <Search className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
              placeholder="Buscar assunto no universo..."
              aria-label="Buscar assunto no universo"
              className="w-full bg-transparent text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar busca"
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
                  Nenhum conhecimento encontrado para "{query}".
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
              Galáxias ({galaxies.length})
            </button>
            <button
              type="button"
              onClick={onCreateGalaxy}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 px-2.5 py-1.5 text-xs text-[#CBD5E1] backdrop-blur-sm hover:bg-[var(--nexus-surface)] hover:text-[#E6EDF7]"
            >
              <Plus className="h-3.5 w-3.5" />
              Galáxia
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
                  Visão global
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

        {/* Banner discreto enquanto o modo conectar está ativo */}
        {connectMode && (
          <div className="pointer-events-auto rounded-lg border border-sky-400/50 bg-[var(--nexus-panel)]/95 px-3 py-2 text-xs text-sky-200 backdrop-blur-sm">
            {connectSourceName
              ? `Clique no destino para ligar com "${connectSourceName}".`
              : 'Modo conexão: clique no primeiro círculo.'}
            <button
              type="button"
              onClick={onToggleConnectMode}
              className="ml-2 font-semibold text-sky-400 hover:underline"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>

      {/* Resumo compacto no topo direito (oculto quando painel lateral está aberto) */}
      {!selectedNodeId && (
        <div className="fixed top-[72px] right-4 z-20 hidden items-center gap-3 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/90 px-3.5 py-2 text-xs backdrop-blur-sm sm:flex">
          <div className="text-[#94A3B8]">
            Domínio geral:{' '}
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
                {totalDueCount} {totalDueCount === 1 ? 'revisão pendente' : 'revisões pendentes'}
              </button>
            </>
          )}
        </div>
      )}

      {/* Filtros / Legenda de domínio (rodapé esquerdo) */}
      <div className="fixed bottom-4 left-4 z-20 hidden max-w-[calc(100vw-25rem)] items-center gap-1 overflow-x-auto rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/90 p-1 backdrop-blur-sm lg:flex">
        {FILTER_OPTIONS.map((opt) => {
          const active = statusFilter === opt.id;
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
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Controles de navegação espacial, camadas por zoom e conexão (rodapé direito) */}
      <div
        className={`fixed bottom-4 z-20 flex flex-col items-end gap-1.5 transition-all ${
          selectedNodeId ? 'right-4 sm:right-[456px]' : 'right-4'
        }`}
      >
        {semanticZoom && (
          <div
            role="group"
            aria-label="Níveis de zoom"
            className="flex items-center rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 p-0.5 backdrop-blur-sm"
          >
            {ZOOM_LAYER_PRESETS.map((preset) => {
              const activeLayer = getActiveZoomLayer(zoom);
              const active = activeLayer === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  title={`${preset.description} (${Math.round(preset.targetZoom * 100)}%)`}
                  onClick={() => onJumpToZoom(preset.targetZoom)}
                  className={`rounded-md px-2 py-1 text-[10.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--nexus-accent)]/20 text-[#E6EDF7]'
                      : 'text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]'
                  }`}
                >
                  <span className="sm:hidden">{preset.shortLabel}</span>
                  <span className="hidden sm:inline">{preset.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSemanticZoom}
            aria-pressed={semanticZoom}
            aria-label="Alternar visualização por nível de zoom"
            title={
              semanticZoom
                ? 'Modo por zoom ativo: astros menores surgem ao aproximar'
                : 'Ativar modo por zoom: ocultar astros menores ao afastar'
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur-sm transition-colors ${
              semanticZoom
                ? 'border-[var(--nexus-accent)]/60 bg-[var(--nexus-accent)]/15 text-[#E6EDF7]'
                : 'border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" style={semanticZoom ? { color: 'var(--nexus-accent)' } : undefined} />
            <span className="hidden sm:inline">Por zoom</span>
          </button>

          <button
            type="button"
            onClick={onToggleConnectMode}
            aria-pressed={connectMode}
            aria-label="Ativar modo de conexão entre círculos"
            title="Conectar círculos"
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium backdrop-blur-sm transition-colors sm:px-3 ${
              connectMode
                ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                : 'border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Conectar</span>
          </button>

          <div className="flex items-center rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/92 backdrop-blur-sm">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="Afastar zoom"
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
              aria-label="Aproximar zoom"
              className="flex h-9 w-8 items-center justify-center text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] sm:w-9"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onFitAll}
              aria-label="Ajustar universo à tela"
              title="Ajustar visão global"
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
            <p className="text-sm font-medium text-[#E6EDF7]">Seu universo está pronto para começar</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Clique em "Novo conhecimento" para criar seu primeiro círculo.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
