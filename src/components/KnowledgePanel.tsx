import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Network,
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
import {
  DEFAULT_APPEARANCE,
  deriveThemePalette,
  type AppearanceSettings,
} from '../engine/appearance';
import {
  isValidSkinForType,
  NODE_SKIN_CATALOG,
  resolveNodeSkinId,
} from '../engine/nodeSkins';
import { SkinPreviewCanvas } from './SkinPreviewCanvas';
import {
  AttachmentViewerModal,
  isImageAttachment,
  isPdfAttachment,
  isPreviewableAttachment,
} from './AttachmentViewerModal';
import { getRelatedReviewNodeIds, type NodeReviewScope } from '../engine/reviewQueue';
import { formatBytes } from '../engine/dbUtils';

interface KnowledgePanelProps {
  node: KnowledgeNode;
  galaxies: Galaxy[];
  allNodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  mastery: NodeMastery;
  note: NoteEntry | undefined;
  questions: Question[];
  allQuestions: Question[];
  reviewHistory: ReviewHistoryItem[];
  learningStates: Record<string, LearningState>;
  activeTab: PanelTab;
  appearance?: AppearanceSettings;
  onTabChange: (tab: PanelTab) => void;
  onClose: () => void;
  onFocusNode: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<KnowledgeNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddSubtopic: (galaxyId: string, parentId: string) => void;
  onAddConnection: (sourceId: string, targetId: string, type: ConnectionType, label?: string) => void;
  onUpdateConnection: (
    connectionId: string,
    patch: { label?: string; connectionType?: ConnectionType }
  ) => void;
  onDeleteConnection: (connectionId: string) => void;
  onSaveNote: (nodeId: string, note: NoteEntry) => void;
  onAddAttachmentBlob?: (nodeId: string, file: File, kind: 'image' | 'file') => void;
  onDeleteAttachment?: (nodeId: string, attachmentId: string) => void;
  onCreateQuestion: (question: Question, imageFiles?: File[]) => void;
  onUpdateQuestion: (
    questionId: string,
    patch: Partial<Question>,
    newImageFiles?: File[],
    removedImageIds?: string[]
  ) => void;
  onDeleteQuestion: (questionId: string) => void;
  onStartReviewNode: (nodeId: string, scope?: NodeReviewScope) => void;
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

function formatDecimalPtBr(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',');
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
    onFocusNode,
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
  const [editingConnId, setEditingConnId] = useState<string | null>(null);
  const [editingConnLabel, setEditingConnLabel] = useState('');
  const [editingConnType, setEditingConnType] = useState<ConnectionType>('related');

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
  const [qExistingImages, setQExistingImages] = useState<NoteAttachment[]>([]);
  const [qRemovedImageIds, setQRemovedImageIds] = useState<string[]>([]);
  const [qPendingImages, setQPendingImages] = useState<Array<{ id: string; file: File; previewUrl: string }>>([]);
  const [qDragOver, setQDragOver] = useState(false);
  const [viewerState, setViewerState] = useState<{
    items: NoteAttachment[];
    initialIndex: number;
  } | null>(null);

  const clearPendingQuestionImages = () => {
    setQPendingImages((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return [];
    });
  };

  useEffect(() => {
    setNameDraft(node.name);
    setDescDraft(node.description);
    setCatDraft(node.category);
    setTagsDraft(node.tags.join(', '));
    setNoteDraft(note?.content ?? '');
    setNoteSavedStamp(null);
    setShowQuestionForm(false);
    setEditingQuestionId(null);
    setEditingConnId(null);
    setQError('');
    setQExistingImages([]);
    setQRemovedImageIds([]);
    clearPendingQuestionImages();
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

  const directNodeIds = useMemo(
    () => getRelatedReviewNodeIds(node.id, 'direct', allNodes, connections),
    [node.id, allNodes, connections]
  );
  const indirectNodeIds = useMemo(
    () => getRelatedReviewNodeIds(node.id, 'indirect', allNodes, connections),
    [node.id, allNodes, connections]
  );
  const directQuestionCount = useMemo(() => {
    const idSet = new Set(directNodeIds);
    return props.allQuestions.filter((q) => idSet.has(q.nodeId)).length;
  }, [directNodeIds, props.allQuestions]);
  const indirectQuestionCount = useMemo(() => {
    const idSet = new Set(indirectNodeIds);
    return props.allQuestions.filter((q) => idSet.has(q.nodeId)).length;
  }, [indirectNodeIds, props.allQuestions]);

  const readableAttachments = useMemo(
    () => (note?.attachments ?? []).filter(isPreviewableAttachment),
    [note?.attachments]
  );

  const openNoteAttachmentInViewer = (attachmentId: string) => {
    const idx = readableAttachments.findIndex((a) => a.id === attachmentId);
    if (idx === -1) return;
    setViewerState({ items: readableAttachments, initialIndex: idx });
  };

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

  const addPendingQuestionFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (incoming.length === 0) return;
    const accepted: Array<{ id: string; file: File; previewUrl: string }> = [];
    for (const file of incoming) {
      if (file.size > 50 * 1024 * 1024) {
        props.onNotify(`A imagem "${file.name}" ultrapassa o limite de 50 MB.`);
        continue;
      }
      accepted.push({
        id: createId('pimg'),
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    if (accepted.length > 0) {
      setQPendingImages((prev) => [...prev, ...accepted]);
    }
  };

  const removePendingQuestionImage = (pendingId: string) => {
    setQPendingImages((prev) => {
      const target = prev.find((p) => p.id === pendingId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== pendingId);
    });
  };

  const removeExistingQuestionImage = (imageId: string) => {
    setQExistingImages((prev) => prev.filter((img) => img.id !== imageId));
    setQRemovedImageIds((prev) => (prev.includes(imageId) ? prev : [...prev, imageId]));
  };

  const handleQuestionPaste = (e: React.ClipboardEvent<HTMLFormElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedFiles: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) {
          const named = new File([f], f.name || `imagem-colada-${Date.now()}.png`, {
            type: f.type,
          });
          pastedFiles.push(named);
        }
      }
    }
    if (pastedFiles.length > 0) {
      addPendingQuestionFiles(pastedFiles);
    }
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
    setQExistingImages([]);
    setQRemovedImageIds([]);
    clearPendingQuestionImages();
  };

  const startEditQuestion = (q: Question) => {
    clearPendingQuestionImages();
    setEditingQuestionId(q.id);
    setQType(q.questionType);
    setQText(q.questionText);
    setQAnswer(q.answerText);
    setQOptions(q.options && q.options.length > 0 ? [...q.options] : ['', '', '', '']);
    setQCorrectIdx(q.correctOptionIndex ?? 0);
    setQCorrectBool(q.correctBoolean ?? true);
    setQBlank(q.blankAnswer ?? '');
    setQDifficulty(q.difficulty);
    setQExistingImages(q.images ?? []);
    setQRemovedImageIds([]);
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

    const newFiles = qPendingImages.map((p) => p.file);

    if (editingQuestionId) {
      props.onUpdateQuestion(
        editingQuestionId,
        { ...payload, images: qExistingImages },
        newFiles,
        qRemovedImageIds
      );
    } else {
      props.onCreateQuestion(
        {
          id: createId('q'),
          nodeId: node.id,
          createdAt: new Date().toISOString(),
          ...(payload as Omit<Question, 'id' | 'nodeId' | 'createdAt'>),
        },
        newFiles
      );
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
      className="animate-panel-in fixed inset-y-14 right-0 z-30 flex w-full flex-col border-l border-[var(--nexus-border)] bg-[var(--nexus-panel)]/98 shadow-2xl backdrop-blur-sm sm:w-[440px]"
    >
      {/* Cabeçalho do painel */}
      <div className="shrink-0 border-b border-[var(--nexus-border)] px-5 pt-4 pb-3">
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
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
            >
              <Crosshair className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel lateral"
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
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
        <div role="tablist" aria-label="Seções do tópico" className="mt-3.5 flex gap-5 border-t border-[var(--nexus-border)] pt-2.5">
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
                  <span className="animate-tab-in absolute right-0 -bottom-[11px] left-0 h-[2px] bg-sky-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conteúdo rolável da aba */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {activeTab === 'overview' && (
          <div key="overview" className="animate-tab-in space-y-5">
            {/* Ações diretas */}
            <div className="space-y-2 rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-bg)]/45 p-2">
              <div className="grid grid-cols-[1.08fr_0.96fr_1.04fr] gap-1.5">
                <button
                  type="button"
                  onClick={() => props.onStartReviewNode(node.id, 'self')}
                  disabled={questions.length === 0}
                  title={`Revisar apenas "${node.name}" (${questions.length} ${questions.length === 1 ? 'pergunta' : 'perguntas'})`}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-sky-400 px-2 py-2 text-[11.5px] font-semibold whitespace-nowrap text-[var(--nexus-accent-ink)] transition-colors hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5 shrink-0" />
                  <span>Revisar tópico</span>
                </button>

                <button
                  type="button"
                  onClick={() => props.onStartReviewNode(node.id, 'direct')}
                  disabled={directNodeIds.length <= 1 || directQuestionCount === 0}
                  aria-label={`Revisar tópico e conexões diretas na mesma galáxia (${directNodeIds.length} astros, ${directQuestionCount} perguntas)`}
                  title={`Revisar "${node.name}" + ${Math.max(0, directNodeIds.length - 1)} ${directNodeIds.length - 1 === 1 ? 'astro ligado na mesma galáxia' : 'astros ligados na mesma galáxia'} (${directQuestionCount} ${directQuestionCount === 1 ? 'pergunta' : 'perguntas'})`}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-sky-400/45 bg-sky-400/12 px-1.5 py-2 text-[11.5px] font-medium whitespace-nowrap text-sky-200 transition-colors hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>+ Diretos</span>
                  <span className="font-mono text-[10.5px] opacity-80 tabular-nums">
                    ({directQuestionCount})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => props.onStartReviewNode(node.id, 'indirect')}
                  disabled={indirectNodeIds.length <= 1 || indirectQuestionCount === 0}
                  aria-label={`Revisar tópico e conexões diretas e entre galáxias (${indirectNodeIds.length} astros, ${indirectQuestionCount} perguntas)`}
                  title={`Revisar "${node.name}" + conexões entre galáxias e indiretas (${indirectNodeIds.length} astros, ${indirectQuestionCount} ${indirectQuestionCount === 1 ? 'pergunta' : 'perguntas'})`}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-1.5 py-2 text-[11.5px] font-medium whitespace-nowrap text-[#CBD5E1] transition-colors hover:border-sky-400/45 hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Network className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>+ Indiretos</span>
                  <span className="font-mono text-[10.5px] opacity-80 tabular-nums">
                    ({indirectQuestionCount})
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => props.onAddSubtopic(node.galaxyId, node.id)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#E6EDF7] transition-colors hover:bg-[var(--nexus-elevated)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Criar subtópico
              </button>
            </div>

            {/* Materiais rápidos (PDFs e Imagens) acessíveis logo ao abrir o astro */}
            {readableAttachments.length > 0 && (
              <div className="space-y-2 border-t border-[var(--nexus-border)] pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#CBD5E1] tabular-nums">
                    Materiais anexados ({readableAttachments.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => props.onTabChange('notes')}
                    className="text-[11px] font-medium text-[var(--nexus-accent)] hover:underline"
                  >
                    Gerenciar
                  </button>
                </div>
                <div className="space-y-1.5">
                  {readableAttachments.map((att) => {
                    const pdf = isPdfAttachment(att);
                    return (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => openNoteAttachmentInViewer(att.id)}
                        className="group flex w-full items-center justify-between gap-2.5 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)]/75 px-3 py-2 text-left transition-colors hover:border-[var(--nexus-accent)]/60 hover:bg-[var(--nexus-elevated)]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {pdf ? (
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sky-500/12 text-sky-300">
                              <FileText className="h-4 w-4" aria-hidden="true" />
                            </span>
                          ) : (
                            <img
                              src={att.dataUrl}
                              alt={att.name}
                              className="h-8 w-8 shrink-0 rounded-md bg-[#05070B] object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-[#E6EDF7] group-hover:text-[var(--nexus-accent)]">
                              {att.name}
                            </div>
                            <div className="text-[10.5px] text-[#64748B] tabular-nums">
                              {pdf ? 'PDF' : 'Imagem'}
                              {att.sizeBytes > 0 ? ` · ${formatBytes(att.sizeBytes)}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--nexus-accent)]">
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Ler
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Propriedades editáveis */}
            <div className="space-y-3 border-t border-[var(--nexus-border)] pt-4">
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
                  className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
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
                  className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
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
                    className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-xs text-[#E6EDF7]"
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
                        skinId: undefined,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-2 text-xs text-[#E6EDF7]"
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
                  className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                />
              </div>

              {/* Skin individual deste astro */}
              {(() => {
                const effAppearance = props.appearance ?? DEFAULT_APPEARANCE;
                const themePalette = deriveThemePalette(effAppearance);
                const catalog = NODE_SKIN_CATALOG[node.nodeType];
                const hasCustomOverride = isValidSkinForType(node.nodeType, node.skinId);
                const activeSkinId = resolveNodeSkinId(
                  node.nodeType,
                  node.skinId,
                  effAppearance.nodeSkins
                );
                const previewRadius =
                  node.nodeType === 'system'
                    ? 18
                    : node.nodeType === 'planet'
                      ? 15
                      : 13;

                return (
                  <div className="pt-1">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#94A3B8]">Skin deste astro</span>
                      {hasCustomOverride ? (
                        <button
                          type="button"
                          onClick={() =>
                            props.onUpdateNode(node.id, {
                              skinId: undefined,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="text-[11px] font-medium text-[var(--nexus-accent)] hover:underline"
                        >
                          Usar padrão
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#64748B]">Padrão global</span>
                      )}
                    </div>

                    <div
                      className={`grid gap-1.5 ${
                        catalog.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
                      }`}
                    >
                      {catalog.map((option) => {
                        const selected = activeSkinId === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            title={`${option.name} — ${option.description}`}
                            aria-label={`Usar skin ${option.name} em ${node.name}`}
                            aria-pressed={selected}
                            onClick={() =>
                              props.onUpdateNode(node.id, {
                                skinId: option.id,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className={`flex flex-col items-center rounded-lg border px-1 py-1.5 transition-colors ${
                              selected
                                ? 'border-[var(--nexus-accent)] bg-[var(--nexus-elevated)] ring-1 ring-[var(--nexus-accent)]'
                                : 'border-[var(--nexus-border)] bg-[var(--nexus-surface)] hover:border-[var(--nexus-border-strong)]'
                            }`}
                          >
                            <SkinPreviewCanvas
                              nodeType={node.nodeType}
                              skinId={option.id}
                              size={46}
                              radius={previewRadius}
                              score={node.nodeType === 'star' ? null : mastery.score}
                              scoreFontId={effAppearance.scoreFont}
                              masteryColor={mastery.color}
                              panelColor={themePalette.panel}
                              bgColor={themePalette.bg}
                            />
                            <span className="mt-0.5 max-w-full truncate text-[9.5px] font-medium text-[#CBD5E1]">
                              {option.name.replace('Gigante ', '').replace('Mundo ', '').replace('Sol ', '')}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Hierarquia */}
            {(parentNode || childNodes.length > 0) && (
              <div className="space-y-2 border-t border-[var(--nexus-border)] pt-4">
                <h3 className="text-xs font-semibold text-[#CBD5E1]">Estrutura hierárquica</h3>
                {parentNode && (
                  <button
                    type="button"
                    onClick={() => props.onFocusNode(parentNode.id)}
                    className="flex w-full items-center justify-between rounded-lg bg-[var(--nexus-surface)] px-3 py-2 text-left text-xs text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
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
                        className="flex w-full items-center justify-between rounded-lg bg-[var(--nexus-surface)] px-3 py-2 text-left text-xs text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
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
            <div className="space-y-3 border-t border-[var(--nexus-border)] pt-4">
              <h3 className="text-xs font-semibold text-[#CBD5E1]">
                Conexões ({nodeConnections.length})
              </h3>

              {nodeConnections.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Nenhuma conexão ainda. Conecte este assunto na mesma galáxia (linha contínua) ou entre galáxias (linha pontilhada).
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {nodeConnections.map((conn) => {
                    const otherId = conn.sourceNodeId === node.id ? conn.targetNodeId : conn.sourceNodeId;
                    const other = allNodes.find((n) => n.id === otherId);
                    if (!other) return null;
                    const crossGalaxy = other.galaxyId !== node.galaxyId;
                    const isEditingConn = editingConnId === conn.id;

                    return (
                      <li
                        key={conn.id}
                        className="rounded-lg bg-[var(--nexus-surface)] px-3 py-2 text-xs"
                      >
                        {isEditingConn ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              props.onUpdateConnection(conn.id, {
                                label: editingConnLabel.trim() || undefined,
                                connectionType: editingConnType,
                              });
                              setEditingConnId(null);
                            }}
                            className="space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
                              <span className="truncate font-medium text-[#E6EDF7]">{other.name}</span>
                              <span>{crossGalaxy ? 'Pontilhada' : 'Contínua'}</span>
                            </div>
                            <input
                              type="text"
                              value={editingConnLabel}
                              onChange={(e) => setEditingConnLabel(e.target.value)}
                              placeholder="Nome da linha (opcional)..."
                              aria-label={`Nome da conexão com ${other.name}`}
                              className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                            />
                            <div className="flex items-center gap-1.5">
                              <select
                                aria-label={`Tipo de relação com ${other.name}`}
                                value={editingConnType}
                                onChange={(e) => setEditingConnType(e.target.value as ConnectionType)}
                                className="min-w-0 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2 py-1.5 text-xs text-[#E6EDF7]"
                              >
                                {Object.entries(CONNECTION_TYPE_LABELS).map(([k, v]) => (
                                  <option key={k} value={k}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="submit"
                                aria-label={`Salvar nome da conexão com ${other.name}`}
                                className="inline-flex items-center gap-1 rounded-md bg-sky-400 px-2.5 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Salvar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingConnId(null)}
                                aria-label="Cancelar edição da conexão"
                                className="rounded-md border border-[var(--nexus-border-strong)] p-1.5 text-[#94A3B8] hover:text-[#E6EDF7]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => props.onFocusNode(other.id)}
                              className="min-w-0 flex-1 text-left text-[#E6EDF7] hover:text-sky-300"
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  aria-hidden="true"
                                  className={`inline-block w-3.5 shrink-0 ${
                                    crossGalaxy
                                      ? 'border-t-2 border-dashed border-slate-400/80'
                                      : 'border-t-2 border-solid border-sky-400/90'
                                  }`}
                                />
                                <span className="truncate font-medium">{other.name}</span>
                              </div>
                              <div className="mt-0.5 text-[#94A3B8]">
                                {CONNECTION_TYPE_LABELS[conn.connectionType]}
                                {conn.label ? ` · ${conn.label}` : ''}
                                <span className="text-[#64748B]">
                                  {' · '}
                                  {crossGalaxy ? 'Entre galáxias' : 'Mesma galáxia'}
                                </span>
                              </div>
                            </button>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingConnId(conn.id);
                                  setEditingConnLabel(conn.label ?? '');
                                  setEditingConnType(conn.connectionType);
                                }}
                                aria-label={`Nomear ou editar conexão com ${other.name}`}
                                title="Nomear ou editar linha"
                                className="rounded p-1 text-[#64748B] hover:bg-[var(--nexus-elevated)] hover:text-sky-300"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => props.onDeleteConnection(conn.id)}
                                aria-label={`Remover conexão com ${other.name}`}
                                title="Remover linha"
                                className="rounded p-1 text-[#64748B] hover:bg-[var(--nexus-elevated)] hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <form onSubmit={handleAddConn} className="space-y-2 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)]/60 p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label="Tópico para conectar"
                    value={connTargetId}
                    onChange={(e) => setConnTargetId(e.target.value)}
                    className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2 py-1.5 text-xs text-[#E6EDF7]"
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
                    className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2 py-1.5 text-xs text-[#E6EDF7]"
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
                    placeholder="Nome da linha (opcional)"
                    className="min-w-0 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                  <button
                    type="submit"
                    disabled={!connTargetId}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--nexus-elevated)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[#253249] disabled:opacity-40"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Conectar
                  </button>
                </div>
              </form>
            </div>

            {/* Zona de exclusão */}
            <div className="border-t border-[var(--nexus-border)] pt-4">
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
          <div key="notes" className="animate-tab-in space-y-5">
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
                  className="rounded border border-[var(--nexus-border)] bg-[var(--nexus-surface)] px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
                >
                  Título
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('- Item da lista')}
                  className="rounded border border-[var(--nexus-border)] bg-[var(--nexus-surface)] px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
                >
                  Lista
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('Referência: ')}
                  className="rounded border border-[var(--nexus-border)] bg-[var(--nexus-surface)] px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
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
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] p-3 text-sm leading-relaxed text-[#E6EDF7] placeholder:text-[#64748B]"
              />
            </div>

            {/* Links externos */}
            <div className="space-y-2.5 border-t border-[var(--nexus-border)] pt-4">
              <h3 className="text-xs font-semibold text-[#CBD5E1]">Links e referências</h3>
              {(note?.links ?? []).length > 0 && (
                <ul className="space-y-1.5">
                  {(note?.links ?? []).map((lnk) => (
                    <li
                      key={lnk.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--nexus-surface)] px-3 py-2 text-xs"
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
                  className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="min-w-0 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-md bg-[var(--nexus-elevated)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[#253249]"
                  >
                    Adicionar
                  </button>
                </div>
              </form>
            </div>

            {/* Imagens e arquivos locais */}
            <div className="space-y-3 border-t border-[var(--nexus-border)] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#CBD5E1]">Imagens e arquivos</h3>
                <div className="flex gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Imagem
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileAttach(e, 'image')}
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]">
                    <Paperclip className="h-3.5 w-3.5" />
                    PDF / Arquivo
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
                  Nenhum anexo ainda. PDFs e imagens abrem diretamente no leitor interno do aplicativo e ficam salvos localmente (IndexedDB, até 50 MB por anexo).
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(note?.attachments ?? []).map((att) => {
                    const pdf = isPdfAttachment(att);
                    const img = isImageAttachment(att);
                    const canPreview = pdf || img;

                    return (
                      <div
                        key={att.id}
                        className="overflow-hidden rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)]"
                      >
                        {img && (
                          <button
                            type="button"
                            onClick={() => openNoteAttachmentInViewer(att.id)}
                            aria-label={`Abrir imagem ${att.name} no leitor`}
                            title="Clique para ampliar no leitor"
                            className="group relative block w-full overflow-hidden bg-[#05070B]"
                          >
                            <img
                              src={att.dataUrl}
                              alt={att.name}
                              className="max-h-48 w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                            />
                            <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[10.5px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              Abrir
                            </span>
                          </button>
                        )}

                        <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          {canPreview ? (
                            <button
                              type="button"
                              onClick={() => openNoteAttachmentInViewer(att.id)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left text-[#CBD5E1] transition-colors hover:text-[var(--nexus-accent)]"
                              title={pdf ? 'Abrir PDF no leitor interno' : 'Abrir imagem no leitor interno'}
                            >
                              {pdf ? (
                                <FileText className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                              ) : (
                                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                              )}
                              <span className="truncate font-medium">{att.name}</span>
                            </button>
                          ) : (
                            <div className="flex min-w-0 flex-1 items-center gap-2 text-[#CBD5E1]">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
                              <a
                                href={att.dataUrl}
                                download={att.name}
                                className="truncate hover:text-sky-300"
                              >
                                {att.name}
                              </a>
                            </div>
                          )}

                          <div className="flex shrink-0 items-center gap-1">
                            {canPreview && (
                              <button
                                type="button"
                                onClick={() => openNoteAttachmentInViewer(att.id)}
                                aria-label={`Ler ${att.name} no app`}
                                title="Ler no app"
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[var(--nexus-accent)] transition-colors hover:bg-[var(--nexus-elevated)]"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                Ler
                              </button>
                            )}
                            <a
                              href={att.dataUrl}
                              download={att.name}
                              aria-label={`Baixar ${att.name}`}
                              title="Baixar arquivo"
                              className="rounded p-1 text-[#64748B] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(att.id)}
                              aria-label={`Remover anexo ${att.name}`}
                              title="Remover anexo"
                              className="rounded p-1 text-[#64748B] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-rose-400"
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
          </div>
        )}

        {activeTab === 'questions' && (
          <div key="questions" className="animate-tab-in space-y-4">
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
                className="inline-flex items-center gap-1 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
              >
                <Plus className="h-3.5 w-3.5" />
                {showQuestionForm ? 'Fechar formulário' : 'Nova pergunta'}
              </button>
            </div>

            {showQuestionForm && (
              <form
                onSubmit={handleSaveQuestion}
                onPaste={handleQuestionPaste}
                className="space-y-3 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] p-4"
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
                      className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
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
                      className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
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
                    className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-2 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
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
                          className="flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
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
                          : 'border-[var(--nexus-border-strong)] text-[#94A3B8]'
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
                          : 'border-[var(--nexus-border-strong)] text-[#94A3B8]'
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
                      className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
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
                    className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-2 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                </div>

                {/* Imagens da pergunta (exibidas durante a revisão) */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setQDragOver(true);
                  }}
                  onDragLeave={() => setQDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setQDragOver(false);
                    addPendingQuestionFiles(e.dataTransfer.files);
                  }}
                  className={`space-y-2 rounded-md border border-dashed p-3 transition-colors ${
                    qDragOver
                      ? 'border-[var(--nexus-accent)] bg-[var(--nexus-elevated)]'
                      : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#94A3B8]">
                      Imagens da pergunta (opcional)
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]">
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Adicionar imagem
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) addPendingQuestionFiles(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {qExistingImages.length === 0 && qPendingImages.length === 0 ? (
                    <p className="text-[11px] text-[#64748B]">
                      Arraste, cole (Ctrl+V) ou clique em adicionar. Elas aparecem na hora da revisão.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {qExistingImages.map((img) => (
                        <div
                          key={img.id}
                          className="group relative overflow-hidden rounded-md border border-[var(--nexus-border)] bg-[var(--nexus-bg)]"
                        >
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            className="h-16 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeExistingQuestionImage(img.id)}
                            aria-label={`Remover imagem ${img.name}`}
                            className="absolute top-1 right-1 rounded-full bg-black/75 p-0.5 text-white hover:bg-rose-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      {qPendingImages.map((img) => (
                        <div
                          key={img.id}
                          className="group relative overflow-hidden rounded-md border border-[var(--nexus-accent)]/60 bg-[var(--nexus-bg)]"
                        >
                          <img
                            src={img.previewUrl}
                            alt={img.file.name}
                            className="h-16 w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removePendingQuestionImage(img.id)}
                            aria-label={`Remover imagem ${img.file.name}`}
                            className="absolute top-1 right-1 rounded-full bg-black/75 p-0.5 text-white hover:bg-rose-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {qError && <p className="text-xs text-rose-400">{qError}</p>}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetQuestionForm();
                      setShowQuestionForm(false);
                    }}
                    className="rounded-md border border-[var(--nexus-border-strong)] px-3 py-1.5 text-xs text-[#CBD5E1]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-md bg-sky-400 px-3 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {editingQuestionId ? 'Salvar alterações' : 'Adicionar pergunta'}
                  </button>
                </div>
              </form>
            )}

            {questions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--nexus-border-strong)] p-5 text-center">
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
                      className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-3.5"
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
                            className="rounded p-1 hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => props.onDeleteQuestion(q.id)}
                            aria-label="Excluir pergunta"
                            className="rounded p-1 hover:bg-[var(--nexus-elevated)] hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm font-medium text-[#E6EDF7]">{q.questionText}</p>
                      {(q.images ?? []).length > 0 && (
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {(q.images ?? []).map((img, idx) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() =>
                                setViewerState({ items: q.images ?? [], initialIndex: idx })
                              }
                              className="overflow-hidden rounded-md border border-[var(--nexus-border)] bg-[var(--nexus-bg)] transition-colors hover:border-[var(--nexus-accent)]"
                              aria-label={`Ampliar imagem ${img.name}`}
                            >
                              <img
                                src={img.dataUrl}
                                alt={img.name}
                                className="h-20 w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                      <p className="mt-1.5 text-xs text-[#94A3B8]">
                        Resposta: {q.answerText}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--nexus-border)] pt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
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
          <div key="stats" className="animate-tab-in space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-3.5">
                <div className="text-xs text-[#94A3B8]">Domínio estimado</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums" style={{ color: mastery.color }}>
                  {mastery.score !== null ? `${mastery.score}%` : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">{meta.label}</div>
                {mastery.childrenScore !== null && mastery.childrenScore !== undefined && (
                  <div className="mt-1 font-mono text-[10px] text-[#94A3B8] tabular-nums">
                    {mastery.directScore !== null && mastery.directScore !== undefined
                      ? `Própria: ${mastery.directScore}% · Abaixo: ${mastery.childrenScore}%`
                      : `Média abaixo: ${mastery.childrenScore}%`}
                  </div>
                )}
              </div>
              <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-3.5">
                <div className="text-xs text-[#94A3B8]">Taxa de acerto</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#E6EDF7] tabular-nums">
                  {mastery.accuracy !== null ? `${mastery.accuracy}%` : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  {mastery.directReviewCount} {mastery.directReviewCount === 1 ? 'avaliação' : 'avaliações'}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-3.5">
                <div className="text-xs text-[#94A3B8]">Confiança da memória</div>
                <div className="mt-1 font-mono text-xl font-semibold text-[#E6EDF7] tabular-nums">
                  {mastery.confidence}%
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--nexus-bg)]">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all"
                    style={{ width: `${mastery.confidence}%` }}
                  />
                </div>
              </div>
              <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-3.5">
                <div className="text-xs text-[#94A3B8]">Próxima revisão</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#E6EDF7] tabular-nums">
                  {formatDueDate(mastery.nextDueAt)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  Erros recorrentes: {lapseCount}
                </div>
              </div>
            </div>

            {/* Influência de cada astro na nota */}
            {(() => {
              const influences = mastery.influences ?? [];
              const childInfluences = influences.filter((item) => !item.isSelf);
              const includedInfluences = influences.filter((item) => item.isIncluded);
              const hasCrossGalaxyChildren = allNodes.some(
                (n) => n.parentId === node.id && n.galaxyId !== node.galaxyId
              );

              return (
                <div className="border-t border-[var(--nexus-border)] pt-4">
                  <div className="mb-2.5 flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#CBD5E1]">Influência na nota</h3>
                    {childInfluences.length > 0 && mastery.score !== null && (
                      <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                        Total: {mastery.score}%
                      </span>
                    )}
                  </div>

                  {childInfluences.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      {hasCrossGalaxyChildren
                        ? 'Sem subtópicos na mesma galáxia — subtópicos de outra galáxia não entram neste cálculo.'
                        : 'Sem subtópicos conectados abaixo nesta galáxia — a nota vem 100% das próprias revisões.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {includedInfluences.length > 0 && (
                        <div
                          className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-[var(--nexus-bg)]"
                          role="img"
                          aria-label={`Composição da nota: ${includedInfluences
                            .map(
                              (item) =>
                                `${item.isSelf ? 'Própria' : item.name} +${formatDecimalPtBr(item.contribution)} pontos`
                            )
                            .join(', ')}`}
                        >
                          {includedInfluences.map((item) => (
                            <div
                              key={item.isSelf ? '__self__' : item.nodeId}
                              title={`${item.isSelf ? 'Própria (revisões diretas)' : item.name}: ${item.score}% × peso ${formatDecimalPtBr(item.weightPct)}% = +${formatDecimalPtBr(item.contribution)} pts`}
                              className="h-full first:rounded-l-full last:rounded-r-full transition-all"
                              style={{
                                width: `${Math.max(0, Math.min(100, item.contribution))}%`,
                                backgroundColor: item.color,
                              }}
                            />
                          ))}
                        </div>
                      )}

                      <ul className="divide-y divide-[var(--nexus-border)] rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)]">
                        {influences.map((item) => {
                          const rowContent = (
                            <>
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: item.color }}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 truncate text-xs font-medium text-[#E6EDF7]">
                                    <span className="truncate">
                                      {item.isSelf ? 'Própria (revisões diretas)' : item.name}
                                    </span>
                                    {!item.isSelf && (
                                      <ArrowUpRight className="h-3 w-3 shrink-0 text-[#64748B]" />
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {item.isSelf
                                      ? `Avaliações deste astro · peso ${formatDecimalPtBr(item.weightPct)}%`
                                      : `${NODE_TYPE_LABELS[item.nodeType]} · peso ${formatDecimalPtBr(item.weightPct)}%`}
                                  </div>
                                </div>
                              </div>

                              <div className="shrink-0 text-right font-mono tabular-nums">
                                {item.isIncluded ? (
                                  <>
                                    <div className="text-xs font-semibold text-[#E6EDF7]">
                                      +{formatDecimalPtBr(item.contribution)} pts
                                    </div>
                                    <div className="text-[10px] text-[#94A3B8]">
                                      {item.score}%
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div className="text-[11px] text-[#64748B]">0%</div>
                                    <div className="text-[10px] text-[#64748B]">Sem nota</div>
                                  </>
                                )}
                              </div>
                            </>
                          );

                          if (item.isSelf) {
                            return (
                              <li
                                key="__self__"
                                className="flex items-center justify-between gap-3 px-3 py-2"
                              >
                                {rowContent}
                              </li>
                            );
                          }

                          return (
                            <li key={item.nodeId}>
                              <button
                                type="button"
                                onClick={() => onFocusNode(item.nodeId)}
                                className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-white/5"
                              >
                                {rowContent}
                              </button>
                            </li>
                          );
                        })}
                      </ul>

                      {hasCrossGalaxyChildren && (
                        <p className="text-[11px] text-[#64748B]">
                          Subtópicos de outra galáxia não entram neste cálculo.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Evolução recente (barras de avaliação) */}
            <div className="border-t border-[var(--nexus-border)] pt-4">
              <h3 className="mb-3 text-xs font-semibold text-[#CBD5E1]">
                Evolução das últimas avaliações
              </h3>
              {sortedHistory.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Responda perguntas deste círculo no modo Revisão para acompanhar sua evolução.
                </p>
              ) : (
                <div className="flex h-24 items-end gap-1.5 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)] p-3">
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
              <div className="border-t border-[var(--nexus-border)] pt-4">
                <h3 className="mb-2.5 text-xs font-semibold text-[#CBD5E1]">Histórico recente</h3>
                <ul className="divide-y divide-[var(--nexus-border)]">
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

      {viewerState && (
        <AttachmentViewerModal
          items={viewerState.items}
          initialIndex={viewerState.initialIndex}
          onClose={() => setViewerState(null)}
        />
      )}
    </aside>
  );
}
