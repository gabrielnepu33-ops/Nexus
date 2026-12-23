import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Crosshair,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  Paperclip,
  Play,
  Plus,
  Trash2,
  X,
  Edit3,
  Check,
} from 'lucide-react';
import type {
  ConnectionType,
  Galaxy,
  KnowledgeConnection,
  KnowledgeNode,
  LearningState,
  NodeMastery,
  NodeType,
  NoteAttachment,
  NoteEntry,
  PanelTab,
  Question,
  QuestionType,
  ReviewHistoryItem,
} from '../types/nexus';
import { MASTERY_META } from '../engine/mastery';
import { createId } from '../engine/storage';
import { formatIntervalLabel } from '../engine/fsrs';

interface KnowledgePanelProps {
  node: KnowledgeNode;
  galaxies: Galaxy[];
  allNodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  mastery: NodeMastery;
  note: NoteEntry | undefined;
  questions: Question[];
  reviewHistory: ReviewHistoryItem[];
  learningStates: Record<string, LearningState>;
  activeTab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  onClose: () => void;
  onFocusNode: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<KnowledgeNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddSubtopic: (galaxyId: string, parentId: string) => void;
  onAddConnection: (sourceId: string, targetId: string, type: ConnectionType, label?: string) => void;
  onDeleteConnection: (connectionId: string) => void;
  onSaveNote: (nodeId: string, note: NoteEntry) => void;
  onAddAttachmentBlob?: (nodeId: string, file: File, kind: 'image' | 'file') => void;
  onDeleteAttachment?: (nodeId: string, attachmentId: string) => void;
  onCreateQuestion: (question: Question) => void;
  onUpdateQuestion: (questionId: string, patch: Partial<Question>) => void;
  onDeleteQuestion: (questionId: string) => void;
  onStartReviewNode: (nodeId: string) => void;
  onNotify: (msg: string) => void;
}

const NODE_TYPE_LABELS: Record<NodeType, string> = {
  system: 'Sistema solar',
  planet: 'Planeta',
  moon: 'Lua',
  star: 'Estrela',
};

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  open: 'Resposta aberta',
  multiple_choice: 'Múltipla escolha',
  true_false: 'Verdadeiro ou falso',
  fill_blank: 'Preenchimento de lacunas',
};

const RATING_LABELS: Record<number, string> = {
  1: 'Novamente',
  2: 'Difícil',
  3: 'Bom',
  4: 'Fácil',
};

const CONNECTION_TYPE_LABELS: Record<ConnectionType, string> = {
  related: 'Relacionado',
  prerequisite: 'Pré-requisito',
  application: 'Aplicação',
  contrast: 'Contraste',
};

function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(d);
}

function formatDueDate(iso: string | null): string {
  if (!iso) return 'Sem agendamento';
  const diffMs = Date.parse(iso) - Date.now();
  if (diffMs <= 0) return 'Pendente agora';
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return `Em ${formatIntervalLabel(diffDays)}`;
}

export function KnowledgePanel(props: KnowledgePanelProps) {
  const {
    node,
    galaxies,
    allNodes,
    connections,
    mastery,
    note,
    questions,
    reviewHistory,
    learningStates,
    activeTab,
    onTabChange,
    onClose,
  } = props;

  const meta = MASTERY_META[mastery.status];
  const galaxy = galaxies.find((g) => g.id === node.galaxyId);

  // Estado local de edição rápida de propriedades
  const [nameDraft, setNameDraft] = useState(node.name);
  const [descDraft, setDescDraft] = useState(node.description);
  const [catDraft, setCatDraft] = useState(node.category);
  const [tagsDraft, setTagsDraft] = useState(node.tags.join(', '));

  // Estado de conexão
  const [connTargetId, setConnTargetId] = useState('');
  const [connType, setConnType] = useState<ConnectionType>('related');
  const [connLabel, setConnLabel] = useState('');

  // Estado de notas
  const [noteDraft, setNoteDraft] = useState(note?.content ?? '');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [noteSavedStamp, setNoteSavedStamp] = useState<string | null>(null);

  // Estado de perguntas
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qType, setQType] = useState<QuestionType>('open');
  const [qText, setQText] = useState('');
  const [qAnswer, setQAnswer] = useState('');
  const [qOptions, setQOptions] = useState<string[]>(['', '', '', '']);
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qCorrectBool, setQCorrectBool] = useState(true);
  const [qBlank, setQBlank] = useState('');
  const [qDifficulty, setQDifficulty] = useState(2);
  const [qError, setQError] = useState('');

  useEffect(() => {
    setNameDraft(node.name);
    setDescDraft(node.description);
    setCatDraft(node.category);
    setTagsDraft(node.tags.join(', '));
    setNoteDraft(note?.content ?? '');
    setNoteSavedStamp(null);
    setShowQuestionForm(false);
    setEditingQuestionId(null);
    setQError('');
  }, [node.id]);

  // Autosave de anotações
  useEffect(() => {
    const currentSaved = note?.content ?? '';
    if (noteDraft === currentSaved) return;
    const timer = window.setTimeout(() => {
      props.onSaveNote(node.id, {
        id: note?.id ?? createId('note'),
        nodeId: node.id,
        content: noteDraft,
        links: note?.links ?? [],
        attachments: note?.attachments ?? [],
        updatedAt: new Date().toISOString(),
      });
      setNoteSavedStamp('Salvo localmente');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [noteDraft, node.id]);

  const nodeConnections = connections.filter(
    (c) => c.sourceNodeId === node.id || c.targetNodeId === node.id
  );
  const childNodes = allNodes.filter((n) => n.parentId === node.id);
  const parentNode = node.parentId ? allNodes.find((n) => n.id === node.parentId) : null;
  const availableConnTargets = allNodes.filter((n) => n.id !== node.id);

  const commitOverviewPatch = () => {
    const trimmedName = nameDraft.trim();
    if (!trimmedName) {
      setNameDraft(node.name);
      return;
    }
    const parsedTags = tagsDraft
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    props.onUpdateNode(node.id, {
      name: trimmedName,
      description: descDraft.trim(),
      category: catDraft.trim() || node.category,
      tags: parsedTags,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = linkUrl.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const entry: NoteEntry = {
      id: note?.id ?? createId('note'),
      nodeId: node.id,
      content: noteDraft,
      links: [
        ...(note?.links ?? []),
        { id: createId('lnk'), title: linkTitle.trim() || normalizedUrl, url: normalizedUrl },
      ],
      attachments: note?.attachments ?? [],
      updatedAt: new Date().toISOString(),
    };
    props.onSaveNote(node.id, entry);
    setLinkTitle('');
    setLinkUrl('');
  };

  const handleRemoveLink = (linkId: string) => {
    if (!note) return;
    props.onSaveNote(node.id, {
      ...note,
      content: noteDraft,
      links: note.links.filter((l) => l.id !== linkId),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'file') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      props.onNotify('Limite individual de 50 MB por anexo.');
      return;
    }
    if (props.onAddAttachmentBlob) {
      props.onAddAttachmentBlob(node.id, file, file.type.startsWith('image/') ? 'image' : kind);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const attachment: NoteAttachment = {
        id: createId('att'),
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl,
        kind: file.type.startsWith('image/') ? 'image' : kind,
        addedAt: new Date().toISOString(),
      };
      props.onSaveNote(node.id, {
        id: note?.id ?? createId('note'),
        nodeId: node.id,
        content: noteDraft,
        links: note?.links ?? [],
        attachments: [...(note?.attachments ?? []), attachment],
        updatedAt: new Date().toISOString(),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAttachment = (attId: string) => {
    if (!note) return;
    if (props.onDeleteAttachment) {
      props.onDeleteAttachment(node.id, attId);
      return;
    }
    props.onSaveNote(node.id, {
      ...note,
      content: noteDraft,
      attachments: note.attachments.filter((a) => a.id !== attId),
      updatedAt: new Date().toISOString(),
    });
  };

  const insertSnippet = (snippet: string) => {
    setNoteDraft((prev) => (prev ? `${prev}\n${snippet}` : snippet));
  };

  const resetQuestionForm = () => {
    setEditingQuestionId(null);
    setQType('open');
    setQText('');
    setQAnswer('');
    setQOptions(['', '', '', '']);
    setQCorrectIdx(0);
    setQCorrectBool(true);
    setQBlank('');
    setQDifficulty(2);
    setQError('');
  };

  const startEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setQType(q.questionType);
    setQText(q.questionText);
    setQAnswer(q.answerText);
    setQOptions(q.options && q.options.length > 0 ? [...q.options] : ['', '', '', '']);
    setQCorrectIdx(q.correctOptionIndex ?? 0);
    setQCorrectBool(q.correctBoolean ?? true);
    setQBlank(q.blankAnswer ?? '');
    setQDifficulty(q.difficulty);
    setQError('');
    setShowQuestionForm(true);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedQ = qText.trim();
    const trimmedA = qAnswer.trim();
    if (!trimmedQ) {
      setQError('Escreva o enunciado da pergunta.');
      return;
    }
    if (qType === 'multiple_choice') {
      const cleanOpts = qOptions.map((o) => o.trim()).filter(Boolean);
      if (cleanOpts.length < 2) {
        setQError('Informe pelo menos duas alternativas.');
        return;
      }
      if (!qOptions[qCorrectIdx]?.trim()) {
        setQError('A alternativa marcada como correta está vazia.');
        return;
      }
    }
    if (qType === 'fill_blank' && !qBlank.trim()) {
      setQError('Informe a palavra ou expressão esperada na lacuna.');
      return;
    }
    if (!trimmedA && qType === 'open') {
      setQError('Informe a resposta esperada.');
      return;
    }

    const payload: Partial<Question> = {
      questionType: qType,
      questionText: trimmedQ,
      answerText:
        trimmedA ||
        (qType === 'true_false'
          ? qCorrectBool
            ? 'Verdadeiro.'
            : 'Falso.'
          : qType === 'fill_blank'
            ? `Resposta esperada: ${qBlank.trim()}`
            : qOptions[qCorrectIdx]?.trim() || ''),
      difficulty: qDifficulty,
      options: qType === 'multiple_choice' ? qOptions.map((o) => o.trim()).filter(Boolean) : undefined,
      correctOptionIndex: qType === 'multiple_choice' ? qCorrectIdx : undefined,
      correctBoolean: qType === 'true_false' ? qCorrectBool : undefined,
      blankAnswer: qType === 'fill_blank' ? qBlank.trim() : undefined,
    };

    if (editingQuestionId) {
      props.onUpdateQuestion(editingQuestionId, payload);
    } else {
      props.onCreateQuestion({
        id: createId('q'),
        nodeId: node.id,
        createdAt: new Date().toISOString(),
        ...(payload as Omit<Question, 'id' | 'nodeId' | 'createdAt'>),
      });
    }
    resetQuestionForm();
    setShowQuestionForm(false);
  };

  const handleAddConn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!connTargetId) return;
    props.onAddConnection(node.id, connTargetId, connType, connLabel.trim() || undefined);
    setConnTargetId('');
    setConnLabel('');
  };

  const sortedHistory = [...reviewHistory].sort(
    (a, b) => Date.parse(b.reviewedAt) - Date.parse(a.reviewedAt)
  );
  const lapseCount = sortedHistory.filter((r) => r.rating === 1).length;

  return (
    <aside
      aria-label={`Painel de conhecimento: ${node.name}`}
      className="animate-panel-in fixed inset-y-14 right-0 z-30 flex w-full flex-col border-l border-[#1F2A3D] bg-[#0E131D]/98 shadow-2xl backdrop-blur-sm sm:w-[440px]"
    >
      {/* Cabeçalho do painel */}
      <div className="shrink-0 border-b border-[#1F2A3D] px-5 pt-4 pb-3">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[#94A3B8]">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: galaxy?.color ?? '#38BDF8' }}
              aria-hidden="true"
            />
            <span className="truncate">{galaxy?.name ?? 'Universo'}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{NODE_TYPE_LABELS[node.nodeType]}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => props.onFocusNode(node.id)}
              aria-label="Centralizar círculo no mapa"
              title="Centralizar no mapa"
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#192232] hover:text-[#E6EDF7]"
            >
              <Crosshair className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel lateral"
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#192232] hover:text-[#E6EDF7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <h2 className="truncate text-lg font-semibold text-[#E6EDF7]">{node.name}</h2>
          <span
            className="shrink-0 font-mono text-sm font-semibold tabular-nums"
            style={{ color: mastery.color }}
          >
            {mastery.score !== null ? `${mastery.score}%` : '—'}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8]">
          <span style={{ color: meta.color }}>
            {meta.glyph} {meta.label}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {questions.length} {questions.length === 1 ? 'pergunta' : 'perguntas'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Última revisão: {formatShortDate(mastery.lastReviewedAt)}</span>
        </div>

        {mastery.attentionAlert && mastery.status !== 'critical' && (
          <p className="mt-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
            ▲ Atenção: {mastery.criticalChildCount}{' '}
            {mastery.criticalChildCount === 1 ? 'subtópico crítico' : 'subtópicos críticos'} abaixo deste assunto.
          </p>
        )}

        {/* Abas do painel */}
        <div role="tablist" aria-label="Seções do tópico" className="mt-3.5 flex gap-5 border-t border-[#1F2A3D] pt-2.5">
          {(
            [
              { id: 'overview', label: 'Visão geral' },
              { id: 'notes', label: 'Anotações' },
              { id: 'questions', label: 'Perguntas' },
              { id: 'stats', label: 'Estatísticas' },
            ] as Array<{ id: PanelTab; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`relative pb-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-[#E6EDF7]' : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute right-0 -bottom-[11px] left-0 h-[2px] bg-sky-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conteúdo rolável da aba */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* Ações diretas */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => props.onStartReviewNode(node.id)}
                disabled={questions.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3 py-2 text-xs font-semibold text-[#06131F] transition-colors hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                Revisar tópico
              </button>
              <button
                type="button"
                onClick={() => props.onAddSubtopic(node.galaxyId, node.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253249] bg-[#141B28] px-3 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[#192232]"
              >
                <Plus className="h-3.5 w-3.5" />
                Criar subtópico
              </button>
            </div>

            {/* Propriedades editáveis */}
            <div className="space-y-3 border-t border-[#1F2A3D] pt-4">
              <div>
                <label htmlFor="edit-node-name" className="mb-1 block text-xs text-[#94A3B8]">
                  Nome
                </label>
                <input
                  id="edit-node-name"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onBlur={commitOverviewPatch}
                  className="w-full rounded-lg border border-[#253249] bg-[#07090E] px-3 py-2 text-sm text-[#E6EDF7]"
                />
              </div>

              <div>
                <label htmlFor="edit-node-desc" className="mb-1 block text-xs text-[#94A3B8]">
                  Descrição
                </label>
                <textarea
                  id="edit-node-desc"
                  rows={2}
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  onBlur={commitOverviewPatch}
                  className="w-full rounded-lg border border-[#253249] bg-[#07090E] px-3 py-2 text-sm text-[#E6EDF7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-node-cat" className="mb-1 block text-xs text-[#94A3B8]">
                    Categoria
                  </label>
                  <input
                    id="edit-node-cat"
                    type="text"
                    value={catDraft}
                    onChange={(e) => setCatDraft(e.target.value)}
                    onBlur={commitOverviewPatch}
                    className="w-full rounded-lg border border-[#253249] bg-[#07090E] px-3 py-2 text-xs text-[#E6EDF7]"
                  />
                </div>
                <div>
                  <label htmlFor="edit-node-type" className="mb-1 block text-xs text-[#94A3B8]">
                    Tipo espacial
                  </label>
                  <select
                    id="edit-node-type"
                    value={node.nodeType}
                    onChange={(e) =>
                      props.onUpdateNode(node.id, {
                        nodeType: e.target.value as NodeType,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full rounded-lg border border-[#253249] bg-[#07090E] px-2.5 py-2 text-xs text-[#E6EDF7]"
                  >
                    {Object.entries(NODE_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="edit-node-tags" className="mb-1 block text-xs text-[#94A3B8]">
                  Tags (separadas por vírgula)
                </label>
                <input
                  id="edit-node-tags"
                  type="text"
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  onBlur={commitOverviewPatch}
                  placeholder="ex: genes, dupla-hélice"
                  className="w-full rounded-lg border border-[#253249] bg-[#07090E] px-3 py-2 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                />
              </div>
            </div>

            {/* Hierarquia */}
            {(parentNode || childNodes.length > 0) && (
              <div className="space-y-2 border-t border-[#1F2A3D] pt-4">
                <h3 className="text-xs font-semibold text-[#CBD5E1]">Estrutura hierárquica</h3>
                {parentNode && (
                  <button
                    type="button"
                    onClick={() => props.onFocusNode(parentNode.id)}
                    className="flex w-full items-center justify-between rounded-lg bg-[#141B28] px-3 py-2 text-left text-xs text-[#CBD5E1] hover:bg-[#192232]"
                  >
                    <span>Acima: {parentNode.name}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                  </button>
                )}
                {childNodes.length > 0 && (
                  <div className="space-y-1.5">
                    {childNodes.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => props.onFocusNode(child.id)}
                        className="flex w-full items-center justify-between rounded-lg bg-[#141B28] px-3 py-2 text-left text-xs text-[#E6EDF7] hover:bg-[#192232]"
                      >
                        <span className="truncate">{child.name}</span>
                        <span className="shrink-0 text-[#94A3B8]">{NODE_TYPE_LABELS[child.nodeType]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Conexões transversais */}
            <div className="space-y-3 border-t border-[#1F2A3D] pt-4">
              <h3 className="text-xs font-semibold text-[#CBD5E1]">
                Conexões ({nodeConnections.length})
              </h3>

              {nodeConnections.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Nenhuma conexão transversal ainda. Conecte este assunto a outras galáxias ou tópicos.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {nodeConnections.map((conn) => {
                    const otherId = conn.sourceNodeId === node.id ? conn.targetNodeId : conn.sourceNodeId;
                    const other = allNodes.find((n) => n.id === otherId);
                    if (!other) return null;
                    return (
                      <li
                        key={conn.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#141B28] px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => props.onFocusNode(other.id)}
                          className="min-w-0 flex-1 text-left text-[#E6EDF7] hover:text-sky-300"
                        >
                          <div className="truncate font-medium">{other.name}</div>
                          <div className="text-[#94A3B8]">
                            {CONNECTION_TYPE_LABELS[conn.connectionType]}
                            {conn.label ? ` · ${conn.label}` : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onDeleteConnection(conn.id)}
                          aria-label={`Remover conexão com ${other.name}`}
                          className="rounded p-1 text-[#64748B] hover:bg-[#192232] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <form onSubmit={handleAddConn} className="space-y-2 rounded-lg border border-[#1F2A3D] bg-[#07090E]/60 p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label="Tópico para conectar"
                    value={connTargetId}
                    onChange={(e) => setConnTargetId(e.target.value)}
                    className="w-full rounded-md border border-[#253249] bg-[#0E131D] px-2 py-1.5 text-xs text-[#E6EDF7]"
                  >
                    <option value="">Selecionar tópico...</option>
                    {availableConnTargets.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Tipo de relação"
                    value={connType}
                    onChange={(e) => setConnType(e.target.value as ConnectionType)}
                    className="w-full rounded-md border border-[#253249] bg-[#0E131D] px-2 py-1.5 text-xs text-[#E6EDF7]"
                  >
                    {Object.entries(CONNECTION_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={connLabel}
                    onChange={(e) => setConnLabel(e.target.value)}
                    placeholder="Motivo da ligação (opcional)"
                    className="min-w-0 flex-1 rounded-md border border-[#253249] bg-[#0E131D] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                  <button
                    type="submit"
                    disabled={!connTargetId}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#192232] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[#253249] disabled:opacity-40"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Conectar
                  </button>
                </div>
              </form>
            </div>

            {/* Zona de exclusão */}
            <div className="border-t border-[#1F2A3D] pt-4">
              <button
                type="button"
                onClick={() => props.onDeleteNode(node.id)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir este círculo de conhecimento
              </button>
            </div>
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="note-editor" className="text-xs font-semibold text-[#CBD5E1]">
                  Anotações livres
                </label>
                <span className="text-[11px] text-[#64748B]">
                  {noteSavedStamp ?? 'Salvamento automático'}
                </span>
              </div>

              <div className="mb-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => insertSnippet('## Subtítulo')}
                  className="rounded border border-[#1F2A3D] bg-[#141B28] px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-[#192232]"
                >
                  Título
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('- Item da lista')}
                  className="rounded border border-[#1F2A3D] bg-[#141B28] px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-[#192232]"
                >
                  Lista
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('Referência: ')}
                  className="rounded border border-[#1F2A3D] bg-[#141B28] px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-[#192232]"
                >
                  Referência
                </button>
              </div>

              <textarea
                id="note-editor"
                rows={10}
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value);
                  setNoteSavedStamp('Salvando...');
                }}
                placeholder="Registre explicações, fórmulas, exemplos e referências para este conceito..."
                className="w-full rounded-lg border border-[#253249] bg-[#07090E] p-3 text-sm leading-relaxed text-[#E6EDF7] placeholder:text-[#64748B]"
              />
            </div>

            {/* Links externos */}
            <div className="space-y-2.5 border-t border-[#1F2A3D] pt-4">
              <h3 className="text-xs font-semibold text-[#CBD5E1]">Links e referências</h3>
              {(note?.links ?? []).length > 0 && (
                <ul className="space-y-1.5">
                  {(note?.links ?? []).map((lnk) => (
                    <li
                      key={lnk.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#141B28] px-3 py-2 text-xs"
                    >
                      <a
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-sky-300 hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{lnk.title}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveLink(lnk.id)}
                        aria-label={`Remover link ${lnk.title}`}
                        className="text-[#64748B] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={handleAddLink} className="space-y-2">
                <input
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder="Título do link"
                  className="w-full rounded-md border border-[#253249] bg-[#07090E] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="min-w-0 flex-1 rounded-md border border-[#253249] bg-[#07090E] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-md bg-[#192232] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[#253249]"
                  >
                    Adicionar
                  </button>
                </div>
              </form>
            </div>

            {/* Imagens e arquivos locais */}
            <div className="space-y-3 border-t border-[#1F2A3D] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#CBD5E1]">Imagens e arquivos</h3>
                <div className="flex gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#253249] bg-[#141B28] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:bg-[#192232]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Imagem
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileAttach(e, 'image')}
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#253249] bg-[#141B28] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:bg-[#192232]">
                    <Paperclip className="h-3.5 w-3.5" />
                    Arquivo
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => handleFileAttach(e, 'file')}
                    />
                  </label>
                </div>
              </div>

              {(note?.attachments ?? []).length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Nenhum anexo ainda. Arquivos são salvos diretamente no banco local do computador (IndexedDB, até 50 MB por anexo).
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(note?.attachments ?? []).map((att) => (
                    <div key={att.id} className="overflow-hidden rounded-lg border border-[#1F2A3D] bg-[#07090E]">
                      {att.kind === 'image' && (
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          className="max-h-48 w-full object-contain bg-[#05070B]"
                        />
                      )}
                      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2 text-[#CBD5E1]">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                          <a
                            href={att.dataUrl}
                            download={att.name}
                            className="truncate hover:text-sky-300"
                          >
                            {att.name}
                          </a>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att.id)}
                          aria-label={`Remover anexo ${att.name}`}
                          className="text-[#64748B] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'questions' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#94A3B8] tabular-nums">
                {questions.length} {questions.length === 1 ? 'pergunta vinculada' : 'perguntas vinculadas'}
              </p>
              <button
                type="button"
                onClick={() => {
                  resetQuestionForm();
                  setShowQuestionForm((v) => !v);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-semibold text-[#06131F] hover:bg-sky-300"
              >
                <Plus className="h-3.5 w-3.5" />
                {showQuestionForm ? 'Fechar formulário' : 'Nova pergunta'}
              </button>
            </div>

            {showQuestionForm && (
              <form
                onSubmit={handleSaveQuestion}
                className="space-y-3 rounded-lg border border-[#253249] bg-[#07090E] p-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="q-type" className="mb-1 block text-xs text-[#94A3B8]">
                      Tipo
                    </label>
                    <select
                      id="q-type"
                      value={qType}
                      onChange={(e) => setQType(e.target.value as QuestionType)}
                      className="w-full rounded-md border border-[#253249] bg-[#0E131D] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
                    >
                      {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="q-diff" className="mb-1 block text-xs text-[#94A3B8]">
                      Dificuldade (1–5)
                    </label>
                    <select
                      id="q-diff"
                      value={qDifficulty}
                      onChange={(e) => setQDifficulty(Number(e.target.value))}
                      className="w-full rounded-md border border-[#253249] bg-[#0E131D] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          Nível {n}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="q-text" className="mb-1 block text-xs text-[#94A3B8]">
                    {qType === 'fill_blank' ? 'Frase com lacuna (use _____)' : 'Pergunta'}
                  </label>
                  <textarea
                    id="q-text"
                    rows={2}
                    value={qText}
                    onChange={(e) => {
                      setQText(e.target.value);
                      if (qError) setQError('');
                    }}
                    placeholder={
                      qType === 'fill_blank'
                        ? 'Ex: No RNA, a timina é substituída pela _____.'
                        : 'Digite a pergunta...'
                    }
                    className="w-full rounded-md border border-[#253249] bg-[#0E131D] px-2.5 py-2 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                </div>

                {qType === 'multiple_choice' && (
                  <div className="space-y-1.5">
                    <span className="block text-xs text-[#94A3B8]">
                      Alternativas (marque a correta)
                    </span>
                    {qOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctOption"
                          checked={qCorrectIdx === idx}
                          onChange={() => setQCorrectIdx(idx)}
                          aria-label={`Marcar alternativa ${idx + 1} como correta`}
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            setQOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                          }
                          placeholder={`Alternativa ${idx + 1}`}
                          className="flex-1 rounded-md border border-[#253249] bg-[#0E131D] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {qType === 'true_false' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setQCorrectBool(true)}
                      className={`flex-1 rounded-md border py-1.5 text-xs font-medium ${
                        qCorrectBool
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-[#253249] text-[#94A3B8]'
                      }`}
                    >
                      Verdadeiro
                    </button>
                    <button
                      type="button"
                      onClick={() => setQCorrectBool(false)}
                      className={`flex-1 rounded-md border py-1.5 text-xs font-medium ${
                        !qCorrectBool
                          ? 'border-rose-500/60 bg-rose-500/15 text-rose-300'
                          : 'border-[#253249] text-[#94A3B8]'
                      }`}
                    >
                      Falso
                    </button>
                  </div>
                )}

                {qType === 'fill_blank' && (
                  <div>
                    <label htmlFor="q-blank" className="mb-1 block text-xs text-[#94A3B8]">
                      Palavra esperada na lacuna
                    </label>
                    <input
                      id="q-blank"
                      type="text"
                      value={qBlank}
                      onChange={(e) => setQBlank(e.target.value)}
                      placeholder="Ex: uracila"
                      className="w-full rounded-md border border-[#253249] bg-[#0E131D] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="q-answer" className="mb-1 block text-xs text-[#94A3B8]">
                    {qType === 'open' ? 'Resposta esperada' : 'Explicação complementar (opcional)'}
                  </label>
                  <textarea
                    id="q-answer"
                    rows={2}
                    value={qAnswer}
                    onChange={(e) => setQAnswer(e.target.value)}
                    placeholder="Explique o raciocínio..."
                    className="w-full rounded-md border border-[#253249] bg-[#0E131D] px-2.5 py-2 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                </div>

                {qError && <p className="text-xs text-rose-400">{qError}</p>}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetQuestionForm();
                      setShowQuestionForm(false);
                    }}
                    className="rounded-md border border-[#253249] px-3 py-1.5 text-xs text-[#CBD5E1]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-md bg-sky-400 px-3 py-1.5 text-xs font-semibold text-[#06131F] hover:bg-sky-300"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {editingQuestionId ? 'Salvar alterações' : 'Adicionar pergunta'}
                  </button>
                </div>
              </form>
            )}

            {questions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#253249] p-5 text-center">
                <p className="text-xs text-[#94A3B8]">
                  Nenhuma pergunta cadastrada neste círculo ainda.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {questions.map((q) => {
                  const st = learningStates[q.id];
                  return (
                    <li
                      key={q.id}
                      className="rounded-lg border border-[#1F2A3D] bg-[#141B28] p-3.5"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
                        <span>
                          {QUESTION_TYPE_LABELS[q.questionType]} · Nível {q.difficulty}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditQuestion(q)}
                            aria-label="Editar pergunta"
                            className="rounded p-1 hover:bg-[#192232] hover:text-[#E6EDF7]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => props.onDeleteQuestion(q.id)}
                            aria-label="Excluir pergunta"
                            className="rounded p-1 hover:bg-[#192232] hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm font-medium text-[#E6EDF7]">{q.questionText}</p>
                      <p className="mt-1.5 text-xs text-[#94A3B8]">
                        Resposta: {q.answerText}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#1F2A3D] pt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
                        <span>Próxima: {formatDueDate(st?.dueDate ?? null)}</span>
                        {st && st.lastReviewedAt && (
                          <>
                            <span>Estab.: {st.stability.toFixed(1)}d</span>
                            <span>Lapsos: {st.lapses}</span>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#1F2A3D] bg-[#141B28] p-3.5">
                <div className="text-xs text-[#94A3B8]">Domínio estimado</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums" style={{ color: mastery.color }}>
                  {mastery.score !== null ? `${mastery.score}%` : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">{meta.label}</div>
              </div>
              <div className="rounded-lg border border-[#1F2A3D] bg-[#141B28] p-3.5">
                <div className="text-xs text-[#94A3B8]">Taxa de acerto</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#E6EDF7] tabular-nums">
                  {mastery.accuracy !== null ? `${mastery.accuracy}%` : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  {mastery.directReviewCount} {mastery.directReviewCount === 1 ? 'avaliação' : 'avaliações'}
                </div>
              </div>
              <div className="rounded-lg border border-[#1F2A3D] bg-[#141B28] p-3.5">
                <div className="text-xs text-[#94A3B8]">Confiança da memória</div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#E6EDF7] tabular-nums">
                  {mastery.confidence}%
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#07090E]">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all"
                    style={{ width: `${mastery.confidence}%` }}
                  />
                </div>
              </div>
              <div className="rounded-lg border border-[#1F2A3D] bg-[#141B28] p-3.5">
                <div className="text-xs text-[#94A3B8]">Próxima revisão</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#E6EDF7] tabular-nums">
                  {formatDueDate(mastery.nextDueAt)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  Erros recorrentes: {lapseCount}
                </div>
              </div>
            </div>

            {/* Evolução recente (barras de avaliação) */}
            <div className="border-t border-[#1F2A3D] pt-4">
              <h3 className="mb-3 text-xs font-semibold text-[#CBD5E1]">
                Evolução das últimas avaliações
              </h3>
              {sortedHistory.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Responda perguntas deste círculo no modo Revisão para acompanhar sua evolução.
                </p>
              ) : (
                <div className="flex h-24 items-end gap-1.5 rounded-lg border border-[#1F2A3D] bg-[#07090E] p-3">
                  {sortedHistory
                    .slice(0, 14)
                    .reverse()
                    .map((item) => {
                      const heightPct =
                        item.rating === 1 ? 22 : item.rating === 2 ? 52 : item.rating === 3 ? 78 : 100;
                      const barColor =
                        item.rating === 1
                          ? '#EF4444'
                          : item.rating === 2
                            ? '#EAB308'
                            : item.rating === 3
                              ? '#38BDF8'
                              : '#22C55E';
                      return (
                        <div
                          key={item.id}
                          title={`${RATING_LABELS[item.rating]} · ${formatShortDate(item.reviewedAt)}`}
                          className="flex-1 rounded-t-sm transition-all"
                          style={{ height: `${heightPct}%`, backgroundColor: barColor }}
                        />
                      );
                    })}
                </div>
              )}
            </div>

            {/* Histórico detalhado */}
            {sortedHistory.length > 0 && (
              <div className="border-t border-[#1F2A3D] pt-4">
                <h3 className="mb-2.5 text-xs font-semibold text-[#CBD5E1]">Histórico recente</h3>
                <ul className="divide-y divide-[#1F2A3D]">
                  {sortedHistory.slice(0, 10).map((item) => {
                    const q = questions.find((x) => x.id === item.questionId);
                    return (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="truncate text-[#E6EDF7]">{q?.questionText ?? 'Pergunta removida'}</div>
                          <div className="text-[#64748B]">{formatShortDate(item.reviewedAt)}</div>
                        </div>
                        <span
                          className={`shrink-0 font-mono font-medium ${
                            item.rating === 1
                              ? 'text-rose-400'
                              : item.rating === 2
                                ? 'text-amber-300'
                                : item.rating === 3
                                  ? 'text-sky-300'
                                  : 'text-emerald-400'
                          }`}
                        >
                          {RATING_LABELS[item.rating]}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
