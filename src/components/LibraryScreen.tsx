import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Download,
  Eye,
  FileCode2,
  FileText,
  FolderKanban,
  GitBranch,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Maximize2,
  Minus,
  Paperclip,
  Plus,
  Search,
  Trash2,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import type { KnowledgeNode, NoteAttachment, UniverseData } from '../types/nexus';
import {
  buildLogicalGraph,
  buildUnifiedLibrary,
  type LibraryFileCategory,
  type LogicalGraphNode,
  type UnifiedLibraryItem,
} from '../engine/library';
import { formatBytes } from '../engine/dbUtils';
import { AttachmentViewerModal, isPreviewableAttachment } from './AttachmentViewerModal';
import { getNodeTypeLabel, useI18n } from '../i18n';

type LibraryFilter = 'all' | 'pdf' | 'image' | 'text' | 'standalone' | 'shared';
type LibraryViewMode = 'graph' | 'grid';

interface LibraryScreenProps {
  universe: UniverseData;
  initialSelectedFileId?: string | null;
  linkingTargetNodeId?: string | null;
  onClearInitialSelection?: () => void;
  onExitLinkingMode?: () => void;
  onUploadStandaloneFiles: (files: File[]) => void;
  onToggleFileNodeLink: (fileId: string, nodeId: string) => void;
  onDeleteFile: (fileId: string) => void;
  onOpenNodeNotes: (nodeId: string) => void;
}

function CategoryBadgeIcon({ category, className }: { category: LibraryFileCategory; className?: string }) {
  if (category === 'pdf') return <FileText className={className} aria-hidden="true" />;
  if (category === 'image') return <ImageIcon className={className} aria-hidden="true" />;
  if (category === 'text') return <FileCode2 className={className} aria-hidden="true" />;
  return <Paperclip className={className} aria-hidden="true" />;
}

function categoryAccent(category: LibraryFileCategory): { text: string; bg: string; border: string; hex: string } {
  if (category === 'pdf') {
    return { text: 'text-sky-300', bg: 'bg-sky-500/12', border: 'border-sky-400/35', hex: '#38BDF8' };
  }
  if (category === 'image') {
    return { text: 'text-emerald-300', bg: 'bg-emerald-500/12', border: 'border-emerald-400/35', hex: '#34D399' };
  }
  if (category === 'text') {
    return { text: 'text-amber-300', bg: 'bg-amber-500/12', border: 'border-amber-400/35', hex: '#FBBF24' };
  }
  return { text: 'text-[#CBD5E1]', bg: 'bg-slate-500/15', border: 'border-slate-400/30', hex: '#94A3B8' };
}

export function LibraryScreen({
  universe,
  initialSelectedFileId,
  linkingTargetNodeId,
  onClearInitialSelection,
  onExitLinkingMode,
  onUploadStandaloneFiles,
  onToggleFileNodeLink,
  onDeleteFile,
  onOpenNodeNotes,
}: LibraryScreenProps) {
  const { language, tr } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const svgContainerRef = useRef<HTMLDivElement | null>(null);

  const [viewMode, setViewMode] = useState<LibraryViewMode>(() =>
    linkingTargetNodeId ? 'grid' : 'graph'
  );
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [galaxyFilter, setGalaxyFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [onlyWithFiles, setOnlyWithFiles] = useState(true);
  const [selectedGraphId, setSelectedGraphId] = useState<string | null>(null);
  const [linkSearch, setLinkSearch] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [pendingDeleteItem, setPendingDeleteItem] = useState<UnifiedLibraryItem | null>(null);
  const [viewerState, setViewerState] = useState<{ items: NoteAttachment[]; initialIndex: number } | null>(null);

  // Pan & Zoom do grafo lógico
  const [pan, setPan] = useState({ x: 32, y: 24 });
  const [zoom, setZoom] = useState(1);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; originX: number; originY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const galaxyMap = useMemo(
    () => new Map(universe.galaxies.map((g) => [g.id, g])),
    [universe.galaxies]
  );
  const nodeMap = useMemo(
    () => new Map(universe.nodes.map((n) => [n.id, n])),
    [universe.nodes]
  );

  const linkingTargetNode = linkingTargetNodeId
    ? nodeMap.get(linkingTargetNodeId) ?? null
    : null;

  useEffect(() => {
    if (linkingTargetNodeId) {
      setViewMode('grid');
      setSelectedGraphId(null);
      setFilter('all');
      setGalaxyFilter('all');
    }
  }, [linkingTargetNodeId]);

  const allItems = useMemo(() => buildUnifiedLibrary(universe), [universe]);

  useEffect(() => {
    if (initialSelectedFileId) {
      const exists = allItems.some((i) => i.id === initialSelectedFileId);
      if (exists) {
        setSelectedGraphId(`file:${initialSelectedFileId}`);
        setFilter('all');
        setGalaxyFilter('all');
      }
      onClearInitialSelection?.();
    }
  }, [initialSelectedFileId, allItems, onClearInitialSelection]);

  useEffect(() => {
    if (!pendingDeleteItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingDeleteItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingDeleteItem]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filter === 'pdf' && item.category !== 'pdf') return false;
      if (filter === 'image' && item.category !== 'image') return false;
      if (filter === 'text' && item.category !== 'text') return false;
      if (filter === 'standalone' && !item.isStandalone) return false;
      if (filter === 'shared' && !item.isShared) return false;

      if (galaxyFilter !== 'all') {
        const matchesGalaxy = item.linkedNodeIds.some((nid) => nodeMap.get(nid)?.galaxyId === galaxyFilter);
        if (!matchesGalaxy && !item.isStandalone) return false;
      }

      if (q) {
        const nameMatch = item.attachment.name.toLowerCase().includes(q);
        const astroMatch = item.linkedNodeIds.some((nid) =>
          (nodeMap.get(nid)?.name ?? '').toLowerCase().includes(q)
        );
        if (!nameMatch && !astroMatch) return false;
      }
      return true;
    });
  }, [allItems, filter, galaxyFilter, query, nodeMap]);

  const stats = useMemo(() => {
    const totalBytes = allItems.reduce((sum, i) => sum + (i.attachment.sizeBytes || 0), 0);
    return {
      total: allItems.length,
      standalone: allItems.filter((i) => i.isStandalone).length,
      shared: allItems.filter((i) => i.isShared).length,
      totalBytes,
    };
  }, [allItems]);

  const graph = useMemo(
    () =>
      buildLogicalGraph({
        universe,
        items: filteredItems,
        galaxyFilter,
        onlyWithFiles,
      }),
    [universe, filteredItems, galaxyFilter, onlyWithFiles]
  );

  const graphNodeMap = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph.nodes]
  );

  const fitGraphToViewport = () => {
    const el = svgContainerRef.current;
    if (!el) {
      setPan({ x: 24, y: 20 });
      setZoom(1);
      return;
    }
    const vw = Math.max(320, el.clientWidth - 32);
    const vh = Math.max(260, el.clientHeight - 32);
    const scaleX = vw / Math.max(1, graph.width);
    const scaleY = vh / Math.max(1, graph.height);
    const nextZoom = Math.max(0.45, Math.min(1.15, Math.min(scaleX, scaleY)));
    setZoom(nextZoom);
    setPan({
      x: Math.max(16, (el.clientWidth - graph.width * nextZoom) / 2),
      y: 20,
    });
  };

  useEffect(() => {
    if (viewMode === 'graph') {
      const id = window.requestAnimationFrame(fitGraphToViewport);
      return () => window.cancelAnimationFrame(id);
    }
  }, [viewMode, graph.width, graph.height]);

  // Calcula vizinhos destacados ao clicar num nó
  const highlightedIds = useMemo(() => {
    if (!selectedGraphId) return null;
    const set = new Set<string>([selectedGraphId]);
    for (const edge of graph.edges) {
      if (edge.sourceId === selectedGraphId) set.add(edge.targetId);
      if (edge.targetId === selectedGraphId) set.add(edge.sourceId);
    }
    return set;
  }, [selectedGraphId, graph.edges]);

  const selectedFileItem = useMemo(() => {
    if (!selectedGraphId?.startsWith('file:')) return null;
    const id = selectedGraphId.slice(5);
    return allItems.find((i) => i.id === id) ?? null;
  }, [selectedGraphId, allItems]);

  const selectedAstroNode = useMemo(() => {
    if (!selectedGraphId?.startsWith('astro:')) return null;
    const id = selectedGraphId.slice(6);
    return nodeMap.get(id) ?? null;
  }, [selectedGraphId, nodeMap]);

  const openInViewer = (attachment: NoteAttachment) => {
    if (!isPreviewableAttachment(attachment)) return;
    const previewable = allItems.map((i) => i.attachment).filter(isPreviewableAttachment);
    const idx = previewable.findIndex((a) => a.id === attachment.id);
    if (idx === -1) {
      setViewerState({ items: [attachment], initialIndex: 0 });
    } else {
      setViewerState({ items: previewable, initialIndex: idx });
    }
  };

  const handleFilesSelected = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length > 0) {
      onUploadStandaloneFiles(incoming);
    }
  };

  const candidateAstrosForLink = useMemo(() => {
    if (!selectedFileItem) return [];
    const q = linkSearch.trim().toLowerCase();
    return universe.nodes
      .filter((n) => {
        if (!q) return true;
        const gName = galaxyMap.get(n.galaxyId)?.name ?? '';
        return n.name.toLowerCase().includes(q) || gName.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aLinked = selectedFileItem.linkedNodeIds.includes(a.id) ? 0 : 1;
        const bLinked = selectedFileItem.linkedNodeIds.includes(b.id) ? 0 : 1;
        if (aLinked !== bLinked) return aLinked - bLinked;
        return a.name.localeCompare(b.name);
      });
  }, [selectedFileItem, universe.nodes, linkSearch, galaxyMap]);

  const renderGraphNode = (gNode: LogicalGraphNode) => {
    const isSelected = selectedGraphId === gNode.id;
    const isDimmed = highlightedIds !== null && !highlightedIds.has(gNode.id);
    const opacity = isDimmed ? 0.25 : 1;

    if (gNode.kind === 'astro' && gNode.astro) {
      return (
        <g
          key={gNode.id}
          transform={`translate(${gNode.x}, ${gNode.y})`}
          style={{ opacity, cursor: 'pointer', transition: 'opacity 160ms ease' }}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedGraphId(isSelected ? null : gNode.id);
          }}
        >
          <rect
            width={gNode.width}
            height={gNode.height}
            rx={10}
            fill={isSelected ? '#132033' : '#0E1522'}
            stroke={isSelected ? gNode.accentColor : '#243248'}
            strokeWidth={isSelected ? 1.8 : 1}
          />
          <rect
            x={0}
            y={8}
            width={4}
            height={gNode.height - 16}
            rx={2}
            fill={gNode.accentColor}
          />
          <text
            x={16}
            y={23}
            fill="#E6EDF7"
            fontSize="12.5"
            fontWeight="600"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {gNode.label.length > 21 ? `${gNode.label.slice(0, 20)}…` : gNode.label}
          </text>
          <text
            x={16}
            y={40}
            fill="#7C8FA8"
            fontSize="10.5"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {gNode.sublabel.length > 20 ? `${gNode.sublabel.slice(0, 19)}…` : gNode.sublabel}
          </text>
          <rect
            x={gNode.width - 34}
            y={17}
            width={22}
            height={20}
            rx={6}
            fill="#182235"
          />
          <text
            x={gNode.width - 23}
            y={31}
            fill={gNode.linkedCount > 0 ? '#7DD3FC' : '#64748B'}
            fontSize="10.5"
            fontWeight="600"
            textAnchor="middle"
            fontFamily="IBM Plex Mono, monospace"
          >
            {gNode.linkedCount}
          </text>
          <circle cx={gNode.width} cy={gNode.height / 2} r={3.5} fill={gNode.accentColor} />
        </g>
      );
    }

    if (gNode.kind === 'file' && gNode.file) {
      const f = gNode.file;
      const isStandalone = f.isStandalone;
      const isLinkedToTarget = Boolean(
        linkingTargetNode && f.linkedNodeIds.includes(linkingTargetNode.id)
      );
      return (
        <g
          key={gNode.id}
          transform={`translate(${gNode.x}, ${gNode.y})`}
          style={{ opacity, cursor: 'pointer', transition: 'opacity 160ms ease' }}
          onClick={(e) => {
            e.stopPropagation();
            if (linkingTargetNode) {
              onToggleFileNodeLink(f.id, linkingTargetNode.id);
              return;
            }
            setSelectedGraphId(isSelected ? null : gNode.id);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            openInViewer(f.attachment);
          }}
        >
          <rect
            width={gNode.width}
            height={gNode.height}
            rx={10}
            fill={isLinkedToTarget ? '#0F2A22' : isSelected ? '#132033' : '#0B121D'}
            stroke={
              isLinkedToTarget
                ? '#34D399'
                : isSelected
                  ? gNode.accentColor
                  : isStandalone
                    ? '#475569'
                    : '#243248'
            }
            strokeDasharray={isStandalone && !isLinkedToTarget ? '4 3' : undefined}
            strokeWidth={isLinkedToTarget || isSelected ? 1.8 : 1}
          />
          <circle cx={0} cy={gNode.height / 2} r={3.5} fill={isStandalone ? '#64748B' : gNode.accentColor} />
          <rect
            x={12}
            y={12}
            width={34}
            height={34}
            rx={7}
            fill={`${gNode.accentColor}1E`}
          />
          <text
            x={29}
            y={33}
            fill={gNode.accentColor}
            fontSize="9"
            fontWeight="700"
            textAnchor="middle"
            fontFamily="IBM Plex Mono, monospace"
          >
            {f.category === 'pdf'
              ? 'PDF'
              : f.category === 'image'
                ? 'IMG'
                : f.category === 'text'
                  ? 'TXT'
                  : 'ARQ'}
          </text>
          <text
            x={55}
            y={25}
            fill="#E6EDF7"
            fontSize="12"
            fontWeight="600"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {gNode.label.length > 22 ? `${gNode.label.slice(0, 21)}…` : gNode.label}
          </text>
          <text
            x={55}
            y={42}
            fill={isLinkedToTarget ? '#34D399' : isStandalone ? '#FBBF24' : '#7C8FA8'}
            fontSize="10.2"
            fontFamily="IBM Plex Mono, monospace"
          >
            {linkingTargetNode
              ? isLinkedToTarget
                ? tr('✓ vinculado', '✓ linked')
                : tr('+ clicar p/ vincular', '+ click to link')
              : isStandalone
                ? tr('avulso', 'unlinked')
                : f.isShared
                  ? tr(`${f.linkedNodeIds.length} astros`, `${f.linkedNodeIds.length} nodes`)
                  : formatBytes(f.attachment.sizeBytes)}
          </text>
        </g>
      );
    }

    return null;
  };

  return (
    <main
      className="relative flex flex-1 flex-col overflow-hidden bg-[var(--nexus-bg)] animate-screen-in"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files?.length) {
          handleFilesSelected(e.dataTransfer.files);
        }
      }}
    >
      {/* Overlay de drag & drop */}
      {isDragOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-sky-950/60 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-sky-400 bg-[var(--nexus-panel)] px-10 py-8 text-center shadow-2xl">
            <Upload className="mx-auto mb-2.5 h-8 w-8 text-sky-400" aria-hidden="true" />
            <div className="text-sm font-semibold text-[#E6EDF7]">
              {tr('Solte para enviar como arquivo avulso', 'Drop to upload as standalone file')}
            </div>
            <div className="mt-1 text-xs text-[#94A3B8]">
              {tr('Você poderá referenciá-lo em qualquer planeta depois.', 'You can link it to any planet afterwards.')}
            </div>
          </div>
        </div>
      )}

      {/* Cabeçalho e barra de controles */}
      <div className="shrink-0 border-b border-[var(--nexus-border)] bg-[var(--nexus-panel)]/70 px-4 py-4 sm:px-6">
        {linkingTargetNode && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/50 bg-sky-500/12 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    galaxyMap.get(linkingTargetNode.galaxyId)?.color ?? '#38BDF8',
                }}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#E6EDF7]">
                  {tr(
                    `Vinculando arquivos a: ${linkingTargetNode.name}`,
                    `Linking files to: ${linkingTargetNode.name}`
                  )}
                </div>
                <div className="text-[11px] text-sky-200/85">
                  {tr(
                    'Clique em qualquer arquivo abaixo para adicionar ou remover deste astro imediatamente.',
                    'Click any file below to immediately add or remove it from this node.'
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onExitLinkingMode?.();
                  onOpenNodeNotes(linkingTargetNode.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Voltar às Anotações', 'Back to Notes')}
              </button>
              {onExitLinkingMode && (
                <button
                  type="button"
                  onClick={onExitLinkingMode}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  {tr('Sair do modo vínculo', 'Exit link mode')}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <FolderKanban className="h-5 w-5 text-[var(--nexus-accent)]" aria-hidden="true" />
              <h1 className="text-lg font-semibold text-[#E6EDF7]">
                {tr('Biblioteca de arquivos', 'File library')}
              </h1>
              <span className="hidden font-mono text-xs text-[#64748B] tabular-nums sm:inline">
                {stats.total} {stats.total === 1 ? tr('arquivo', 'file') : tr('arquivos', 'files')} ·{' '}
                {stats.standalone} {stats.standalone === 1 ? tr('avulso', 'unlinked') : tr('avulsos', 'unlinked')} ·{' '}
                {formatBytes(stats.totalBytes)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {tr(
                'Mapa lógico simples mostrando como PDFs, imagens e textos se conectam entre seus astros.',
                'Simple logical map showing how PDFs, images, and texts connect across your nodes.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Alternador Grafo / Grade */}
            <div className="inline-flex rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('graph')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  viewMode === 'graph'
                    ? 'bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Mapa lógico', 'Logical map')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  viewMode === 'grid'
                    ? 'bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Grade visual', 'Visual grid')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {tr('Enviar arquivo avulso', 'Upload standalone file')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Barra de filtros */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('Buscar arquivo ou astro...', 'Search file or node...')}
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] py-1.5 pr-3 pl-8 text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:border-[var(--nexus-accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: tr('Todos', 'All') },
                { id: 'pdf', label: 'PDF' },
                { id: 'image', label: tr('Imagens', 'Images') },
                { id: 'text', label: tr('Textos', 'Texts') },
                { id: 'standalone', label: tr(`Avulsos (${stats.standalone})`, `Unlinked (${stats.standalone})`) },
                { id: 'shared', label: tr(`Compartilhados (${stats.shared})`, `Shared (${stats.shared})`) },
              ] as Array<{ id: LibraryFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition tabular-nums ${
                  filter === opt.id
                    ? 'border-[var(--nexus-accent)]/70 bg-sky-400/12 text-sky-200'
                    : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={galaxyFilter}
            onChange={(e) => setGalaxyFilter(e.target.value)}
            aria-label={tr('Filtrar por galáxia', 'Filter by galaxy')}
            className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-1.5 text-xs text-[#CBD5E1] focus:border-[var(--nexus-accent)] focus:outline-none"
          >
            <option value="all">{tr('Todas as galáxias', 'All galaxies')}</option>
            {universe.galaxies.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          {viewMode === 'graph' && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#94A3B8]">
              <input
                type="checkbox"
                checked={onlyWithFiles}
                onChange={(e) => setOnlyWithFiles(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--nexus-accent)]"
              />
              {tr('Ocultar astros sem arquivos', 'Hide nodes without files')}
            </label>
          )}
        </div>
      </div>

      {/* Área principal + Inspetor lateral */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {allItems.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="max-w-md rounded-2xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-8 text-center">
              <FolderKanban className="mx-auto mb-3 h-10 w-10 text-sky-400/75" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#E6EDF7]">
                {tr('Sua Biblioteca ainda está vazia', 'Your Library is empty')}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                {tr(
                  'Envie PDFs, imagens ou arquivos de texto avulsos aqui — ou dentro da aba Anotações de qualquer planeta — para enxergar todas as ligações lógicas do seu conhecimento.',
                  'Upload standalone PDFs, images, or text files here — or inside any planet Notes tab — to visualize all logical links across your knowledge.'
                )}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Enviar primeiro arquivo', 'Upload first file')}
              </button>
            </div>
          </div>
        ) : viewMode === 'graph' ? (
          <div
            ref={svgContainerRef}
            className="relative flex-1 overflow-hidden bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.04)_0%,transparent_65%)] select-none"
            onMouseDown={(e) => {
              if (e.button !== 0) return;
              dragRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                originX: pan.x,
                originY: pan.y,
              };
            }}
            onMouseMove={(e) => {
              if (!dragRef.current.active) return;
              setPan({
                x: dragRef.current.originX + (e.clientX - dragRef.current.startX),
                y: dragRef.current.originY + (e.clientY - dragRef.current.startY),
              });
            }}
            onMouseUp={() => {
              dragRef.current.active = false;
            }}
            onMouseLeave={() => {
              dragRef.current.active = false;
            }}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 1.1 : 0.91;
              setZoom((prev) => Math.max(0.35, Math.min(2, prev * delta)));
            }}
            onClick={() => setSelectedGraphId(null)}
          >
            {/* Legenda compacta no canto superior esquerdo */}
            <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)]/90 px-3 py-1.5 text-[10.5px] text-[#94A3B8] backdrop-blur-sm">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-4 bg-sky-400" />
                {tr('Enviado no astro', 'Uploaded on node')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0 w-4 border-t-2 border-dashed border-amber-300" />
                {tr('Referência cruzada', 'Cross-reference')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0 w-4 border-t border-slate-500" />
                {tr('Ligação entre astros', 'Link between nodes')}
              </span>
            </div>

            {/* Controles de zoom */}
            <div
              className="absolute right-3 bottom-3 z-10 flex items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)]/95 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.35, z * 0.85))}
                aria-label={tr('Diminuir zoom', 'Zoom out')}
                className="flex h-8 w-8 items-center justify-center rounded-l-lg text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[46px] text-center font-mono text-[11px] text-[#94A3B8] tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, z * 1.15))}
                aria-label={tr('Aumentar zoom', 'Zoom in')}
                className="flex h-8 w-8 items-center justify-center text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={fitGraphToViewport}
                aria-label={tr('Ajustar mapa lógico', 'Fit logical map')}
                title={tr('Ajustar à tela', 'Fit to screen')}
                className="flex h-8 w-8 items-center justify-center rounded-r-lg border-l border-[var(--nexus-border)] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <svg className="h-full w-full cursor-grab active:cursor-grabbing">
              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Rótulos de coluna */}
                <text
                  x={110}
                  y={32}
                  fill="#64748B"
                  fontSize="10.5"
                  fontWeight="700"
                  letterSpacing="0.08em"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {tr('ASTROS / CONHECIMENTOS', 'NODES / KNOWLEDGE')}
                </text>
                <text
                  x={500}
                  y={32}
                  fill="#64748B"
                  fontSize="10.5"
                  fontWeight="700"
                  letterSpacing="0.08em"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {tr('ARQUIVOS E MATERIAIS', 'FILES AND MATERIALS')}
                </text>

                {graph.standaloneHeaderY !== null && (
                  <text
                    x={500}
                    y={graph.standaloneHeaderY + 14}
                    fill="#FBBF24"
                    fontSize="10"
                    fontWeight="700"
                    letterSpacing="0.08em"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {tr('ARQUIVOS AVULSOS (SEM VÍNCULO)', 'UNLINKED STANDALONE FILES')}
                  </text>
                )}

                {/* Conexões lógicas entre astros (arcos sutis à esquerda) */}
                {graph.edges
                  .filter((e) => e.kind === 'knowledge')
                  .map((edge) => {
                    const src = graphNodeMap.get(edge.sourceId);
                    const tgt = graphNodeMap.get(edge.targetId);
                    if (!src || !tgt) return null;
                    const y1 = src.y + src.height / 2;
                    const y2 = tgt.y + tgt.height / 2;
                    const dist = Math.abs(y2 - y1);
                    const arcX = src.x - Math.min(82, 24 + dist * 0.14);
                    const isHighlighted =
                      selectedGraphId === edge.sourceId || selectedGraphId === edge.targetId;
                    const opacity =
                      highlightedIds === null ? 0.35 : isHighlighted ? 0.9 : 0.08;
                    return (
                      <path
                        key={edge.id}
                        d={`M ${src.x} ${y1} C ${arcX} ${y1}, ${arcX} ${y2}, ${tgt.x} ${y2}`}
                        fill="none"
                        stroke={isHighlighted ? '#7DD3FC' : '#475569'}
                        strokeWidth={isHighlighted ? 1.8 : 1.1}
                        style={{ opacity, transition: 'opacity 160ms ease' }}
                      />
                    );
                  })}

                {/* Conexões lógicas entre astros e arquivos */}
                {graph.edges
                  .filter((e) => e.kind !== 'knowledge')
                  .map((edge) => {
                    const src = graphNodeMap.get(edge.sourceId);
                    const tgt = graphNodeMap.get(edge.targetId);
                    if (!src || !tgt) return null;
                    const x1 = src.x + src.width;
                    const y1 = src.y + src.height / 2;
                    const x2 = tgt.x;
                    const y2 = tgt.y + tgt.height / 2;
                    const cpOffset = Math.max(60, (x2 - x1) * 0.48);
                    const isRef = edge.kind === 'refs';
                    const isHighlighted =
                      selectedGraphId === edge.sourceId || selectedGraphId === edge.targetId;
                    const opacity =
                      highlightedIds === null ? 0.65 : isHighlighted ? 1 : 0.1;

                    return (
                      <path
                        key={edge.id}
                        d={`M ${x1} ${y1} C ${x1 + cpOffset} ${y1}, ${x2 - cpOffset} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke={isRef ? '#FBBF24' : src.accentColor}
                        strokeDasharray={isRef ? '6 4' : undefined}
                        strokeWidth={isHighlighted ? 2.4 : 1.5}
                        style={{ opacity, transition: 'opacity 160ms ease' }}
                      />
                    );
                  })}

                {/* Nós */}
                {graph.nodes.map(renderGraphNode)}
              </g>
            </svg>
          </div>
        ) : (
          /* Visualização em Grade */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {filteredItems.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#64748B]">
                {tr('Nenhum arquivo corresponde aos filtros atuais.', 'No files match the current filters.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredItems.map((item) => {
                  const accent = categoryAccent(item.category);
                  const isSelected = selectedGraphId === `file:${item.id}`;
                  const isLinkedToTarget = Boolean(
                    linkingTargetNode && item.linkedNodeIds.includes(linkingTargetNode.id)
                  );
                  const canPreview = isPreviewableAttachment(item.attachment);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (linkingTargetNode) {
                          onToggleFileNodeLink(item.id, linkingTargetNode.id);
                          return;
                        }
                        setSelectedGraphId(`file:${item.id}`);
                      }}
                      className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-[var(--nexus-panel)] transition ${
                        isLinkedToTarget
                          ? 'border-emerald-400/80 bg-emerald-950/15 shadow-lg shadow-emerald-950/25'
                          : isSelected
                            ? 'border-[var(--nexus-accent)] shadow-lg shadow-sky-950/30'
                            : linkingTargetNode
                              ? 'border-[var(--nexus-border-strong)] hover:border-sky-400/80'
                              : 'border-[var(--nexus-border)] hover:border-[var(--nexus-border-strong)]'
                      }`}
                    >
                      {/* Capa visual */}
                      <div className="relative flex h-32 items-center justify-center overflow-hidden bg-[#060A12]">
                        {item.category === 'image' ? (
                          <img
                            src={item.attachment.dataUrl}
                            alt={item.attachment.name}
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className={`flex h-full w-full flex-col items-center justify-center gap-1.5 ${accent.bg}`}>
                            <CategoryBadgeIcon category={item.category} className={`h-8 w-8 ${accent.text}`} />
                            <span className={`font-mono text-[10px] font-bold tracking-wider uppercase ${accent.text}`}>
                              {item.category}
                            </span>
                          </div>
                        )}
                        <div className="absolute top-2 left-2 flex gap-1">
                          {item.isStandalone ? (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 backdrop-blur-sm">
                              {tr('Avulso', 'Unlinked')}
                            </span>
                          ) : item.isShared ? (
                            <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-sky-100 backdrop-blur-sm">
                              {item.linkedNodeIds.length} {tr('astros', 'nodes')}
                            </span>
                          ) : null}
                        </div>

                        {linkingTargetNode && (
                          <span
                            className={`absolute top-2 right-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold shadow backdrop-blur-sm ${
                              isLinkedToTarget
                                ? 'bg-emerald-500 text-[#052e16]'
                                : 'bg-black/70 text-sky-200 group-hover:bg-sky-500 group-hover:text-[#082f49]'
                            }`}
                          >
                            {isLinkedToTarget ? (
                              <>
                                <Check className="h-3 w-3" aria-hidden="true" />
                                {tr('Vinculado', 'Linked')}
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                {tr('Adicionar', 'Add')}
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-3">
                        <div className="truncate text-xs font-semibold text-[#E6EDF7]" title={item.attachment.name}>
                          {item.attachment.name}
                        </div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-[#64748B] tabular-nums">
                          {formatBytes(item.attachment.sizeBytes)}
                        </div>

                        {/* Astros vinculados */}
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {item.linkedNodeIds.length === 0 ? (
                            <span className="text-[10.5px] text-[#64748B]">
                              {tr('Aguardando vínculo com um astro', 'Waiting to link to a node')}
                            </span>
                          ) : (
                            item.linkedNodeIds.slice(0, 3).map((nid) => {
                              const n = nodeMap.get(nid);
                              if (!n) return null;
                              const g = galaxyMap.get(n.galaxyId);
                              return (
                                <span
                                  key={nid}
                                  className="inline-flex max-w-[130px] items-center gap-1 rounded bg-[var(--nexus-bg)] px-1.5 py-0.5 text-[10px] text-[#CBD5E1]"
                                >
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: g?.color ?? '#38BDF8' }}
                                  />
                                  <span className="truncate">{n.name}</span>
                                </span>
                              );
                            })
                          )}
                          {item.linkedNodeIds.length > 3 && (
                            <span className="rounded bg-[var(--nexus-bg)] px-1.5 py-0.5 text-[10px] text-[#94A3B8]">
                              +{item.linkedNodeIds.length - 3}
                            </span>
                          )}
                        </div>

                        {/* Ações rápidas */}
                        <div
                          className="mt-auto flex items-center justify-end gap-1 pt-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {canPreview && (
                            <button
                              type="button"
                              onClick={() => openInViewer(item.attachment)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--nexus-accent)] hover:bg-[var(--nexus-elevated)]"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              {tr('Ler', 'View')}
                            </button>
                          )}
                          <a
                            href={item.attachment.dataUrl}
                            download={item.attachment.name}
                            aria-label={tr('Baixar', 'Download')}
                            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteItem(item)}
                            aria-label={tr('Excluir arquivo', 'Delete file')}
                            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Inspetor lateral direito ao selecionar um Arquivo ou Astro */}
        {(selectedFileItem || selectedAstroNode) && (
          <aside className="flex w-full max-w-[340px] shrink-0 flex-col border-l border-[var(--nexus-border)] bg-[var(--nexus-panel)] shadow-2xl max-sm:absolute max-sm:inset-y-0 max-sm:right-0 max-sm:z-20">
            <div className="flex items-center justify-between border-b border-[var(--nexus-border)] px-4 py-3">
              <span className="text-xs font-semibold text-[#CBD5E1]">
                {selectedFileItem
                  ? tr('Detalhes do arquivo', 'File details')
                  : tr('Arquivos do astro', 'Node files')}
              </span>
              <button
                type="button"
                onClick={() => setSelectedGraphId(null)}
                aria-label={tr('Fechar detalhes', 'Close details')}
                className="rounded-md p-1 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {selectedFileItem && (
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {/* Preview */}
                {(() => {
                  const accent = categoryAccent(selectedFileItem.category);
                  const canPreview = isPreviewableAttachment(selectedFileItem.attachment);
                  return (
                    <div className="overflow-hidden rounded-xl border border-[var(--nexus-border)] bg-[#060A12]">
                      {selectedFileItem.category === 'image' ? (
                        <button
                          type="button"
                          onClick={() => openInViewer(selectedFileItem.attachment)}
                          className="block w-full"
                        >
                          <img
                            src={selectedFileItem.attachment.dataUrl}
                            alt={selectedFileItem.attachment.name}
                            className="max-h-44 w-full object-contain"
                          />
                        </button>
                      ) : (
                        <div className={`flex h-24 items-center justify-center gap-2 ${accent.bg}`}>
                          <CategoryBadgeIcon category={selectedFileItem.category} className={`h-7 w-7 ${accent.text}`} />
                          <span className={`font-mono text-xs font-bold uppercase ${accent.text}`}>
                            {selectedFileItem.category}
                          </span>
                        </div>
                      )}
                      <div className="border-t border-[var(--nexus-border)] p-3">
                        <div className="break-words text-sm font-semibold text-[#E6EDF7]">
                          {selectedFileItem.attachment.name}
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                          {formatBytes(selectedFileItem.attachment.sizeBytes)} ·{' '}
                          {selectedFileItem.isStandalone
                            ? tr('Arquivo avulso', 'Standalone file')
                            : `${selectedFileItem.linkedNodeIds.length} ${
                                selectedFileItem.linkedNodeIds.length === 1
                                  ? tr('astro vinculado', 'linked node')
                                  : tr('astros vinculados', 'linked nodes')
                              }`}
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {canPreview && (
                            <button
                              type="button"
                              onClick={() => openInViewer(selectedFileItem.attachment)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              {tr('Ler no app', 'Open reader')}
                            </button>
                          )}
                          <a
                            href={selectedFileItem.attachment.dataUrl}
                            download={selectedFileItem.attachment.name}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteItem(selectedFileItem)}
                            aria-label={tr('Excluir arquivo', 'Delete file')}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:border-rose-500/40 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Vincular / desvincular astros */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                    <Link2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    {tr('Referenciar em astros', 'Link to nodes')}
                  </div>
                  <input
                    type="text"
                    value={linkSearch}
                    onChange={(e) => setLinkSearch(e.target.value)}
                    placeholder={tr('Filtrar planeta ou astro...', 'Filter planet or node...')}
                    className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:border-[var(--nexus-accent)] focus:outline-none"
                  />

                  <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {candidateAstrosForLink.map((n: KnowledgeNode) => {
                      const linked = selectedFileItem.linkedNodeIds.includes(n.id);
                      const isOrigin = selectedFileItem.originNodeId === n.id;
                      const g = galaxyMap.get(n.galaxyId);
                      return (
                        <li
                          key={n.id}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                            linked
                              ? 'border-sky-400/45 bg-sky-400/10'
                              : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: g?.color ?? '#38BDF8' }}
                              />
                              <span className="truncate font-medium text-[#E6EDF7]">{n.name}</span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-[#64748B]">
                              {g?.name}
                              {isOrigin ? ` · ${tr('origem', 'origin')}` : linked ? ` · ${tr('referenciado', 'linked')}` : ''}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {linked && (
                              <button
                                type="button"
                                onClick={() => onOpenNodeNotes(n.id)}
                                title={tr('Abrir anotações deste astro', 'Open node notes')}
                                className="rounded p-1 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-sky-300"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleFileNodeLink(selectedFileItem.id, n.id)}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium transition ${
                                linked
                                  ? 'bg-[var(--nexus-elevated)] text-amber-200 hover:text-rose-300'
                                  : 'bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                              }`}
                            >
                              {linked ? (
                                <>
                                  <Unlink className="h-3 w-3" aria-hidden="true" />
                                  {tr('Desvincular', 'Unlink')}
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                  {tr('Vincular', 'Link')}
                                </>
                              )}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}

            {selectedAstroNode && !selectedFileItem && (
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-bg)] p-3.5">
                  <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: galaxyMap.get(selectedAstroNode.galaxyId)?.color ?? '#38BDF8' }}
                    />
                    <span>{galaxyMap.get(selectedAstroNode.galaxyId)?.name}</span>
                    <span>·</span>
                    <span>{getNodeTypeLabel(selectedAstroNode.nodeType, language)}</span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-[#E6EDF7]">{selectedAstroNode.name}</h3>
                  <button
                    type="button"
                    onClick={() => onOpenNodeNotes(selectedAstroNode.id)}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    {tr('Abrir aba Anotações', 'Open Notes tab')}
                  </button>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[#CBD5E1]">
                    {tr('Arquivos conectados', 'Connected files')}
                  </h4>
                  {allItems
                    .filter((item) => item.linkedNodeIds.includes(selectedAstroNode.id))
                    .map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)] px-2.5 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedGraphId(`file:${item.id}`)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-sky-300"
                        >
                          <CategoryBadgeIcon
                            category={item.category}
                            className={`h-3.5 w-3.5 shrink-0 ${categoryAccent(item.category).text}`}
                          />
                          <span className="truncate text-[#E6EDF7]">{item.attachment.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFileNodeLink(item.id, selectedAstroNode.id)}
                          title={tr('Desvincular deste astro', 'Unlink from this node')}
                          className="rounded p-1 text-[#64748B] hover:text-rose-400"
                        >
                          <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  {allItems.every((i) => !i.linkedNodeIds.includes(selectedAstroNode.id)) && (
                    <p className="text-xs text-[#64748B]">
                      {tr('Nenhum arquivo vinculado a este astro ainda.', 'No files linked to this node yet.')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Modal de confirmação de exclusão */}
      {pendingDeleteItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#E6EDF7]">
                  {tr('Excluir arquivo permanentemente?', 'Permanently delete file?')}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                  {tr(
                    `"${pendingDeleteItem.attachment.name}" será removido da Biblioteca${
                      pendingDeleteItem.linkedNodeIds.length > 0
                        ? ` e de ${pendingDeleteItem.linkedNodeIds.length} ${
                            pendingDeleteItem.linkedNodeIds.length === 1 ? 'astro vinculado' : 'astros vinculados'
                          }`
                        : ''
                    }.`,
                    `"${pendingDeleteItem.attachment.name}" will be removed from the Library${
                      pendingDeleteItem.linkedNodeIds.length > 0
                        ? ` and from ${pendingDeleteItem.linkedNodeIds.length} linked ${
                            pendingDeleteItem.linkedNodeIds.length === 1 ? 'node' : 'nodes'
                          }`
                        : ''
                    }.`
                  )}
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteItem(null)}
                className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
              >
                {tr('Cancelar', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDeleteItem.id;
                  setPendingDeleteItem(null);
                  if (selectedGraphId === `file:${id}`) setSelectedGraphId(null);
                  onDeleteFile(id);
                }}
                className="rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                {tr('Excluir arquivo', 'Delete file')}
              </button>
            </div>
          </div>
        </div>
      )}

      {viewerState && (
        <AttachmentViewerModal
          items={viewerState.items}
          initialIndex={viewerState.initialIndex}
          onClose={() => setViewerState(null)}
        />
      )}
    </main>
  );
}
