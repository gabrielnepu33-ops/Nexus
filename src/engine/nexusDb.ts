import type {
  Galaxy,
  KnowledgeConnection,
  KnowledgeNode,
  LearningState,
  NoteAttachment,
  NoteEntry,
  Question,
  ReviewHistoryItem,
  UniverseData,
} from '../types/nexus';
import {
  blobToDataUrl,
  dataUrlToBlob,
  extractQuestionIdFromOwner,
  isLibraryAttachmentOwner,
  isQuestionAttachmentOwner,
  makeLibraryAttachmentOwner,
  makeQuestionAttachmentOwner,
  stripNoteAttachmentPayloads,
  stripQuestionImagePayloads,
  type AttachmentRecord,
  type StorageHealthInfo,
} from './dbUtils';
import { loadUniverse as loadLegacyLocalStorage } from './storage';
import { isNativeDesktop, saveDesktopBackup } from './desktopBridge';
import {
  DEFAULT_APPEARANCE,
  sanitizeAppearanceSettings,
  type AppearanceSettings,
} from './appearance';

const DB_NAME = 'nexus_universe_db';
const DB_VERSION = 1;

const STORES = {
  galaxies: 'galaxies',
  nodes: 'nodes',
  connections: 'connections',
  notes: 'notes',
  attachments: 'attachments',
  questions: 'questions',
  reviewHistory: 'reviewHistory',
  learningStates: 'learningStates',
  meta: 'meta',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;
const activeObjectUrls = new Map<string, string>();

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro no banco de dados local.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transação local falhou.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transação local cancelada.'));
  });
}

export function openNexusDb(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error('IndexedDB indisponível neste navegador.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;

      if (!db.objectStoreNames.contains(STORES.galaxies)) {
        db.createObjectStore(STORES.galaxies, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.nodes)) {
        const store = db.createObjectStore(STORES.nodes, { keyPath: 'id' });
        store.createIndex('by_galaxyId', 'galaxyId', { unique: false });
        store.createIndex('by_parentId', 'parentId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.connections)) {
        const store = db.createObjectStore(STORES.connections, { keyPath: 'id' });
        store.createIndex('by_sourceNodeId', 'sourceNodeId', { unique: false });
        store.createIndex('by_targetNodeId', 'targetNodeId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.notes)) {
        db.createObjectStore(STORES.notes, { keyPath: 'nodeId' });
      }
      if (!db.objectStoreNames.contains(STORES.attachments)) {
        const store = db.createObjectStore(STORES.attachments, { keyPath: 'id' });
        store.createIndex('by_nodeId', 'nodeId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.questions)) {
        const store = db.createObjectStore(STORES.questions, { keyPath: 'id' });
        store.createIndex('by_nodeId', 'nodeId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.reviewHistory)) {
        const store = db.createObjectStore(STORES.reviewHistory, { keyPath: 'id' });
        store.createIndex('by_nodeId', 'nodeId', { unique: false });
        store.createIndex('by_questionId', 'questionId', { unique: false });
        store.createIndex('by_reviewedAt', 'reviewedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.learningStates)) {
        const store = db.createObjectStore(STORES.learningStates, { keyPath: 'questionId' });
        store.createIndex('by_dueDate', 'dueDate', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Não foi possível abrir o banco IndexedDB.'));
    };
  });

  return dbPromise;
}

function revokeAttachmentUrl(attachmentId: string): void {
  const prev = activeObjectUrls.get(attachmentId);
  if (prev) {
    URL.revokeObjectURL(prev);
    activeObjectUrls.delete(attachmentId);
  }
}

export function registerAttachmentObjectUrl(id: string, blob: Blob): string {
  revokeAttachmentUrl(id);
  const url = URL.createObjectURL(blob);
  activeObjectUrls.set(id, url);
  return url;
}

/**
 * Carrega o universo inteiro das stores normalizadas.
 * Anexos binários permanecem como Blobs no disco e recebem Object URLs leves em memória.
 */
export async function loadUniverseFromDb(): Promise<UniverseData | null> {
  const db = await openNexusDb();
  const tx = db.transaction(
    [
      STORES.meta,
      STORES.galaxies,
      STORES.nodes,
      STORES.connections,
      STORES.notes,
      STORES.attachments,
      STORES.questions,
      STORES.reviewHistory,
      STORES.learningStates,
    ],
    'readonly'
  );

  const [
    initializedMeta,
    galaxies,
    nodes,
    connections,
    noteList,
    attachmentRecords,
    questions,
    reviewHistory,
    learningStateList,
  ] = await Promise.all([
    requestToPromise<{ key: string; value: unknown } | undefined>(
      tx.objectStore(STORES.meta).get('initialized')
    ),
    requestToPromise<Galaxy[]>(tx.objectStore(STORES.galaxies).getAll()),
    requestToPromise<KnowledgeNode[]>(tx.objectStore(STORES.nodes).getAll()),
    requestToPromise<KnowledgeConnection[]>(tx.objectStore(STORES.connections).getAll()),
    requestToPromise<NoteEntry[]>(tx.objectStore(STORES.notes).getAll()),
    requestToPromise<AttachmentRecord[]>(tx.objectStore(STORES.attachments).getAll()),
    requestToPromise<Question[]>(tx.objectStore(STORES.questions).getAll()),
    requestToPromise<ReviewHistoryItem[]>(tx.objectStore(STORES.reviewHistory).getAll()),
    requestToPromise<LearningState[]>(tx.objectStore(STORES.learningStates).getAll()),
  ]);

  if (!initializedMeta && galaxies.length === 0 && nodes.length === 0) {
    return null;
  }

  // Separa anexos de notas (nodeId), imagens de perguntas (q:<questionId>) e arquivos da biblioteca (lib:<id>)
  const attachmentsByNode = new Map<string, NoteAttachment[]>();
  const imagesByQuestion = new Map<string, NoteAttachment[]>();
  const libraryFiles: NoteAttachment[] = [];
  for (const rec of attachmentRecords) {
    const objectUrl = registerAttachmentObjectUrl(rec.id, rec.blob);
    const hydrated: NoteAttachment = {
      id: rec.id,
      name: rec.name,
      mimeType: rec.mimeType,
      sizeBytes: rec.sizeBytes,
      kind: rec.kind,
      addedAt: rec.addedAt,
      dataUrl: objectUrl,
    };
    if (isQuestionAttachmentOwner(rec.nodeId)) {
      const qId = extractQuestionIdFromOwner(rec.nodeId);
      const qList = imagesByQuestion.get(qId) ?? [];
      qList.push(hydrated);
      imagesByQuestion.set(qId, qList);
    } else if (isLibraryAttachmentOwner(rec.nodeId)) {
      libraryFiles.push(hydrated);
    } else {
      const list = attachmentsByNode.get(rec.nodeId) ?? [];
      list.push(hydrated);
      attachmentsByNode.set(rec.nodeId, list);
    }
  }

  const hydratedQuestions: Question[] = questions.map((q) => {
    const qImgs = imagesByQuestion.get(q.id);
    if (!qImgs && (!q.images || q.images.length === 0)) return q;
    return {
      ...q,
      images: qImgs ?? [],
    };
  });

  const notes: Record<string, NoteEntry> = {};
  for (const n of noteList) {
    notes[n.nodeId] = {
      ...n,
      attachments: attachmentsByNode.get(n.nodeId) ?? [],
    };
  }

  // Garante que nós que têm anexos mas ainda não têm nota registrada apareçam corretamente
  for (const [nodeId, list] of attachmentsByNode.entries()) {
    if (!notes[nodeId]) {
      notes[nodeId] = {
        id: `note_${nodeId}`,
        nodeId,
        content: '',
        links: [],
        attachments: list,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  const learningStates: Record<string, LearningState> = {};
  for (const st of learningStateList) {
    learningStates[st.questionId] = st;
  }

  return {
    version: 2,
    galaxies,
    nodes,
    connections,
    notes,
    questions: hydratedQuestions,
    reviewHistory,
    learningStates,
    libraryFiles,
  };
}

/**
 * Substitui todo o banco de forma atômica (usado em seed inicial, importação JSON ou restauração).
 */
export async function replaceUniverseInDb(data: UniverseData): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction(
    [
      STORES.galaxies,
      STORES.nodes,
      STORES.connections,
      STORES.notes,
      STORES.attachments,
      STORES.questions,
      STORES.reviewHistory,
      STORES.learningStates,
      STORES.meta,
    ],
    'readwrite'
  );

  tx.objectStore(STORES.galaxies).clear();
  tx.objectStore(STORES.nodes).clear();
  tx.objectStore(STORES.connections).clear();
  tx.objectStore(STORES.notes).clear();
  tx.objectStore(STORES.attachments).clear();
  tx.objectStore(STORES.questions).clear();
  tx.objectStore(STORES.reviewHistory).clear();
  tx.objectStore(STORES.learningStates).clear();

  for (const id of activeObjectUrls.keys()) {
    revokeAttachmentUrl(id);
  }

  for (const g of data.galaxies) tx.objectStore(STORES.galaxies).put(g);
  for (const n of data.nodes) tx.objectStore(STORES.nodes).put(n);
  for (const c of data.connections) tx.objectStore(STORES.connections).put(c);

  for (const note of Object.values(data.notes)) {
    tx.objectStore(STORES.notes).put(stripNoteAttachmentPayloads(note));
    for (const att of note.attachments ?? []) {
      if (att.dataUrl && att.dataUrl.startsWith('data:')) {
        const blob = dataUrlToBlob(att.dataUrl, att.mimeType);
        tx.objectStore(STORES.attachments).put({
          id: att.id,
          nodeId: note.nodeId,
          name: att.name,
          mimeType: att.mimeType,
          sizeBytes: att.sizeBytes || blob.size,
          kind: att.kind,
          addedAt: att.addedAt,
          blob,
        } satisfies AttachmentRecord);
      }
    }
  }

  for (const q of data.questions) {
    tx.objectStore(STORES.questions).put(stripQuestionImagePayloads(q));
    for (const img of q.images ?? []) {
      if (img.dataUrl && img.dataUrl.startsWith('data:')) {
        const blob = dataUrlToBlob(img.dataUrl, img.mimeType);
        tx.objectStore(STORES.attachments).put({
          id: img.id,
          nodeId: makeQuestionAttachmentOwner(q.id),
          name: img.name,
          mimeType: img.mimeType,
          sizeBytes: img.sizeBytes || blob.size,
          kind: 'image',
          addedAt: img.addedAt,
          blob,
        } satisfies AttachmentRecord);
      }
    }
  }
  for (const libFile of data.libraryFiles ?? []) {
    if (libFile.dataUrl && libFile.dataUrl.startsWith('data:')) {
      const blob = dataUrlToBlob(libFile.dataUrl, libFile.mimeType);
      tx.objectStore(STORES.attachments).put({
        id: libFile.id,
        nodeId: makeLibraryAttachmentOwner(libFile.id),
        name: libFile.name,
        mimeType: libFile.mimeType,
        sizeBytes: libFile.sizeBytes || blob.size,
        kind: libFile.kind,
        addedAt: libFile.addedAt,
        blob,
      } satisfies AttachmentRecord);
    }
  }
  for (const h of data.reviewHistory) tx.objectStore(STORES.reviewHistory).put(h);
  for (const st of Object.values(data.learningStates)) {
    tx.objectStore(STORES.learningStates).put(st);
  }

  tx.objectStore(STORES.meta).put({ key: 'initialized', value: true });
  tx.objectStore(STORES.meta).put({ key: 'lastSavedAt', value: new Date().toISOString() });

  await txDone(tx);
}

/**
 * Inicializa o banco: carrega do IndexedDB; se vazio, migra automaticamente do legado localStorage
 * ou grava o universo inicial fornecido.
 */
export async function bootstrapUniverseDb(
  createSeed: () => UniverseData
): Promise<{ data: UniverseData; migratedFromLocalStorage: boolean }> {
  const existing = await loadUniverseFromDb();
  if (existing) {
    return { data: existing, migratedFromLocalStorage: false };
  }

  const legacy = loadLegacyLocalStorage();
  if (legacy) {
    await replaceUniverseInDb(legacy);
    const hydrated = await loadUniverseFromDb();
    return { data: hydrated ?? legacy, migratedFromLocalStorage: true };
  }

  const seed = createSeed();
  await replaceUniverseInDb(seed);
  return { data: seed, migratedFromLocalStorage: false };
}

// === Operações granulares O(1) para alto volume de perguntas e revisões ===

async function stampLastSaved(tx: IDBTransaction): Promise<void> {
  if (tx.objectStoreNames.contains(STORES.meta)) {
    tx.objectStore(STORES.meta).put({ key: 'lastSavedAt', value: new Date().toISOString() });
  }
}

export async function dbPutGalaxy(galaxy: Galaxy): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.galaxies, STORES.meta], 'readwrite');
  tx.objectStore(STORES.galaxies).put(galaxy);
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbPutNode(node: KnowledgeNode): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.nodes, STORES.meta], 'readwrite');
  tx.objectStore(STORES.nodes).put(node);
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbPutNodes(nodes: KnowledgeNode[]): Promise<void> {
  if (nodes.length === 0) return;
  const db = await openNexusDb();
  const tx = db.transaction([STORES.nodes, STORES.meta], 'readwrite');
  const store = tx.objectStore(STORES.nodes);
  for (const node of nodes) {
    store.put(node);
  }
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbDeleteNodeCascade(params: {
  nodeId: string;
  reparentedChildren: KnowledgeNode[];
  removedConnectionIds: string[];
  removedQuestionIds: string[];
  removedHistoryIds: string[];
  removedAttachmentIds: string[];
}): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction(
    [
      STORES.nodes,
      STORES.connections,
      STORES.notes,
      STORES.attachments,
      STORES.questions,
      STORES.learningStates,
      STORES.reviewHistory,
      STORES.meta,
    ],
    'readwrite'
  );

  tx.objectStore(STORES.nodes).delete(params.nodeId);
  for (const child of params.reparentedChildren) {
    tx.objectStore(STORES.nodes).put(child);
  }
  for (const cid of params.removedConnectionIds) {
    tx.objectStore(STORES.connections).delete(cid);
  }
  tx.objectStore(STORES.notes).delete(params.nodeId);
  for (const aid of params.removedAttachmentIds) {
    tx.objectStore(STORES.attachments).delete(aid);
    revokeAttachmentUrl(aid);
  }
  for (const qid of params.removedQuestionIds) {
    tx.objectStore(STORES.questions).delete(qid);
    tx.objectStore(STORES.learningStates).delete(qid);
  }
  for (const hid of params.removedHistoryIds) {
    tx.objectStore(STORES.reviewHistory).delete(hid);
  }

  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbPutConnection(conn: KnowledgeConnection): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.connections, STORES.meta], 'readwrite');
  tx.objectStore(STORES.connections).put(conn);
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbDeleteConnection(connectionId: string): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.connections, STORES.meta], 'readwrite');
  tx.objectStore(STORES.connections).delete(connectionId);
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbPutNoteMetadata(note: NoteEntry): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.notes, STORES.meta], 'readwrite');
  tx.objectStore(STORES.notes).put(stripNoteAttachmentPayloads(note));
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbPutAttachment(record: AttachmentRecord): Promise<string> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.attachments, STORES.meta], 'readwrite');
  tx.objectStore(STORES.attachments).put(record);
  await stampLastSaved(tx);
  await txDone(tx);
  return registerAttachmentObjectUrl(record.id, record.blob);
}

export async function dbDeleteAttachment(attachmentId: string): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.attachments, STORES.meta], 'readwrite');
  tx.objectStore(STORES.attachments).delete(attachmentId);
  await stampLastSaved(tx);
  await txDone(tx);
  revokeAttachmentUrl(attachmentId);
}

/**
 * Move o dono de um anexo já salvo no IndexedDB para a Biblioteca (lib:<id>)
 * sem duplicar o Blob em disco.
 */
export async function dbPromoteAttachmentToLibrary(attachmentId: string): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.attachments, STORES.meta], 'readwrite');
  const store = tx.objectStore(STORES.attachments);
  const existing = await requestToPromise<AttachmentRecord | undefined>(store.get(attachmentId));
  if (existing) {
    store.put({
      ...existing,
      nodeId: makeLibraryAttachmentOwner(attachmentId),
    } satisfies AttachmentRecord);
  }
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbPutQuestion(question: Question): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.questions, STORES.meta], 'readwrite');
  tx.objectStore(STORES.questions).put(stripQuestionImagePayloads(question));
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbDeleteQuestion(questionId: string, removedImageIds: string[] = []): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction(
    [STORES.questions, STORES.learningStates, STORES.attachments, STORES.meta],
    'readwrite'
  );
  tx.objectStore(STORES.questions).delete(questionId);
  tx.objectStore(STORES.learningStates).delete(questionId);
  for (const imgId of removedImageIds) {
    tx.objectStore(STORES.attachments).delete(imgId);
    revokeAttachmentUrl(imgId);
  }
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbRecordReview(
  state: LearningState,
  historyItem: ReviewHistoryItem
): Promise<void> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.learningStates, STORES.reviewHistory, STORES.meta], 'readwrite');
  tx.objectStore(STORES.learningStates).put(state);
  tx.objectStore(STORES.reviewHistory).put(historyItem);
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbPutLearningStates(states: LearningState[]): Promise<void> {
  if (states.length === 0) return;
  const db = await openNexusDb();
  const tx = db.transaction([STORES.learningStates, STORES.meta], 'readwrite');
  const store = tx.objectStore(STORES.learningStates);
  for (const state of states) {
    store.put(state);
  }
  await stampLastSaved(tx);
  await txDone(tx);
}

export async function dbDeleteLearningStates(questionIds: string[]): Promise<void> {
  if (questionIds.length === 0) return;
  const db = await openNexusDb();
  const tx = db.transaction([STORES.learningStates, STORES.meta], 'readwrite');
  const store = tx.objectStore(STORES.learningStates);
  for (const id of questionIds) {
    store.delete(id);
  }
  await stampLastSaved(tx);
  await txDone(tx);
}

/**
 * Monta um backup completo portável (convertendo Blobs em Data URLs apenas na hora de exportar).
 */
export async function buildPortableExport(current: UniverseData): Promise<UniverseData> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.attachments], 'readonly');
  const records = await requestToPromise<AttachmentRecord[]>(tx.objectStore(STORES.attachments).getAll());
  const byNode = new Map<string, NoteAttachment[]>();
  const byQuestion = new Map<string, NoteAttachment[]>();
  const libraryFiles: NoteAttachment[] = [];

  for (const rec of records) {
    const dataUrl = await blobToDataUrl(rec.blob);
    const attachment: NoteAttachment = {
      id: rec.id,
      name: rec.name,
      mimeType: rec.mimeType,
      sizeBytes: rec.sizeBytes,
      kind: rec.kind,
      addedAt: rec.addedAt,
      dataUrl,
    };
    if (isQuestionAttachmentOwner(rec.nodeId)) {
      const qId = extractQuestionIdFromOwner(rec.nodeId);
      const qList = byQuestion.get(qId) ?? [];
      qList.push(attachment);
      byQuestion.set(qId, qList);
    } else if (isLibraryAttachmentOwner(rec.nodeId)) {
      libraryFiles.push(attachment);
    } else {
      const list = byNode.get(rec.nodeId) ?? [];
      list.push(attachment);
      byNode.set(rec.nodeId, list);
    }
  }

  const notes: Record<string, NoteEntry> = {};
  for (const [nodeId, note] of Object.entries(current.notes)) {
    notes[nodeId] = {
      ...note,
      attachments: byNode.get(nodeId) ?? note.attachments,
    };
  }

  const questions: Question[] = current.questions.map((q) => {
    const qImgs = byQuestion.get(q.id);
    if (!qImgs) return q;
    return { ...q, images: qImgs };
  });

  return {
    ...current,
    version: 2,
    notes,
    questions,
    libraryFiles,
  };
}

export async function getStorageHealth(): Promise<StorageHealthInfo> {
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let isPersisted = false;
  let lastSavedAt: string | null = null;

  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? null;
      quotaBytes = est.quota ?? null;
    }
    if (navigator.storage?.persisted) {
      isPersisted = await navigator.storage.persisted();
    }
    if (isIndexedDbAvailable()) {
      const db = await openNexusDb();
      const tx = db.transaction([STORES.meta], 'readonly');
      const meta = await requestToPromise<{ key: string; value: string } | undefined>(
        tx.objectStore(STORES.meta).get('lastSavedAt')
      );
      lastSavedAt = meta?.value ?? null;
    }
  } catch {
    // ignora se API não for suportada pelo navegador
  }

  return {
    engine: isIndexedDbAvailable() ? 'indexeddb' : 'memory',
    usageBytes,
    quotaBytes,
    isPersisted,
    lastSavedAt,
  };
}

export async function requestPersistentLocalStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignora erro de permissão
  }
  return false;
}

/**
 * Salva diretamente em um arquivo escolhido no computador (Chrome/Edge/Brave)
 * ou faz download padrão nos demais navegadores.
 */
export async function saveUniverseToComputerFile(data: UniverseData): Promise<'saved_picker' | 'downloaded' | 'cancelled'> {
  const portable = await buildPortableExport(data);
  const jsonText = JSON.stringify(portable, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  const suggestedName = `nexus-universo-${stamp}.json`;

  if (isNativeDesktop()) {
    const res = await saveDesktopBackup(suggestedName, jsonText);
    if (res?.status === 'saved') return 'saved_picker';
    if (res?.status === 'cancelled') return 'cancelled';
    throw new Error(res?.error || 'Falha ao salvar arquivo no computador.');
  }

  const w = window as unknown as {
    showSaveFilePicker?: (opts: unknown) => Promise<{
      createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };

  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName,
        types: [{ description: 'Banco de dados NEXUS (JSON)', accept: { 'application/json': ['.json'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(jsonText);
      await writable.close();
      return 'saved_picker';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return 'cancelled';
    }
  }

  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = suggestedName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return 'downloaded';
}

// === Personalização e plano de fundo local (IndexedDB sem limite de 5 MB) ===

const APPEARANCE_META_KEY = 'appearance';
const BG_BLOB_META_KEY = 'appearance_bg_blob';
let activeBgObjectUrl: string | null = null;

function revokeBgObjectUrl(): void {
  if (activeBgObjectUrl) {
    URL.revokeObjectURL(activeBgObjectUrl);
    activeBgObjectUrl = null;
  }
}

export async function dbLoadAppearance(): Promise<AppearanceSettings> {
  if (!isIndexedDbAvailable()) return { ...DEFAULT_APPEARANCE };
  const db = await openNexusDb();
  const tx = db.transaction([STORES.meta], 'readonly');
  const [settingsRec, bgRec] = await Promise.all([
    requestToPromise<{ key: string; value: unknown } | undefined>(
      tx.objectStore(STORES.meta).get(APPEARANCE_META_KEY)
    ),
    requestToPromise<{ key: string; blob?: Blob; name?: string } | undefined>(
      tx.objectStore(STORES.meta).get(BG_BLOB_META_KEY)
    ),
  ]);

  const sanitized = sanitizeAppearanceSettings(settingsRec?.value);
  revokeBgObjectUrl();
  if (bgRec?.blob instanceof Blob) {
    activeBgObjectUrl = URL.createObjectURL(bgRec.blob);
    sanitized.bgImageUrl = activeBgObjectUrl;
    sanitized.bgImageName = bgRec.name ?? sanitized.bgImageName ?? 'imagem-de-fundo';
  } else {
    sanitized.bgImageUrl = null;
  }
  return sanitized;
}

export async function dbSaveAppearanceSettings(settings: AppearanceSettings): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openNexusDb();
  const tx = db.transaction([STORES.meta], 'readwrite');
  const toStore = {
    ...settings,
    bgImageUrl: null, // URL de objeto é efêmera; o Blob fica salvo em BG_BLOB_META_KEY
  };
  tx.objectStore(STORES.meta).put({ key: APPEARANCE_META_KEY, value: toStore });
  await txDone(tx);
}

export async function dbSaveBackgroundImage(blob: Blob, name: string): Promise<string> {
  const db = await openNexusDb();
  const tx = db.transaction([STORES.meta], 'readwrite');
  tx.objectStore(STORES.meta).put({ key: BG_BLOB_META_KEY, blob, name });
  await txDone(tx);
  revokeBgObjectUrl();
  activeBgObjectUrl = URL.createObjectURL(blob);
  return activeBgObjectUrl;
}

export async function dbClearBackgroundImage(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openNexusDb();
  const tx = db.transaction([STORES.meta], 'readwrite');
  tx.objectStore(STORES.meta).delete(BG_BLOB_META_KEY);
  await txDone(tx);
  revokeBgObjectUrl();
}

export interface PortableAppearanceExport {
  settings: AppearanceSettings;
  bgImageDataUrl: string | null;
  bgImageMimeType: string | null;
}

/**
 * Empacota todas as preferências visuais (tema, skins, pacotes de imagens customizadas, fonte,
 * plano semanal, idioma e imagem de fundo armazenada como Blob) para backup/sincronização completa.
 */
export async function buildPortableAppearance(
  current: AppearanceSettings
): Promise<PortableAppearanceExport> {
  let bgImageDataUrl: string | null = null;
  let bgImageMimeType: string | null = null;

  if (isIndexedDbAvailable()) {
    try {
      const db = await openNexusDb();
      const tx = db.transaction([STORES.meta], 'readonly');
      const bgRec = await requestToPromise<{ key: string; blob?: Blob; name?: string } | undefined>(
        tx.objectStore(STORES.meta).get(BG_BLOB_META_KEY)
      );
      if (bgRec?.blob instanceof Blob) {
        bgImageDataUrl = await blobToDataUrl(bgRec.blob);
        bgImageMimeType = bgRec.blob.type || 'image/png';
      }
    } catch {
      // Continua mesmo sem blob de fundo
    }
  }

  return {
    settings: {
      ...current,
      bgImageUrl: null,
    },
    bgImageDataUrl,
    bgImageMimeType,
  };
}

/**
 * Restaura as configurações visuais e a imagem de fundo (Blob) a partir de um backup portável.
 */
export async function applyPortableAppearance(
  payload: PortableAppearanceExport
): Promise<AppearanceSettings> {
  const sanitized = sanitizeAppearanceSettings(payload.settings);
  if (payload.bgImageDataUrl && payload.bgImageDataUrl.startsWith('data:')) {
    const blob = dataUrlToBlob(
      payload.bgImageDataUrl,
      payload.bgImageMimeType ?? 'image/png'
    );
    const name = sanitized.bgImageName ?? 'imagem-de-fundo';
    const objUrl = await dbSaveBackgroundImage(blob, name);
    sanitized.bgImageUrl = objUrl;
    sanitized.bgImageName = name;
  } else {
    await dbClearBackgroundImage();
    sanitized.bgImageUrl = null;
    sanitized.bgImageName = null;
  }
  await dbSaveAppearanceSettings(sanitized);
  return sanitized;
}


