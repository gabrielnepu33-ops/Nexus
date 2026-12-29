import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  FolderKanban,
  GitBranch,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Network,
  Paperclip,
  Play,
  Plus,
  Trash2,
  Unlink,
  Upload,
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
  QuestionCategory,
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
  isTextAttachment,
} from './AttachmentViewerModal';
import { LibraryReferencePickerModal } from './LibraryReferencePickerModal';
import { getMaterialsForNode, type UnifiedLibraryItem } from '../engine/library';
import { getRelatedReviewNodeIds, type NodeReviewScope } from '../engine/reviewQueue';
import { formatBytes } from '../engine/dbUtils';
import {
  getConnectionTypeLabel,
  getMasteryLabel,
  getNodeTypeLabel,
  getQuestionCategoryLabel,
  getQuestionTypeLabel,
  getRatingLabel,
  SKIN_OPTION_EN,
  useI18n,
} from '../i18n';
import type { AppLanguage } from '../engine/appearance';

interface KnowledgePanelProps {
  node: KnowledgeNode;
  galaxies: Galaxy[];
  allNodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  mastery: NodeMastery;
  note: NoteEntry | undefined;
  questions: Question[];
  allQuestions: Question[];
  libraryItems?: UnifiedLibraryItem[];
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
  onToggleFileNodeLink?: (fileId: string, nodeId: string) => void;
  onOpenFileInLibrary?: (fileId?: string, targetNodeId?: string) => void;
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

const NODE_TYPE_KEYS: NodeType[] = [
  'system',
  'planet',
  'moon',
  'star',
  'white_dwarf',
  'neutron_star',
  'black_hole',
];
const QUESTION_TYPE_KEYS: QuestionType[] = ['open', 'multiple_choice', 'true_false', 'fill_blank'];
const CONNECTION_TYPE_KEYS: ConnectionType[] = ['related', 'prerequisite', 'application', 'contrast'];

function formatShortDate(iso: string | null, language: AppLanguage): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(d);
}

function formatDueDate(iso: string | null, language: AppLanguage): string {
  if (!iso) return language === 'en' ? 'Unscheduled' : 'Sem agendamento';
  const diffMs = Date.parse(iso) - Date.now();
  if (diffMs <= 0) return language === 'en' ? 'Due now' : 'Pendente agora';
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return language === 'en'
    ? `In ${formatIntervalLabel(diffDays, 'en')}`
    : `Em ${formatIntervalLabel(diffDays, 'pt-BR')}`;
}

function formatDecimal(value: number, language: AppLanguage): string {
  if (Number.isInteger(value)) return String(value);
  return language === 'en' ? value.toFixed(1) : value.toFixed(1).replace('.', ',');
}

export function KnowledgePanel(props: KnowledgePanelProps) {
  const { language, isEn, tr } = useI18n();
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
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [noteDragOver, setNoteDragOver] = useState(false);

  // Estado de perguntas
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qType, setQType] = useState<QuestionType>('open');
  const [qCategory, setQCategory] = useState<QuestionCategory | ''>('');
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
        libraryRefs: note?.libraryRefs,
        updatedAt: new Date().toISOString(),
      });
      setNoteSavedStamp(tr('Salvo localmente', 'Saved locally'));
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

  const nodeMaterials = useMemo(() => {
    if (props.libraryItems) {
      return getMaterialsForNode(node.id, props.libraryItems, note?.libraryRefs);
    }
    return (note?.attachments ?? []).map((att) => ({
      id: att.id,
      attachment: att,
      category: isPdfAttachment(att)
        ? ('pdf' as const)
        : isImageAttachment(att)
          ? ('image' as const)
          : isTextAttachment(att)
            ? ('text' as const)
            : ('file' as const),
      isReference: false,
      originNodeId: node.id,
      linkedNodeIds: [node.id],
    }));
  }, [node.id, props.libraryItems, note?.attachments, note?.libraryRefs]);

  const readableAttachments = useMemo(
    () => nodeMaterials.map((m) => m.attachment).filter(isPreviewableAttachment),
    [nodeMaterials]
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
      libraryRefs: note?.libraryRefs,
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
      props.onNotify(tr('Limite individual de 50 MB por anexo.', 'Individual limit of 50 MB per attachment.'));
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
        libraryRefs: note?.libraryRefs,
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
        props.onNotify(
          tr(
            `A imagem "${file.name}" ultrapassa o limite de 50 MB.`,
            `Image "${file.name}" exceeds the 50 MB limit.`
          )
        );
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
    setQCategory('');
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
    setQCategory(q.category ?? '');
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
      setQError(tr('Escreva o enunciado da pergunta.', 'Write the question prompt.'));
      return;
    }
    if (qType === 'multiple_choice') {
      const cleanOpts = qOptions.map((o) => o.trim()).filter(Boolean);
      if (cleanOpts.length < 2) {
        setQError(tr('Informe pelo menos duas alternativas.', 'Provide at least two choices.'));
        return;
      }
      if (!qOptions[qCorrectIdx]?.trim()) {
        setQError(tr('A alternativa marcada como correta está vazia.', 'The choice marked as correct is empty.'));
        return;
      }
    }
    if (qType === 'fill_blank' && !qBlank.trim()) {
      setQError(tr('Informe a palavra ou expressão esperada na lacuna.', 'Provide the expected word or phrase for the blank.'));
      return;
    }
    if (!trimmedA && qType === 'open') {
      setQError(tr('Informe a resposta esperada.', 'Provide the expected answer.'));
      return;
    }

    const payload: Partial<Question> = {
      questionType: qType,
      category: qCategory || undefined,
      questionText: trimmedQ,
      answerText:
        trimmedA ||
        (qType === 'true_false'
          ? qCorrectBool
            ? tr('Verdadeiro.', 'True.')
            : tr('Falso.', 'False.')
          : qType === 'fill_blank'
            ? tr(`Resposta esperada: ${qBlank.trim()}`, `Expected answer: ${qBlank.trim()}`)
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
      aria-label={tr(`Painel de conhecimento: ${node.name}`, `Knowledge panel: ${node.name}`)}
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
            <span className="truncate">{galaxy?.name ?? tr('Universo', 'Universe')}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{getNodeTypeLabel(node.nodeType, language)}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => props.onFocusNode(node.id)}
              aria-label={tr('Centralizar círculo no mapa', 'Center node on map')}
              title={tr('Centralizar no mapa', 'Center on map')}
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
            >
              <Crosshair className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Fechar painel lateral', 'Close side panel')}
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
            {meta.glyph} {getMasteryLabel(mastery.status, language)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {isEn
              ? `${questions.length} ${questions.length === 1 ? 'question' : 'questions'}`
              : `${questions.length} ${questions.length === 1 ? 'pergunta' : 'perguntas'}`}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {tr('Última revisão:', 'Last review:')} {formatShortDate(mastery.lastReviewedAt, language)}
          </span>
        </div>

        {mastery.attentionAlert && mastery.status !== 'critical' && (
          <p className="mt-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
            {isEn
              ? `▲ Attention: ${mastery.criticalChildCount} critical ${mastery.criticalChildCount === 1 ? 'subtopic' : 'subtopics'} below this topic.`
              : `▲ Atenção: ${mastery.criticalChildCount} ${mastery.criticalChildCount === 1 ? 'subtópico crítico' : 'subtópicos críticos'} abaixo deste assunto.`}
          </p>
        )}

        {/* Abas do painel */}
        <div role="tablist" aria-label={tr('Seções do tópico', 'Topic sections')} className="mt-3.5 flex gap-5 border-t border-[var(--nexus-border)] pt-2.5">
          {(
            [
              { id: 'overview', label: tr('Visão geral', 'Overview') },
              { id: 'notes', label: tr('Anotações', 'Notes') },
              { id: 'questions', label: tr('Perguntas', 'Questions') },
              { id: 'stats', label: tr('Estatísticas', 'Stats') },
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
                  title={tr(
                    `Revisar apenas "${node.name}" (${questions.length} ${questions.length === 1 ? 'pergunta' : 'perguntas'})`,
                    `Review only "${node.name}" (${questions.length} ${questions.length === 1 ? 'question' : 'questions'})`
                  )}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-sky-400 px-2 py-2 text-[11.5px] font-semibold whitespace-nowrap text-[var(--nexus-accent-ink)] transition-colors hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5 shrink-0" />
                  <span>{tr('Revisar tópico', 'Review topic')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => props.onStartReviewNode(node.id, 'direct')}
                  disabled={directNodeIds.length <= 1 || directQuestionCount === 0}
                  aria-label={tr(
                    `Revisar tópico e conexões diretas na mesma galáxia (${directNodeIds.length} astros, ${directQuestionCount} perguntas)`,
                    `Review topic and direct connections in same galaxy (${directNodeIds.length} astros, ${directQuestionCount} questions)`
                  )}
                  title={tr(
                    `Revisar "${node.name}" + ${Math.max(0, directNodeIds.length - 1)} ${directNodeIds.length - 1 === 1 ? 'astro ligado na mesma galáxia' : 'astros ligados na mesma galáxia'} (${directQuestionCount} ${directQuestionCount === 1 ? 'pergunta' : 'perguntas'})`,
                    `Review "${node.name}" + ${Math.max(0, directNodeIds.length - 1)} direct linked ${directNodeIds.length - 1 === 1 ? 'astro' : 'astros'} in same galaxy (${directQuestionCount} ${directQuestionCount === 1 ? 'question' : 'questions'})`
                  )}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-sky-400/45 bg-sky-400/12 px-1.5 py-2 text-[11.5px] font-medium whitespace-nowrap text-sky-200 transition-colors hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{tr('+ Diretos', '+ Direct')}</span>
                  <span className="font-mono text-[10.5px] opacity-80 tabular-nums">
                    ({directQuestionCount})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => props.onStartReviewNode(node.id, 'indirect')}
                  disabled={indirectNodeIds.length <= 1 || indirectQuestionCount === 0}
                  aria-label={tr(
                    `Revisar tópico e conexões diretas e entre galáxias (${indirectNodeIds.length} astros, ${indirectQuestionCount} perguntas)`,
                    `Review topic with direct and cross-galaxy connections (${indirectNodeIds.length} astros, ${indirectQuestionCount} questions)`
                  )}
                  title={tr(
                    `Revisar "${node.name}" + conexões entre galáxias e indiretas (${indirectNodeIds.length} astros, ${indirectQuestionCount} ${indirectQuestionCount === 1 ? 'pergunta' : 'perguntas'})`,
                    `Review "${node.name}" + cross-galaxy and indirect connections (${indirectNodeIds.length} astros, ${indirectQuestionCount} ${indirectQuestionCount === 1 ? 'question' : 'questions'})`
                  )}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-1.5 py-2 text-[11.5px] font-medium whitespace-nowrap text-[#CBD5E1] transition-colors hover:border-sky-400/45 hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Network className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{tr('+ Indiretos', '+ Indirect')}</span>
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
                {tr('Criar subtópico', 'Create subtopic')}
              </button>
            </div>

            {/* Materiais rápidos (PDFs e Imagens) acessíveis logo ao abrir o astro */}
            {readableAttachments.length > 0 && (
              <div className="space-y-2 border-t border-[var(--nexus-border)] pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#CBD5E1] tabular-nums">
                    {tr('Materiais anexados', 'Attached materials')} ({readableAttachments.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => props.onTabChange('notes')}
                    className="text-[11px] font-medium text-[var(--nexus-accent)] hover:underline"
                  >
                    {tr('Gerenciar', 'Manage')}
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
                              {pdf ? 'PDF' : tr('Imagem', 'Image')}
                              {att.sizeBytes > 0 ? ` · ${formatBytes(att.sizeBytes)}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--nexus-accent)]">
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {tr('Ler', 'Read')}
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
                  {tr('Nome', 'Name')}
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
                  {tr('Descrição', 'Description')}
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
                    {tr('Categoria', 'Category')}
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
                    {tr('Tipo espacial', 'Spatial type')}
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
                    {NODE_TYPE_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {getNodeTypeLabel(k, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="edit-node-tags" className="mb-1 block text-xs text-[#94A3B8]">
                  {tr('Tags (separadas por vírgula)', 'Tags (comma-separated)')}
                </label>
                <input
                  id="edit-node-tags"
                  type="text"
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  onBlur={commitOverviewPatch}
                  placeholder={tr('ex: genes, dupla-hélice', 'e.g., genes, double-helix')}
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
                    ? 14
                    : node.nodeType === 'black_hole' || node.nodeType === 'neutron_star'
                      ? 10
                      : node.nodeType === 'white_dwarf'
                        ? 11
                        : node.nodeType === 'planet'
                          ? 13
                          : 12;

                return (
                  <div className="pt-1">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#94A3B8]">{tr('Skin deste astro', 'Node skin')}</span>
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
                          {tr('Usar padrão', 'Use default')}
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#64748B]">{tr('Padrão global', 'Global default')}</span>
                      )}
                    </div>

                    <div
                      className={`grid gap-1.5 ${
                        catalog.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
                      }`}
                    >
                      {catalog.map((option) => {
                        const selected = activeSkinId === option.id;
                        const optName =
                          language === 'en' && SKIN_OPTION_EN[option.id]
                            ? SKIN_OPTION_EN[option.id].name
                            : option.name;
                        const optDesc =
                          language === 'en' && SKIN_OPTION_EN[option.id]
                            ? SKIN_OPTION_EN[option.id].description
                            : option.description;
                        const shortName =
                          language === 'en'
                            ? optName.replace('Giant ', '').replace(' World', '').replace(' Sun', '')
                            : optName.replace('Gigante ', '').replace('Mundo ', '').replace('Sol ', '');
                        return (
                          <button
                            key={option.id}
                            type="button"
                            title={`${optName} — ${optDesc}`}
                            aria-label={tr(
                              `Usar skin ${optName} em ${node.name}`,
                              `Use skin ${optName} on ${node.name}`
                            )}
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
                              {shortName}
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
                <h3 className="text-xs font-semibold text-[#CBD5E1]">
                  {tr('Estrutura hierárquica', 'Hierarchy')}
                </h3>
                {parentNode && (
                  <button
                    type="button"
                    onClick={() => props.onFocusNode(parentNode.id)}
                    className="flex w-full items-center justify-between rounded-lg bg-[var(--nexus-surface)] px-3 py-2 text-left text-xs text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
                  >
                    <span>
                      {tr('Acima:', 'Parent:')} {parentNode.name}
                    </span>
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
                        <span className="shrink-0 text-[#94A3B8]">
                          {getNodeTypeLabel(child.nodeType, language)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Conexões transversais */}
            <div className="space-y-3 border-t border-[var(--nexus-border)] pt-4">
              <h3 className="text-xs font-semibold text-[#CBD5E1]">
                {tr('Conexões', 'Connections')} ({nodeConnections.length})
              </h3>

              {nodeConnections.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  {tr(
                    'Nenhuma conexão ainda. Conecte este assunto na mesma galáxia (linha contínua) ou entre galáxias (linha pontilhada).',
                    'No connections yet. Link this topic within the same galaxy (solid line) or across galaxies (dashed line).'
                  )}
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
                              <span>
                                {crossGalaxy ? tr('Pontilhada', 'Dashed') : tr('Contínua', 'Solid')}
                              </span>
                            </div>
                            <input
                              type="text"
                              value={editingConnLabel}
                              onChange={(e) => setEditingConnLabel(e.target.value)}
                              placeholder={tr('Nome da linha (opcional)...', 'Line label (optional)...')}
                              aria-label={tr(
                                `Nome da conexão com ${other.name}`,
                                `Connection label with ${other.name}`
                              )}
                              className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                            />
                            <div className="flex items-center gap-1.5">
                              <select
                                aria-label={tr(
                                  `Tipo de relação com ${other.name}`,
                                  `Relation type with ${other.name}`
                                )}
                                value={editingConnType}
                                onChange={(e) => setEditingConnType(e.target.value as ConnectionType)}
                                className="min-w-0 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2 py-1.5 text-xs text-[#E6EDF7]"
                              >
                                {CONNECTION_TYPE_KEYS.map((k) => (
                                  <option key={k} value={k}>
                                    {getConnectionTypeLabel(k, language)}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="submit"
                                aria-label={tr(
                                  `Salvar nome da conexão com ${other.name}`,
                                  `Save connection with ${other.name}`
                                )}
                                className="inline-flex items-center gap-1 rounded-md bg-sky-400 px-2.5 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {tr('Salvar', 'Save')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingConnId(null)}
                                aria-label={tr('Cancelar edição da conexão', 'Cancel connection edit')}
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
                                {getConnectionTypeLabel(conn.connectionType, language)}
                                {conn.label ? ` · ${conn.label}` : ''}
                                <span className="text-[#64748B]">
                                  {' · '}
                                  {crossGalaxy
                                    ? tr('Entre galáxias', 'Cross-galaxy')
                                    : tr('Mesma galáxia', 'Same galaxy')}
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
                                aria-label={tr(
                                  `Nomear ou editar conexão com ${other.name}`,
                                  `Label or edit connection with ${other.name}`
                                )}
                                title={tr('Nomear ou editar linha', 'Label or edit line')}
                                className="rounded p-1 text-[#64748B] hover:bg-[var(--nexus-elevated)] hover:text-sky-300"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => props.onDeleteConnection(conn.id)}
                                aria-label={tr(
                                  `Remover conexão com ${other.name}`,
                                  `Remove connection with ${other.name}`
                                )}
                                title={tr('Remover linha', 'Remove line')}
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
                    aria-label={tr('Tópico para conectar', 'Topic to connect')}
                    value={connTargetId}
                    onChange={(e) => setConnTargetId(e.target.value)}
                    className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2 py-1.5 text-xs text-[#E6EDF7]"
                  >
                    <option value="">{tr('Selecionar tópico...', 'Select topic...')}</option>
                    {availableConnTargets.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={tr('Tipo de relação', 'Relation type')}
                    value={connType}
                    onChange={(e) => setConnType(e.target.value as ConnectionType)}
                    className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2 py-1.5 text-xs text-[#E6EDF7]"
                  >
                    {CONNECTION_TYPE_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {getConnectionTypeLabel(k, language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={connLabel}
                    onChange={(e) => setConnLabel(e.target.value)}
                    placeholder={tr('Nome da linha (opcional)', 'Line label (optional)')}
                    className="min-w-0 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                  <button
                    type="submit"
                    disabled={!connTargetId}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--nexus-elevated)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[#253249] disabled:opacity-40"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {tr('Conectar', 'Connect')}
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
                {tr('Excluir este círculo de conhecimento', 'Delete this knowledge node')}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'notes' && (
          <div
            key="notes"
            className="animate-tab-in space-y-5"
            onDragOver={(e) => {
              e.preventDefault();
              setNoteDragOver(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              setNoteDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setNoteDragOver(false);
              const dropped = Array.from(e.dataTransfer.files ?? []);
              for (const file of dropped) {
                if (file.size > 50 * 1024 * 1024) {
                  props.onNotify(tr('Limite individual de 50 MB por anexo.', 'Individual limit of 50 MB per attachment.'));
                  continue;
                }
                props.onAddAttachmentBlob?.(node.id, file, file.type.startsWith('image/') ? 'image' : 'file');
              }
            }}
          >
            {/* Resumo visual rápido */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-bg)]/60 px-3.5 py-2.5 text-[11px]">
              <div className="flex items-center gap-3 text-[#94A3B8] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Paperclip className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <strong className="font-semibold text-[#E6EDF7]">{nodeMaterials.length}</strong>{' '}
                  {nodeMaterials.length === 1 ? tr('material', 'file') : tr('materiais', 'files')}
                </span>
                <span className="text-[#334155]">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <strong className="font-semibold text-[#E6EDF7]">{(note?.links ?? []).length}</strong>{' '}
                  {(note?.links ?? []).length === 1 ? 'link' : 'links'}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    noteSavedStamp === tr('Salvando...', 'Saving...')
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                />
                {noteSavedStamp ?? tr('Salvo automaticamente', 'Auto-saved')}
              </span>
            </div>

            {/* Editor maduro */}
            <div className="overflow-hidden rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nexus-border)] bg-[var(--nexus-panel)]/70 px-3 py-2">
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => insertSnippet(tr('## Subtítulo', '## Heading'))}
                    className="rounded-md px-2 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    {tr('Título', 'Heading')}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet(tr('- Item da lista', '- List item'))}
                    className="rounded-md px-2 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    {tr('Lista', 'List')}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet(tr('- [ ] Tarefa', '- [ ] Task'))}
                    className="rounded-md px-2 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    {tr('Checklist', 'Checklist')}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet(tr('> Citação ou destaque', '> Quote or callout'))}
                    className="rounded-md px-2 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    {tr('Destaque', 'Callout')}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet(tr('Referência: ', 'Reference: '))}
                    className="rounded-md px-2 py-1 text-[11px] font-medium text-[#CBD5E1] transition hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    {tr('Referência', 'Reference')}
                  </button>
                </div>
                <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                  {noteDraft.trim() ? `${noteDraft.trim().split(/\s+/).length}w` : '0w'}
                </span>
              </div>

              <textarea
                id="note-editor"
                aria-label={tr('Anotações livres', 'Freeform notes')}
                rows={8}
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value);
                  setNoteSavedStamp(tr('Salvando...', 'Saving...'));
                }}
                placeholder={tr(
                  'Registre explicações, fórmulas, resumos e conexões conceituais deste astro...',
                  'Write explanations, formulas, summaries, and conceptual links for this node...'
                )}
                className="w-full resize-y bg-transparent p-3.5 text-sm leading-relaxed text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none"
              />
            </div>

            {/* Materiais visuais e referências da Biblioteca */}
            <div className="space-y-3 border-t border-[var(--nexus-border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#E6EDF7]">
                  {tr('Materiais e referências visuais', 'Materials and visual references')}
                </h3>
                {props.onOpenFileInLibrary && (
                  <button
                    type="button"
                    onClick={() => props.onOpenFileInLibrary?.(undefined, node.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:underline"
                  >
                    <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                    {tr('Abrir Biblioteca', 'Open Library')}
                  </button>
                )}
              </div>

              {/* Barra de ações para anexar ou referenciar */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {props.onToggleFileNodeLink && props.libraryItems && (
                  <button
                    type="button"
                    onClick={() => setShowLibraryPicker(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-400/12 px-2.5 py-2 text-[11.5px] font-semibold text-sky-200 transition hover:bg-sky-400/20"
                  >
                    <FolderKanban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {tr('Da Biblioteca', 'From Library')}
                  </button>
                )}
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-2 text-[11.5px] font-medium text-[#CBD5E1] transition hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]">
                  <ImagePlus className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                  {tr('Subir imagem', 'Upload image')}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileAttach(e, 'image')}
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-2 text-[11.5px] font-medium text-[#CBD5E1] transition hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]">
                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                  {tr('PDF / Texto', 'PDF / Text')}
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => handleFileAttach(e, 'file')}
                  />
                </label>
              </div>

              {noteDragOver && (
                <div className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-sky-400 bg-sky-500/10 px-4 py-4 text-xs font-medium text-sky-200">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {tr('Solte o arquivo para anexar neste astro', 'Drop file to attach to this node')}
                </div>
              )}

              {nodeMaterials.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)]/45 p-4 text-center">
                  <FolderKanban className="mx-auto mb-2 h-6 w-6 text-[#64748B]" aria-hidden="true" />
                  <p className="text-xs text-[#94A3B8]">
                    {tr(
                      'Arraste PDFs, imagens ou textos aqui — ou clique em "Da Biblioteca" para referenciar um arquivo existente sem duplicá-lo.',
                      'Drag PDFs, images, or text files here — or click "From Library" to link an existing file without duplicating it.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5">
                  {nodeMaterials.map((mat) => {
                    const att = mat.attachment;
                    const pdf = mat.category === 'pdf';
                    const img = mat.category === 'image';
                    const txt = mat.category === 'text';
                    const canPreview = isPreviewableAttachment(att);
                    const sharedCount = mat.linkedNodeIds.length;
                    const originName = mat.originNodeId
                      ? allNodes.find((n) => n.id === mat.originNodeId)?.name
                      : null;

                    return (
                      <div
                        key={mat.id}
                        className="group overflow-hidden rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-bg)] transition hover:border-[var(--nexus-border-strong)]"
                      >
                        {img ? (
                          <button
                            type="button"
                            onClick={() => openNoteAttachmentInViewer(att.id)}
                            aria-label={tr(
                              `Abrir imagem ${att.name} no leitor`,
                              `Open image ${att.name} in viewer`
                            )}
                            className="relative block w-full overflow-hidden bg-[#05070B]"
                          >
                            <img
                              src={att.dataUrl}
                              alt={att.name}
                              className="max-h-48 w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                            />
                            <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[10.5px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              {tr('Abrir', 'Open')}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canPreview}
                            onClick={() => canPreview && openNoteAttachmentInViewer(att.id)}
                            className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition ${
                              pdf
                                ? 'bg-sky-500/8 hover:bg-sky-500/14'
                                : txt
                                  ? 'bg-amber-500/8 hover:bg-amber-500/14'
                                  : 'bg-slate-500/8'
                            } ${canPreview ? 'cursor-pointer' : 'cursor-default'}`}
                          >
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                pdf
                                  ? 'bg-sky-500/15 text-sky-300'
                                  : txt
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-slate-500/20 text-[#CBD5E1]'
                              }`}
                            >
                              {pdf ? (
                                <FileText className="h-4.5 w-4.5" aria-hidden="true" />
                              ) : txt ? (
                                <FileCode2 className="h-4.5 w-4.5" aria-hidden="true" />
                              ) : (
                                <Paperclip className="h-4.5 w-4.5" aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-[#E6EDF7]">
                                {att.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] text-[#94A3B8] tabular-nums">
                                <span className="font-mono uppercase">{mat.category}</span>
                                <span>·</span>
                                <span>{formatBytes(att.sizeBytes)}</span>
                              </div>
                            </div>
                          </button>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--nexus-border)]/70 px-3 py-1.5 text-[11px]">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            {mat.isReference ? (
                              <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                                <Link2 className="h-2.5 w-2.5" aria-hidden="true" />
                                {originName
                                  ? tr(`Ref. de ${originName}`, `Ref from ${originName}`)
                                  : tr('Da Biblioteca', 'From Library')}
                              </span>
                            ) : (
                              <span className="rounded bg-[var(--nexus-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8]">
                                {tr('Enviado aqui', 'Uploaded here')}
                              </span>
                            )}
                            {sharedCount > 1 && (
                              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-200 tabular-nums">
                                {tr(`Em ${sharedCount} astros`, `In ${sharedCount} nodes`)}
                              </span>
                            )}
                            {img && (
                              <span className="truncate text-[10.5px] text-[#64748B]">
                                {att.name} · {formatBytes(att.sizeBytes)}
                              </span>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5">
                            {canPreview && (
                              <button
                                type="button"
                                onClick={() => openNoteAttachmentInViewer(att.id)}
                                title={tr('Ler no app', 'View in app')}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10.5px] font-medium text-[var(--nexus-accent)] hover:bg-[var(--nexus-elevated)]"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                {tr('Ler', 'View')}
                              </button>
                            )}
                            {props.onOpenFileInLibrary && (
                              <button
                                type="button"
                                onClick={() => props.onOpenFileInLibrary?.(att.id)}
                                title={tr('Ver ligações na Biblioteca', 'Inspect links in Library')}
                                className="rounded p-1 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-sky-300"
                              >
                                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <a
                              href={att.dataUrl}
                              download={att.name}
                              aria-label={tr(`Baixar ${att.name}`, `Download ${att.name}`)}
                              title={tr('Baixar arquivo', 'Download file')}
                              className="rounded p-1 text-[#64748B] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                            {mat.isReference && props.onToggleFileNodeLink ? (
                              <button
                                type="button"
                                onClick={() => props.onToggleFileNodeLink?.(att.id, node.id)}
                                aria-label={tr(`Desvincular ${att.name}`, `Unlink ${att.name}`)}
                                title={tr('Desvincular (mantém na Biblioteca)', 'Unlink (keeps in Library)')}
                                className="rounded p-1 text-amber-300/80 hover:bg-[var(--nexus-elevated)] hover:text-rose-400"
                              >
                                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRemoveAttachment(att.id)}
                                aria-label={tr(`Remover anexo ${att.name}`, `Remove attachment ${att.name}`)}
                                title={tr('Remover anexo', 'Remove attachment')}
                                className="rounded p-1 text-[#64748B] hover:bg-[var(--nexus-elevated)] hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Links externos em cards */}
            <div className="space-y-2.5 border-t border-[var(--nexus-border)] pt-4">
              <h3 className="text-xs font-semibold text-[#E6EDF7]">
                {tr('Links externos', 'External links')}
              </h3>
              {(note?.links ?? []).length > 0 && (
                <ul className="space-y-1.5">
                  {(note?.links ?? []).map((lnk) => {
                    let host = lnk.url;
                    try {
                      host = new URL(lnk.url).hostname.replace(/^www\./, '');
                    } catch {
                      // mantém URL bruta
                    }
                    return (
                      <li
                        key={lnk.id}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-bg)] px-3 py-2 text-xs transition hover:border-[var(--nexus-border-strong)]"
                      >
                        <a
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-w-0 flex-1 items-center gap-2.5"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/12 text-sky-300">
                            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#E6EDF7] hover:text-sky-300">
                              {lnk.title}
                            </div>
                            <div className="truncate text-[10.5px] text-[#64748B]">{host}</div>
                          </div>
                        </a>
                        <div className="flex shrink-0 items-center gap-1">
                          <a
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded p-1 text-[#64748B] hover:text-sky-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRemoveLink(lnk.id)}
                            aria-label={tr(`Remover link ${lnk.title}`, `Remove link ${lnk.title}`)}
                            className="rounded p-1 text-[#64748B] hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <form onSubmit={handleAddLink} className="space-y-2 rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-bg)]/50 p-2.5">
                <input
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder={tr('Título do link', 'Link title')}
                  className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:border-[var(--nexus-accent)] focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="min-w-0 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:border-[var(--nexus-accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-md bg-[var(--nexus-elevated)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[#253249]"
                  >
                    {tr('Adicionar', 'Add')}
                  </button>
                </div>
              </form>
            </div>

            {showLibraryPicker && props.libraryItems && props.onToggleFileNodeLink && (
              <LibraryReferencePickerModal
                currentNodeId={node.id}
                currentNodeName={node.name}
                items={props.libraryItems}
                allNodes={allNodes}
                onToggleLink={props.onToggleFileNodeLink}
                onOpenLibrary={() => props.onOpenFileInLibrary?.(undefined, node.id)}
                onClose={() => setShowLibraryPicker(false)}
              />
            )}
          </div>
        )}

        {activeTab === 'questions' && (
          <div key="questions" className="animate-tab-in space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#94A3B8] tabular-nums">
                {questions.length}{' '}
                {questions.length === 1
                  ? tr('pergunta vinculada', 'linked question')
                  : tr('perguntas vinculadas', 'linked questions')}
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
                {showQuestionForm
                  ? tr('Fechar formulário', 'Close form')
                  : tr('Nova pergunta', 'New question')}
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
                      {tr('Tipo', 'Type')}
                    </label>
                    <select
                      id="q-type"
                      value={qType}
                      onChange={(e) => setQType(e.target.value as QuestionType)}
                      className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
                    >
                      {(['open', 'multiple_choice', 'true_false', 'fill_blank'] as QuestionType[]).map((k) => (
                        <option key={k} value={k}>
                          {getQuestionTypeLabel(k, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="q-diff" className="mb-1 block text-xs text-[#94A3B8]">
                      {tr('Dificuldade (1–5)', 'Difficulty (1–5)')}
                    </label>
                    <select
                      id="q-diff"
                      value={qDifficulty}
                      onChange={(e) => setQDifficulty(Number(e.target.value))}
                      className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {tr(`Nível ${n}`, `Level ${n}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs text-[#94A3B8]">
                    {tr('Tag da pergunta (opcional)', 'Question tag (optional)')}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setQCategory('')}
                      aria-pressed={qCategory === ''}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        qCategory === ''
                          ? 'border-[var(--nexus-accent)]/60 bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                          : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] text-[#94A3B8] hover:text-[#E6EDF7]'
                      }`}
                    >
                      {tr('Sem tag', 'No tag')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQCategory('conceptual')}
                      aria-pressed={qCategory === 'conceptual'}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        qCategory === 'conceptual'
                          ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
                          : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] text-[#94A3B8] hover:text-[#E6EDF7]'
                      }`}
                    >
                      {getQuestionCategoryLabel('conceptual', language)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQCategory('exercise')}
                      aria-pressed={qCategory === 'exercise'}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        qCategory === 'exercise'
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                          : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] text-[#94A3B8] hover:text-[#E6EDF7]'
                      }`}
                    >
                      {getQuestionCategoryLabel('exercise', language)}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="q-text" className="mb-1 block text-xs text-[#94A3B8]">
                    {qType === 'fill_blank'
                      ? tr('Frase com lacuna (use _____)', 'Sentence with blank (use _____)')
                      : tr('Pergunta', 'Question')}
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
                        ? tr(
                            'Ex: No RNA, a timina é substituída pela _____.',
                            'e.g., In RNA, thymine is replaced by _____.'
                          )
                        : tr('Digite a pergunta...', 'Enter the question...')
                    }
                    className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-2 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
                  />
                </div>

                {qType === 'multiple_choice' && (
                  <div className="space-y-1.5">
                    <span className="block text-xs text-[#94A3B8]">
                      {tr('Alternativas (marque a correta)', 'Options (mark the correct one)')}
                    </span>
                    {qOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctOption"
                          checked={qCorrectIdx === idx}
                          onChange={() => setQCorrectIdx(idx)}
                          aria-label={tr(
                            `Marcar alternativa ${idx + 1} como correta`,
                            `Mark option ${idx + 1} as correct`
                          )}
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            setQOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                          }
                          placeholder={tr(`Alternativa ${idx + 1}`, `Option ${idx + 1}`)}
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
                      {tr('Verdadeiro', 'True')}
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
                      {tr('Falso', 'False')}
                    </button>
                  </div>
                )}

                {qType === 'fill_blank' && (
                  <div>
                    <label htmlFor="q-blank" className="mb-1 block text-xs text-[#94A3B8]">
                      {tr('Palavra esperada na lacuna', 'Expected word for the blank')}
                    </label>
                    <input
                      id="q-blank"
                      type="text"
                      value={qBlank}
                      onChange={(e) => setQBlank(e.target.value)}
                      placeholder={tr('Ex: uracila', 'e.g., uracil')}
                      className="w-full rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-2.5 py-1.5 text-xs text-[#E6EDF7]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="q-answer" className="mb-1 block text-xs text-[#94A3B8]">
                    {qType === 'open'
                      ? tr('Resposta esperada', 'Expected answer')
                      : tr('Explicação complementar (opcional)', 'Additional explanation (optional)')}
                  </label>
                  <textarea
                    id="q-answer"
                    rows={2}
                    value={qAnswer}
                    onChange={(e) => setQAnswer(e.target.value)}
                    placeholder={tr('Explique o raciocínio...', 'Explain the reasoning...')}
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
                      {tr('Imagens da pergunta (opcional)', 'Question images (optional)')}
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]">
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      {tr('Adicionar imagem', 'Add image')}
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
                      {tr(
                        'Arraste, cole (Ctrl+V) ou clique em adicionar. Elas aparecem na hora da revisão.',
                        'Drag, paste (Ctrl+V), or click to add. They appear during review.'
                      )}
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
                            aria-label={tr(`Remover imagem ${img.name}`, `Remove image ${img.name}`)}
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
                            aria-label={tr(`Remover imagem ${img.file.name}`, `Remove image ${img.file.name}`)}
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
                    {tr('Cancelar', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-md bg-sky-400 px-3 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {editingQuestionId
                      ? tr('Salvar alterações', 'Save changes')
                      : tr('Adicionar pergunta', 'Add question')}
                  </button>
                </div>
              </form>
            )}

            {questions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--nexus-border-strong)] p-5 text-center">
                <p className="text-xs text-[#94A3B8]">
                  {tr(
                    'Nenhuma pergunta cadastrada neste círculo ainda.',
                    'No questions added to this node yet.'
                  )}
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>
                            {getQuestionTypeLabel(q.questionType, language)} ·{' '}
                            {tr(`Nível ${q.difficulty}`, `Level ${q.difficulty}`)}
                          </span>
                          {q.category && (
                            <span
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${
                                q.category === 'conceptual'
                                  ? 'border-sky-400/40 bg-sky-400/12 text-sky-200'
                                  : 'border-amber-500/40 bg-amber-500/12 text-amber-200'
                              }`}
                            >
                              {getQuestionCategoryLabel(q.category, language)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditQuestion(q)}
                            aria-label={tr('Editar pergunta', 'Edit question')}
                            className="rounded p-1 hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => props.onDeleteQuestion(q.id)}
                            aria-label={tr('Excluir pergunta', 'Delete question')}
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
                              aria-label={tr(`Ampliar imagem ${img.name}`, `Enlarge image ${img.name}`)}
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
                        {tr('Resposta:', 'Answer:')} {q.answerText}
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--nexus-border)] pt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
                        <span>
                          {tr('Próxima:', 'Next:')} {formatDueDate(st?.dueDate ?? null, language)}
                        </span>
                        {st && st.lastReviewedAt && (
                          <>
                            <span>
                              {tr('Estab.:', 'Stab.:')} {st.stability.toFixed(1)}d
                            </span>
                            <span>
                              {tr('Lapsos:', 'Lapses:')} {st.lapses}
                            </span>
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
                <div className="text-xs text-[#94A3B8]">
                  {tr('Domínio estimado', 'Estimated mastery')}
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums" style={{ color: mastery.color }}>
                  {mastery.score !== null ? `${mastery.score}%` : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">
                  {getMasteryLabel(mastery.status, language)}
                </div>
                {mastery.childrenScore !== null && mastery.childrenScore !== undefined && (
                  <div className="mt-1 font-mono text-[10px] text-[#94A3B8] tabular-nums">
                    {mastery.directScore !== null && mastery.directScore !== undefined
                      ? tr(
                          `Própria: ${mastery.directScore}% · Abaixo: ${mastery.childrenScore}%`,
                          `Own: ${mastery.directScore}% · Below: ${mastery.childrenScore}%`
                        )
                      : tr(
                          `Média abaixo: ${mastery.childrenScore}%`,
                          `Below avg.: ${mastery.childrenScore}%`
                        )}
                  </div>
                )}
              </div>
              <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-3.5">
                <div className="text-xs text-[#94A3B8]">
                  {tr('Taxa de acerto', 'Accuracy rate')}
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#E6EDF7] tabular-nums">
                  {mastery.accuracy !== null ? `${mastery.accuracy}%` : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  {mastery.directReviewCount}{' '}
                  {mastery.directReviewCount === 1
                    ? tr('avaliação', 'review')
                    : tr('avaliações', 'reviews')}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-surface)] p-3.5">
                <div className="text-xs text-[#94A3B8]">
                  {tr('Confiança da memória', 'Memory confidence')}
                </div>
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
                <div className="text-xs text-[#94A3B8]">
                  {tr('Próxima revisão', 'Next review')}
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-[#E6EDF7] tabular-nums">
                  {formatDueDate(mastery.nextDueAt, language)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                  {tr('Erros recorrentes:', 'Recurring lapses:')} {lapseCount}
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
                    <h3 className="text-xs font-semibold text-[#CBD5E1]">
                      {tr('Influência na nota', 'Score influence')}
                    </h3>
                    {childInfluences.length > 0 && mastery.score !== null && (
                      <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                        {tr('Total:', 'Total:')} {mastery.score}%
                      </span>
                    )}
                  </div>

                  {childInfluences.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      {hasCrossGalaxyChildren
                        ? tr(
                            'Sem subtópicos na mesma galáxia — subtópicos de outra galáxia não entram neste cálculo.',
                            'No subtopics in the same galaxy — subtopics from other galaxies are excluded from this calculation.'
                          )
                        : tr(
                            'Sem subtópicos conectados abaixo nesta galáxia — a nota vem 100% das próprias revisões.',
                            'No subtopics connected below in this galaxy — the score comes 100% from its own reviews.'
                          )}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {includedInfluences.length > 0 && (
                        <div
                          className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-[var(--nexus-bg)]"
                          role="img"
                          aria-label={`${tr('Composição da nota:', 'Score breakdown:')} ${includedInfluences
                            .map(
                              (item) =>
                                `${item.isSelf ? tr('Própria', 'Own') : item.name} +${formatDecimal(item.contribution, language)} ${tr('pontos', 'points')}`
                            )
                            .join(', ')}`}
                        >
                          {includedInfluences.map((item) => (
                            <div
                              key={item.isSelf ? '__self__' : item.nodeId}
                              title={`${item.isSelf ? tr('Própria (revisões diretas)', 'Own (direct reviews)') : item.name}: ${item.score}% × ${tr('peso', 'weight')} ${formatDecimal(item.weightPct, language)}% = +${formatDecimal(item.contribution, language)} pts`}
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
                                      {item.isSelf
                                        ? tr('Própria (revisões diretas)', 'Own (direct reviews)')
                                        : item.name}
                                    </span>
                                    {!item.isSelf && (
                                      <ArrowUpRight className="h-3 w-3 shrink-0 text-[#64748B]" />
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {item.isSelf
                                      ? tr(
                                          `Avaliações deste astro · peso ${formatDecimal(item.weightPct, language)}%`,
                                          `Reviews on this node · weight ${formatDecimal(item.weightPct, language)}%`
                                        )
                                      : `${getNodeTypeLabel(item.nodeType, language)} · ${tr('peso', 'weight')} ${formatDecimal(item.weightPct, language)}%`}
                                  </div>
                                </div>
                              </div>

                              <div className="shrink-0 text-right font-mono tabular-nums">
                                {item.isIncluded ? (
                                  <>
                                    <div className="text-xs font-semibold text-[#E6EDF7]">
                                      +{formatDecimal(item.contribution, language)} pts
                                    </div>
                                    <div className="text-[10px] text-[#94A3B8]">
                                      {item.score}%
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div className="text-[11px] text-[#64748B]">0%</div>
                                    <div className="text-[10px] text-[#64748B]">
                                      {tr('Sem nota', 'No score')}
                                    </div>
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
                          {tr(
                            'Subtópicos de outra galáxia não entram neste cálculo.',
                            'Subtopics from other galaxies are excluded from this calculation.'
                          )}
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
                {tr('Evolução das últimas avaliações', 'Recent review progress')}
              </h3>
              {sortedHistory.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  {tr(
                    'Responda perguntas deste círculo no modo Revisão para acompanhar sua evolução.',
                    'Answer questions for this node in Review mode to track your progress.'
                  )}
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
                          title={`${getRatingLabel(item.rating, language)} · ${formatShortDate(item.reviewedAt, language)}`}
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
                <h3 className="mb-2.5 text-xs font-semibold text-[#CBD5E1]">
                  {tr('Histórico recente', 'Recent history')}
                </h3>
                <ul className="divide-y divide-[var(--nexus-border)]">
                  {sortedHistory.slice(0, 10).map((item) => {
                    const q = questions.find((x) => x.id === item.questionId);
                    return (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="truncate text-[#E6EDF7]">
                            {q?.questionText ?? tr('Pergunta removida', 'Removed question')}
                          </div>
                          <div className="text-[#64748B]">
                            {formatShortDate(item.reviewedAt, language)}
                          </div>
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
                          {getRatingLabel(item.rating, language)}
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
