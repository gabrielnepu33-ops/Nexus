import type {
  KnowledgeNode,
  LearningState,
  NoteAttachment,
  NoteEntry,
  Question,
  ReviewHistoryItem,
  UniverseData,
} from '../types/nexus';

export interface AttachmentRecord {
  id: string;
  nodeId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'file';
  addedAt: string;
  blob: Blob;
}

export interface StorageHealthInfo {
  engine: 'indexeddb' | 'memory';
  usageBytes: number | null;
  quotaBytes: number | null;
  isPersisted: boolean;
  lastSavedAt: string | null;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1).replace('.', ',')} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1).replace('.', ',')} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(1).replace('.', ',')} GB`;
}

/**
 * Converte uma Data URL (usada em backups JSON e legado localStorage) em Blob binário.
 */
export function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    return new Blob([dataUrl], { type: fallbackMime });
  }
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mimeType = mimeMatch ? mimeMatch[1] : fallbackMime;
  const isBase64 = /;base64/i.test(header);

  if (isBase64) {
    const binaryStr = atob(body);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }

  return new Blob([decodeURIComponent(body)], { type: mimeType });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Falha ao converter arquivo local.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Erro de leitura do arquivo.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Remove o campo dataUrl pesado de uma nota antes de gravar no store de metadados.
 */
export function stripNoteAttachmentPayloads(note: NoteEntry): NoteEntry {
  return {
    ...note,
    attachments: note.attachments.map((att) => ({
      ...att,
      dataUrl: '',
    })),
  };
}

export const QUESTION_OWNER_PREFIX = 'q:';

export function makeQuestionAttachmentOwner(questionId: string): string {
  return `${QUESTION_OWNER_PREFIX}${questionId}`;
}

export function isQuestionAttachmentOwner(ownerId: string): boolean {
  return ownerId.startsWith(QUESTION_OWNER_PREFIX);
}

export function extractQuestionIdFromOwner(ownerId: string): string {
  return isQuestionAttachmentOwner(ownerId)
    ? ownerId.slice(QUESTION_OWNER_PREFIX.length)
    : ownerId;
}

export const LIBRARY_OWNER_PREFIX = 'lib:';

export function makeLibraryAttachmentOwner(fileId: string): string {
  return `${LIBRARY_OWNER_PREFIX}${fileId}`;
}

export function isLibraryAttachmentOwner(ownerId: string): boolean {
  return ownerId.startsWith(LIBRARY_OWNER_PREFIX);
}

export function extractLibraryIdFromOwner(ownerId: string): string {
  return isLibraryAttachmentOwner(ownerId)
    ? ownerId.slice(LIBRARY_OWNER_PREFIX.length)
    : ownerId;
}

/**
 * Remove o campo dataUrl das imagens de uma pergunta antes de gravar na store questions.
 */
export function stripQuestionImagePayloads(question: Question): Question {
  if (!question.images || question.images.length === 0) {
    return question;
  }
  return {
    ...question,
    images: question.images.map((img) => ({
      ...img,
      dataUrl: '',
    })),
  };
}

/**
 * Calcula estatísticas de exclusão em cascata de um nó de forma pura e testável.
 */
export function buildNodeDeletionPlan(
  universe: UniverseData,
  nodeId: string
): {
  target: KnowledgeNode | null;
  reparentedChildren: KnowledgeNode[];
  removedConnectionIds: string[];
  removedQuestionIds: string[];
  removedHistoryIds: string[];
  removedAttachmentIds: string[];
} {
  const target = universe.nodes.find((n) => n.id === nodeId) ?? null;
  if (!target) {
    return {
      target: null,
      reparentedChildren: [],
      removedConnectionIds: [],
      removedQuestionIds: [],
      removedHistoryIds: [],
      removedAttachmentIds: [],
    };
  }

  const reparentedChildren = universe.nodes
    .filter((n) => n.parentId === nodeId)
    .map((n) => ({ ...n, parentId: target.parentId }));

  const removedConnectionIds = universe.connections
    .filter((c) => c.sourceNodeId === nodeId || c.targetNodeId === nodeId)
    .map((c) => c.id);

  const removedQuestionIds = universe.questions
    .filter((q) => q.nodeId === nodeId)
    .map((q) => q.id);

  const removedHistoryIds = universe.reviewHistory
    .filter((h) => h.nodeId === nodeId)
    .map((h) => h.id);

  const note = universe.notes[nodeId];
  const noteAttachmentIds = note ? note.attachments.map((a) => a.id) : [];
  const questionImageIds = universe.questions
    .filter((q) => q.nodeId === nodeId)
    .flatMap((q) => (q.images ?? []).map((img) => img.id));
  const removedAttachmentIds = [...noteAttachmentIds, ...questionImageIds];

  return {
    target,
    reparentedChildren,
    removedConnectionIds,
    removedQuestionIds,
    removedHistoryIds,
    removedAttachmentIds,
  };
}

/**
 * Conta exatamente os registros armazenados em todas as tabelas do universo.
 */
export function countUniverseRecords(data: UniverseData): {
  galaxies: number;
  nodes: number;
  connections: number;
  notes: number;
  attachments: number;
  questions: number;
  reviewHistory: number;
  learningStates: number;
} {
  const noteValues = Object.values(data.notes);
  const noteAttachments = noteValues.reduce((sum, n) => sum + (n.attachments?.length ?? 0), 0);
  const libAttachments = data.libraryFiles?.length ?? 0;
  return {
    galaxies: data.galaxies.length,
    nodes: data.nodes.length,
    connections: data.connections.length,
    notes: noteValues.length,
    attachments: noteAttachments + libAttachments,
    questions: data.questions.length,
    reviewHistory: data.reviewHistory.length,
    learningStates: Object.keys(data.learningStates).length,
  };
}

/**
 * Mescla anexos recuperados como Blob URLs nas notas carregadas.
 */
export function hydrateNoteAttachments(
  note: NoteEntry,
  attachments: NoteAttachment[]
): NoteEntry {
  return {
    ...note,
    attachments,
  };
}

export function extractNewReviewRecords(
  question: Question,
  nextState: LearningState,
  historyItem: ReviewHistoryItem
): { questionId: string; state: LearningState; history: ReviewHistoryItem } {
  return {
    questionId: question.id,
    state: nextState,
    history: historyItem,
  };
}
