import { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { Galaxy, KnowledgeNode, NodeType, UniverseData } from '../types/nexus';
import { buildNodeDeletionPlan } from '../engine/dbUtils';
import { getNodeTypeLabel, useI18n } from '../i18n';

const GALAXY_COLORS = [
  { pt: 'Azul Celeste', en: 'Sky Blue', value: '#38BDF8' },
  { pt: 'Esmeralda', en: 'Emerald', value: '#34D399' },
  { pt: 'Violeta', en: 'Violet', value: '#A78BFA' },
  { pt: 'Âmbar', en: 'Amber', value: '#F59E0B' },
  { pt: 'Coral', en: 'Coral', value: '#FB7185' },
  { pt: 'Turquesa', en: 'Teal', value: '#2DD4BF' },
];

interface CreateGalaxyModalProps {
  onClose: () => void;
  onCreate: (input: { name: string; description: string; color: string }) => void;
}

export function CreateGalaxyModal({ onClose, onCreate }: CreateGalaxyModalProps) {
  const { tr } = useI18n();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(GALAXY_COLORS[0].value);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(tr('Informe o nome da galáxia.', 'Enter the galaxy name.'));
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
            {tr('Nova galáxia', 'New galaxy')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Fechar janela', 'Close dialog')}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="galaxy-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              {tr('Nome da área', 'Area name')}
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
              placeholder={tr('Ex: Física, Economia, Música...', 'E.g.: Physics, Economics, Music...')}
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
            {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
          </div>

          <div>
            <label htmlFor="galaxy-desc" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              {tr('Descrição', 'Description')}
            </label>
            <textarea
              id="galaxy-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr(
                'Quais temas pertencem a esta galáxia?',
                'Which topics belong to this galaxy?'
              )}
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#CBD5E1]">
              {tr('Cor da região', 'Region color')}
            </span>
            <div className="flex flex-wrap gap-2">
              {GALAXY_COLORS.map((c) => {
                const label = tr(c.pt, c.en);
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    aria-label={label}
                    aria-pressed={color === c.value}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                      color === c.value
                        ? 'border-sky-400 bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                        : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:text-[#E6EDF7]'
                    }`}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.value }} />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--nexus-border-strong)] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              {tr('Cancelar', 'Cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
            >
              {tr('Criar galáxia', 'Create galaxy')}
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
  const { tr } = useI18n();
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
      setError(tr('Informe o nome do conhecimento.', 'Enter the knowledge topic name.'));
      return;
    }
    if (!galaxyId) {
      setError(tr('Selecione uma galáxia.', 'Select a galaxy.'));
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
      category:
        category.trim() ||
        galaxies.find((g) => g.id === galaxyId)?.name ||
        tr('Geral', 'General'),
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
            {tr('Novo conhecimento', 'New knowledge')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Fechar janela', 'Close dialog')}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="node-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              {tr('Nome do tópico', 'Topic name')}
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
              placeholder={tr(
                'Ex: Termodinâmica, Redes CNN, Mitose...',
                'E.g.: Thermodynamics, CNNs, Mitosis...'
              )}
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
            {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="node-galaxy" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                {tr('Galáxia', 'Galaxy')}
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
                {tr('Nível espacial', 'Spatial level')}
              </label>
              <select
                id="node-type"
                value={nodeType}
                onChange={(e) => setNodeType(e.target.value as NodeType)}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                <option value="black_hole">{tr('Buraco negro (pilar / macroárea)', 'Black hole (pillar / macro area)')}</option>
                <option value="system">{tr('Sistema solar (assunto central)', 'Solar system (core subject)')}</option>
                <option value="planet">{tr('Planeta (tópico específico)', 'Planet (specific topic)')}</option>
                <option value="neutron_star">{tr('Estrela de nêutrons (tópico denso / avançado)', 'Neutron star (dense / advanced topic)')}</option>
                <option value="star">{tr('Estrela (conceito transversal)', 'Star (cross-cutting concept)')}</option>
                <option value="white_dwarf">{tr('Anã branca (síntese / conceito-chave)', 'White dwarf (synthesis / key concept)')}</option>
                <option value="moon">{tr('Lua (subtópico ou conceito)', 'Moon (subtopic or concept)')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="node-parent" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                {tr('Dentro de (opcional)', 'Inside (optional)')}
              </label>
              <select
                id="node-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                <option value="">{tr('Nenhum (raiz da galáxia)', 'None (galaxy root)')}</option>
                {availableParents.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="node-category" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                {tr('Categoria', 'Category')}
              </label>
              <input
                id="node-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={tr('Ex: Deep Learning', 'E.g.: Deep Learning')}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="node-desc" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              {tr('Descrição breve', 'Short description')}
            </label>
            <textarea
              id="node-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr('Resumo do conceito principal...', 'Summary of the main concept...')}
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div>
            <label htmlFor="node-tags" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              {tr('Tags (separadas por vírgula)', 'Tags (comma-separated)')}
            </label>
            <input
              id="node-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder={tr('Ex: matemática, prova, base', 'E.g.: math, exam, fundamentals')}
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--nexus-border-strong)] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              {tr('Cancelar', 'Cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
            >
              {tr('Criar círculo', 'Create topic')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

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
  const { language, tr } = useI18n();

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
                {tr('Excluir astro definitivamente?', 'Permanently delete this body?')}
              </h2>
              <p id="delete-node-desc" className="mt-0.5 text-xs text-[#94A3B8]">
                {tr(
                  'Esta ação é permanente e não poderá ser desfeita depois.',
                  'This action is permanent and cannot be undone.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Cancelar exclusão', 'Cancel deletion')}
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
                  {galaxy?.name ?? tr('Universo', 'Universe')} ·{' '}
                  {getNodeTypeLabel(target.nodeType, language)}
                </div>
              </div>
            </div>
            <span className="shrink-0 font-medium text-rose-400">
              {tr('Será excluído', 'Will be deleted')}
            </span>
          </div>

          {/* Dados removidos permanentemente */}
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/8 p-3.5">
            <h3 className="font-semibold text-rose-200">
              {tr('Será removido permanentemente', 'Will be permanently removed')}
            </h3>
            {hasPermanentData ? (
              <ul className="mt-2 space-y-1.5 text-[#CBD5E1] tabular-nums">
                {hasNoteText && (
                  <li>
                    • {tr('As anotações de texto salvas neste astro', 'Text notes saved in this topic')}
                  </li>
                )}
                {plan.removedQuestionIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedQuestionIds.length}</strong>{' '}
                    {plan.removedQuestionIds.length === 1
                      ? tr(
                          'pergunta cadastrada e seu agendamento FSRS',
                          'question and its FSRS schedule'
                        )
                      : tr(
                          'perguntas cadastradas e seus agendamentos FSRS',
                          'questions and their FSRS schedules'
                        )}
                  </li>
                )}
                {plan.removedHistoryIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedHistoryIds.length}</strong>{' '}
                    {plan.removedHistoryIds.length === 1
                      ? tr('registro no histórico de revisões', 'review history entry')
                      : tr('registros no histórico de revisões', 'review history entries')}
                  </li>
                )}
                {plan.removedAttachmentIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedAttachmentIds.length}</strong>{' '}
                    {plan.removedAttachmentIds.length === 1
                      ? tr('anexo salvo (PDF, imagem ou arquivo)', 'saved attachment (PDF, image, or file)')
                      : tr('anexos salvos (PDFs, imagens ou arquivos)', 'saved attachments (PDFs, images, or files)')}
                  </li>
                )}
                {plan.removedConnectionIds.length > 0 && (
                  <li>
                    • <strong className="text-[#E6EDF7]">{plan.removedConnectionIds.length}</strong>{' '}
                    {plan.removedConnectionIds.length === 1
                      ? tr('linha de conexão será desfeita', 'connection line will be removed')
                      : tr('linhas de conexão serão desfeitas', 'connection lines will be removed')}
                  </li>
                )}
              </ul>
            ) : (
              <p className="mt-1.5 text-[#94A3B8]">
                {tr(
                  'Apenas este astro (sem perguntas, anotações, anexos ou conexões vinculadas).',
                  'Only this topic (no linked questions, notes, attachments, or connections).'
                )}
              </p>
            )}
          </div>

          {/* Astros afetados por conexões desfeitas */}
          {affectedConnectedNodes.length > 0 && (
            <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)]/55 p-3.5">
              <h3 className="font-semibold text-[#E6EDF7] tabular-nums">
                {tr(
                  `Astros com conexão afetada (${affectedConnectedNodes.length})`,
                  `Connected bodies affected (${affectedConnectedNodes.length})`
                )}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                {tr(
                  `Estes astros permanecem no universo, mas perderão a linha ligada a "${target.name}".`,
                  `These bodies stay in your universe, but will lose their link to "${target.name}".`
                )}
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
                        {getNodeTypeLabel(other.nodeType, language)}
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
                {tr(
                  `Subtópicos afetados (${plan.reparentedChildren.length})`,
                  `Affected subtopics (${plan.reparentedChildren.length})`
                )}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#CBD5E1]">
                {language === 'en' ? (
                  <>
                    They <strong>will not be deleted</strong>: they will be moved automatically to{' '}
                    {parentNode ? (
                      <strong className="text-[#E6EDF7]">"{parentNode.name}"</strong>
                    ) : (
                      <strong className="text-[#E6EDF7]">
                        the root level of {galaxy?.name ?? 'their galaxy'}
                      </strong>
                    )}
                    .
                  </>
                ) : (
                  <>
                    Eles <strong>não serão excluídos</strong>: serão movidos automaticamente para{' '}
                    {parentNode ? (
                      <strong className="text-[#E6EDF7]">"{parentNode.name}"</strong>
                    ) : (
                      <strong className="text-[#E6EDF7]">
                        o nível principal de {galaxy?.name ?? 'sua galáxia'}
                      </strong>
                    )}
                    .
                  </>
                )}
              </p>
              <ul className="mt-2 max-h-28 divide-y divide-amber-500/15 overflow-y-auto">
                {plan.reparentedChildren.map((child) => (
                  <li
                    key={child.id}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <span className="truncate text-[#E6EDF7]">{child.name}</span>
                    <span className="shrink-0 text-[11px] text-amber-200/80">
                      {getNodeTypeLabel(child.nodeType, language)}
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
            {tr('Cancelar', 'Cancel')}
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
            {tr('Excluir definitivamente', 'Delete permanently')}
          </button>
        </div>
      </div>
    </div>
  );
}
