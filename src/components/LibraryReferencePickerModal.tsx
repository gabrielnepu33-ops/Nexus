import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  FileCode2,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Paperclip,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { KnowledgeNode } from '../types/nexus';
import type { LibraryFileCategory, UnifiedLibraryItem } from '../engine/library';
import { formatBytes } from '../engine/dbUtils';
import { useI18n } from '../i18n';

interface LibraryReferencePickerModalProps {
  currentNodeId: string;
  currentNodeName: string;
  items: UnifiedLibraryItem[];
  allNodes: KnowledgeNode[];
  onToggleLink: (fileId: string, nodeId: string) => void;
  onOpenLibrary: () => void;
  onClose: () => void;
}

type PickerFilter = 'all' | 'standalone' | LibraryFileCategory;

function TypeIcon({ category, className }: { category: LibraryFileCategory; className?: string }) {
  if (category === 'pdf') return <FileText className={className} aria-hidden="true" />;
  if (category === 'image') return <ImageIcon className={className} aria-hidden="true" />;
  if (category === 'text') return <FileCode2 className={className} aria-hidden="true" />;
  return <Paperclip className={className} aria-hidden="true" />;
}

export function LibraryReferencePickerModal({
  currentNodeId,
  currentNodeName,
  items,
  allNodes,
  onToggleLink,
  onOpenLibrary,
  onClose,
}: LibraryReferencePickerModalProps) {
  const { tr } = useI18n();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PickerFilter>('all');

  const nodeMap = useMemo(() => new Map(allNodes.map((n) => [n.id, n])), [allNodes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'standalone' && !item.isStandalone) return false;
      if (filter !== 'all' && filter !== 'standalone' && item.category !== filter) return false;
      if (q) {
        const nameMatch = item.attachment.name.toLowerCase().includes(q);
        const originName = item.originNodeId ? nodeMap.get(item.originNodeId)?.name ?? '' : '';
        if (!nameMatch && !originName.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, query, nodeMap]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Referenciar arquivo da Biblioteca', 'Reference file from Library')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-modal-backdrop fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="animate-modal-in flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--nexus-border)] px-5 py-4">
          <div className="flex items-start gap-2.5">
            <FolderKanban className="mt-0.5 h-5 w-5 shrink-0 text-[var(--nexus-accent)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-[#E6EDF7]">
                {tr('Referenciar da Biblioteca', 'Reference from Library')}
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {tr(
                  `Vincule PDFs, imagens ou textos existentes a "${currentNodeName}" sem duplicar o arquivo.`,
                  `Link existing PDFs, images, or texts to "${currentNodeName}" without duplicating files.`
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Fechar', 'Close')}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--nexus-border)] bg-[var(--nexus-bg)]/50 px-5 py-3">
          <div className="relative min-w-[180px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('Buscar por nome ou astro...', 'Search by name or node...')}
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] py-1.5 pr-3 pl-8 text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:border-[var(--nexus-accent)] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: tr('Todos', 'All') },
                { id: 'standalone', label: tr('Avulsos', 'Unlinked') },
                { id: 'pdf', label: 'PDF' },
                { id: 'image', label: tr('Imagens', 'Images') },
                { id: 'text', label: tr('Textos', 'Texts') },
              ] as Array<{ id: PickerFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                  filter === opt.id
                    ? 'border-[var(--nexus-accent)]/70 bg-sky-400/15 text-sky-200'
                    : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-xs text-[#94A3B8]">
                {items.length === 0
                  ? tr(
                      'Ainda não há arquivos na Biblioteca. Envie arquivos avulsos na aba Biblioteca ou anexando diretamente neste astro.',
                      'There are no files in the Library yet. Upload standalone files in the Library tab or directly on this node.'
                    )
                  : tr('Nenhum arquivo encontrado para este filtro.', 'No files found for this filter.')}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLibrary();
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
              >
                <FolderKanban className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                {tr('Ir para a Biblioteca', 'Go to Library')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {filtered.map((item) => {
                const isLinked = item.linkedNodeIds.includes(currentNodeId);
                const originName = item.originNodeId ? nodeMap.get(item.originNodeId)?.name : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleLink(item.id, currentNodeId)}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      isLinked
                        ? 'border-sky-400/60 bg-sky-400/10'
                        : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)] hover:border-[var(--nexus-border-strong)] hover:bg-[var(--nexus-surface)]'
                    }`}
                  >
                    {item.category === 'image' ? (
                      <img
                        src={item.attachment.dataUrl}
                        alt={item.attachment.name}
                        className="h-12 w-12 shrink-0 rounded-lg bg-[#05070B] object-cover"
                      />
                    ) : (
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${
                          item.category === 'pdf'
                            ? 'bg-sky-500/12 text-sky-300'
                            : item.category === 'text'
                              ? 'bg-amber-500/12 text-amber-300'
                              : 'bg-slate-500/15 text-[#CBD5E1]'
                        }`}
                      >
                        <TypeIcon category={item.category} className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-[#E6EDF7]">
                        {item.attachment.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] text-[#94A3B8] tabular-nums">
                        <span>{formatBytes(item.attachment.sizeBytes)}</span>
                        <span>·</span>
                        <span>
                          {item.isStandalone
                            ? tr('Avulso', 'Unlinked')
                            : originName
                              ? originName
                              : `${item.linkedNodeIds.length} ${tr('astros', 'nodes')}`}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        isLinked
                          ? 'bg-sky-400 text-[var(--nexus-accent-ink)]'
                          : 'bg-[var(--nexus-elevated)] text-[#CBD5E1]'
                      }`}
                    >
                      {isLinked ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--nexus-border)] px-5 py-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLibrary();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 hover:underline"
          >
            <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
            {tr('Gerenciar na Biblioteca', 'Manage in Library')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--nexus-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
          >
            {tr('Concluir', 'Done')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
