import { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { Galaxy, KnowledgeNode, NodeType, UniverseData } from '../types/nexus';
import { buildNodeDeletionPlan } from '../engine/dbUtils';

const GALAXY_COLORS = [
  { label: 'Azul Celeste', value: '#38BDF8' },
  { label: 'Esmeralda', value: '#34D399' },
  { label: 'Violeta', value: '#A78BFA' },
  { label: 'Âmbar', value: '#F59E0B' },
  { label: 'Coral', value: '#FB7185' },
  { label: 'Turquesa', value: '#2DD4BF' },
];

interface CreateGalaxyModalProps {
  onClose: () => void;
  onCreate: (input: { name: string; description: string; color: string }) => void;
}

export function CreateGalaxyModal({ onClose, onCreate }: CreateGalaxyModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(GALAXY_COLORS[0].value);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome da galáxia.');
      return;
    }
    onCreate({ name: trimmed, description: description.trim(), color });
    onClose();
  };

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-galaxy-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-galaxy-title" className="text-lg font-semibold text-[#E6EDF7]">
            Nova galáxia
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="galaxy-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Nome da área
            </label>
            <input
              id="galaxy-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex: Física, Economia, Música..."
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
            {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
          </div>

          <div>
            <label htmlFor="galaxy-desc" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Descrição
            </label>
            <textarea
              id="galaxy-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Quais temas pertencem a esta galáxia?"
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#CBD5E1]">Cor da região</span>
            <div className="flex flex-wrap gap-2">
              {GALAXY_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  aria-label={c.label}
                  aria-pressed={color === c.value}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                    color === c.value
                      ? 'border-sky-400 bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                      : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:text-[#E6EDF7]'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.value }} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--nexus-border-strong)] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
            >
              Criar galáxia
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateNodeModalProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  defaultGalaxyId?: string | null;
  defaultParentId?: string | null;
  defaultPosition?: { x: number; y: number } | null;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    description: string;
    galaxyId: string;
    parentId: string | null;
    nodeType: NodeType;
    category: string;
    tags: string[];
    positionX?: number;
    positionY?: number;
  }) => void;
}

export function CreateNodeModal({
  galaxies,
  nodes,
  defaultGalaxyId,
  defaultParentId,
  defaultPosition,
  onClose,
  onCreate,
}: CreateNodeModalProps) {
  const initialGalaxy = defaultGalaxyId || galaxies[0]?.id || '';
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [galaxyId, setGalaxyId] = useState(initialGalaxy);
  const [parentId, setParentId] = useState<string>(defaultParentId || '');
  const [nodeType, setNodeType] = useState<NodeType>(defaultParentId ? 'moon' : 'planet');
  const [category, setCategory] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [error, setError] = useState('');

  const availableParents = nodes.filter((n) => n.galaxyId === galaxyId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome do conhecimento.');
      return;
    }
    if (!galaxyId) {
      setError('Selecione uma galáxia.');
      return;
    }
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    onCreate({
      name: trimmed,
      description: description.trim(),
      galaxyId,
      parentId: parentId || null,
      nodeType,
      category: category.trim() || galaxies.find((g) => g.id === galaxyId)?.name || 'Geral',
      tags,
      positionX: defaultPosition?.x,
      positionY: defaultPosition?.y,
    });
    onClose();
  };

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-node-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-lg rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-node-title" className="text-lg font-semibold text-[#E6EDF7]">
            Novo conhecimento
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="node-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Nome do tópico
            </label>
            <input
              id="node-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex: Termodinâmica, Redes CNN, Mitose..."
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
            {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="node-galaxy" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Galáxia
              </label>
              <select
                id="node-galaxy"
                value={galaxyId}
                onChange={(e) => {
                  setGalaxyId(e.target.value);
                  setParentId('');
                }}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                {galaxies.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="node-type" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Nível espacial
              </label>
              <select
                id="node-type"
                value={nodeType}
                onChange={(e) => setNodeType(e.target.value as NodeType)}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                <option value="system">Sistema solar (assunto central)</option>
                <option value="planet">Planeta (tópico específico)</option>
                <option value="moon">Lua (subtópico ou conceito)</option>
                <option value="star">Estrela (conceito transversal)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="node-parent" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Dentro de (opcional)
              </label>
              <select
                id="node-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                <option value="">Nenhum (raiz da galáxia)</option>
                {availableParents.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="node-category" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Categoria
              </label>
              <input
                id="node-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex: Deep Learning"
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="node-desc" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Descrição breve
            </label>
            <textarea
              id="node-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo do conceito principal..."
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div>
            <label htmlFor="node-tags" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Tags (separadas por vírgula)
            </label>
            <input
              id="node-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Ex: matemática, prova, base"
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--nexus-border-strong)] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
            >
              Criar círculo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const NODE_TYPE_LABELS_PT: Record<NodeType, string> = {
  system: 'Sistema solar',
  planet: 'Planeta',
  moon: 'Lua',
  star: 'Estrela',
};

interface DeleteNodeModalProps {
  universe: UniverseData;
  nodeId: string;
  onClose: () => void;
  onConfirm: (nodeId: string) => void;
}

export function DeleteNodeModal({
  universe,
  nodeId,
  onClose,
  onConfirm,
}: DeleteNodeModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const plan = buildNodeDeletionPlan(universe, nodeId);
  const target = plan.target;
  if (!target) return null;

  const galaxy = universe.galaxies.find((g) => g.id === target.galaxyId);
  const parentNode = target.parentId
    ? universe.nodes.find((n) => n.id === target.parentId) ?? null
    : null;

  const hasNoteText = Boolean(universe.notes[nodeId]?.content?.trim());

  const affectedConnectedNodes = (() => {
    const seen = new Set<string>();
    const list: KnowledgeNode[] = [];
    for (const cid of plan.removedConnectionIds) {
      const conn = universe.connections.find((c) => c.id === cid);
      if (!conn) continue;
      const otherId = conn.sourceNodeId === nodeId ? conn.targetNodeId : conn.sourceNodeId;
      if (seen.has(otherId)) continue;
      const other = universe.nodes.find((n) => n.id === otherId);
      if (other) {
        seen.add(otherId);
        list.push(other);
      }
    }
    return list;
  })();

  const hasPermanentData =
    hasNoteText ||
    plan.removedQuestionIds.length > 0 ||
    plan.removedHistoryIds.length > 0 ||
    plan.removedAttachmentIds.length > 0 ||
    plan.removedConnectionIds.length > 0;

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-node-title"
      aria-describedby="delete-node-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in flex max-h-[88vh] w-full max-w-lg flex-col rounded-xl border border-rose-500/35 bg-[var(--nexus-panel)] shadow-2xl">
        {/* Cabeçalho de alerta */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--nexus-border)] px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="delete-node-title" className="text-base font-semibold text-[#E6EDF7]">
                Excluir astro definitivamente?
              </h2>
              <p id="delete-node-desc" className="mt-0.5 text-xs text-[#94A3B8]">
                Esta ação é permanente e não poderá ser desfeita depois.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancelar exclusão"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corpo com resumo do impacto */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4 text-xs">
          {/* Astro alvo */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)]/70 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: galaxy?.color ?? '#38BDF8' }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#E6EDF7]">
                  {target.name}
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  {galaxy?.name ?? 'Universo'} · {NODE_TYPE_LABELS_PT[target.nodeType]}
                </div>
              </div>
            </div>
            <span className="shrink-0 font-medium text-rose-400">Será excluído</span>
          </div>

          {/* Dados removidos permanentemente */}
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/8 p-3.5">
            <h3 className="font-semibold text-rose-200">
              Será removido permanentemente
            </h3>
            {hasPermanentData ? (
              <ul className="mt-2 space-y-1.5 text-[#CBD5E1] tabular-nums">
                {hasNoteText && (
                  <li>• As anotações de texto salvas neste astro</li>
                )}
                {plan.removedQuestionIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedQuestionIds.length}</strong>{' '}
                    {plan.removedQuestionIds.length === 1
                      ? 'pergunta cadastrada e seu agendamento FSRS'
                      : 'perguntas cadastradas e seus agendamentos FSRS'}
                  </li>
                )}
                {plan.removedHistoryIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedHistoryIds.length}</strong>{' '}
                    {plan.removedHistoryIds.length === 1
                      ? 'registro no histórico de revisões'
                      : 'registros no histórico de revisões'}
                  </li>
                )}
                {plan.removedAttachmentIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedAttachmentIds.length}</strong>{' '}
                    {plan.removedAttachmentIds.length === 1
                      ? 'anexo salvo (PDF, imagem ou arquivo)'
                      : 'anexos salvos (PDFs, imagens ou arquivos)'}
                  </li>
                )}
                {plan.removedConnectionIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedConnectionIds.length}</strong>{' '}
                    {plan.removedConnectionIds.length === 1
                      ? 'linha de conexão será desfeita'
                      : 'linhas de conexão serão desfeitas'}
                  </li>
                )}
              </ul>
            ) : (
              <p className="mt-1.5 text-[#94A3B8]">
                Apenas este astro (sem perguntas, anotações, anexos ou conexões vinculadas).
              </p>
            )}
          </div>

          {/* Astros afetados por conexões desfeitas */}
          {affectedConnectedNodes.length > 0 && (
            <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)]/55 p-3.5">
              <h3 className="font-semibold text-[#E6EDF7] tabular-nums">
                Astros com conexão afetada ({affectedConnectedNodes.length})
              </h3>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                Estes astros permanecem no universo, mas perderão a linha ligada a "{target.name}".
              </p>
              <ul className="mt-2 max-h-28 divide-y divide-[var(--nexus-border)] overflow-y-auto">
                {affectedConnectedNodes.map((other) => {
                  const otherGal = universe.galaxies.find((g) => g.id === other.galaxyId);
                  return (
                    <li
                      key={other.id}
                      className="flex items-center justify-between gap-2 py-1.5"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-[#CBD5E1]">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: otherGal?.color ?? '#38BDF8' }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{other.name}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#64748B]">
                        {NODE_TYPE_LABELS_PT[other.nodeType]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Astros filhos que serão revinculados */}
          {plan.reparentedChildren.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/8 p-3.5">
              <h3 className="font-semibold text-amber-200 tabular-nums">
                Subtópicos afetados ({plan.reparentedChildren.length})
              </h3>
              <p className="mt-0.5 text-[11px] text-[#CBD5E1]">
                Eles <strong>não serão excluídos</strong>: serão movidos automaticamente para{' '}
                {parentNode ? (
                  <strong className="text-[#E6EDF7]">"{parentNode.name}"</strong>
                ) : (
                  <strong className="text-[#E6EDF7]">
                    o nível principal de {galaxy?.name ?? 'sua galáxia'}
                  </strong>
                )}
                .
              </p>
              <ul className="mt-2 max-h-28 divide-y divide-amber-500/15 overflow-y-auto">
                {plan.reparentedChildren.map((child) => (
                  <li
                    key={child.id}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <span className="truncate text-[#E6EDF7]">{child.name}</span>
                    <span className="shrink-0 text-[11px] text-amber-200/80">
                      {NODE_TYPE_LABELS_PT[child.nodeType]}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Rodapé de confirmação */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--nexus-border)] px-6 py-4">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-lg border border-[var(--nexus-border-strong)] px-4 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(target.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Excluir definitivamente
          </button>
        </div>
      </div>
    </div>
  );
}
