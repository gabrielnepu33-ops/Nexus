import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveScreen,
  CameraState,
  ConnectionType,
  KnowledgeNode,
  MasteryStatus,
  NodeType,
  NoteEntry,
  PanelTab,
  Question,
  ReviewRating,
  UniverseData,
} from './types/nexus';
import { createSeedUniverse } from './data/seedUniverse';
import {
  computeAllNodeMasteries,
  computeGalaxyMasteries,
} from './engine/mastery';
import { isQuestionDue, scheduleReview } from './engine/fsrs';
import {
  computeFitCamera,
  computeNewNodePosition,
} from './engine/universeLayout';
import {
  getRecommendedFocusZoom,
  MAX_UNIVERSE_ZOOM,
  MIN_UNIVERSE_ZOOM,
} from './engine/semanticZoom';
import {
  createId,
  validateUniverseData,
} from './engine/storage';
import {
  bootstrapUniverseDb,
  dbClearBackgroundImage,
  dbDeleteAttachment,
  dbDeleteConnection,
  dbDeleteNodeCascade,
  dbDeleteQuestion,
  dbLoadAppearance,
  dbPutAttachment,
  dbPutConnection,
  dbPutGalaxy,
  dbPutNode,
  dbPutNoteMetadata,
  dbPutQuestion,
  dbRecordReview,
  dbSaveAppearanceSettings,
  dbSaveBackgroundImage,
  getStorageHealth,
  replaceUniverseInDb,
  requestPersistentLocalStorage,
  saveUniverseToComputerFile,
} from './engine/nexusDb';
import {
  applyThemeCssVariables,
  DEFAULT_APPEARANCE,
  type AppearanceSettings,
} from './engine/appearance';
import {
  buildNodeDeletionPlan,
  makeQuestionAttachmentOwner,
  stripNoteAttachmentPayloads,
  type StorageHealthInfo,
} from './engine/dbUtils';
import {
  getDesktopInfo,
  openDesktopBackup,
  revealDesktopDataFolder,
  writeDesktopSnapshot,
  type DesktopInfo,
} from './engine/desktopBridge';
import { TopBar } from './components/TopBar';
import { UniverseCanvas } from './components/UniverseCanvas';
import { UniverseHud } from './components/UniverseHud';
import { KnowledgePanel } from './components/KnowledgePanel';
import { ReviewScreen } from './components/ReviewScreen';
import { DiagnosticsScreen } from './components/DiagnosticsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { CreateGalaxyModal, CreateNodeModal } from './components/Modals';

export default function App() {
  const [universe, setUniverse] = useState<UniverseData>(() => createSeedUniverse());
  const [dbReady, setDbReady] = useState(false);
  const [storageHealth, setStorageHealth] = useState<StorageHealthInfo | null>(null);
  const [desktopInfo, setDesktopInfo] = useState<DesktopInfo | null>(null);
  const [appearance, setAppearance] = useState<AppearanceSettings>(DEFAULT_APPEARANCE);

  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('universe');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState<PanelTab>('overview');
  const [focusedGalaxyId, setFocusedGalaxyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<MasteryStatus | 'all'>('all');
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [reviewFocusNodeId, setReviewFocusNodeId] = useState<string | null>(null);

  const [showCreateGalaxy, setShowCreateGalaxy] = useState(false);
  const [createNodeConfig, setCreateNodeConfig] = useState<{
    open: boolean;
    galaxyId?: string | null;
    parentId?: string | null;
    position?: { x: number; y: number } | null;
  }>({ open: false });

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [zoomReadout, setZoomReadout] = useState<number>(0.82);
  const currentCameraRef = useRef<CameraState>({ x: 0, y: 70, zoom: 0.82 });
  const cameraSeqRef = useRef(0);
  const [targetCamera, setTargetCamera] = useState<{ camera: CameraState; seq: number } | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshStorageHealth = useCallback(async () => {
    const info = await getStorageHealth();
    setStorageHealth(info);
  }, []);

  // Carregamento inicial do banco IndexedDB com migração automática do localStorage antigo
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [{ data, migratedFromLocalStorage }, loadedAppearance] = await Promise.all([
          bootstrapUniverseDb(createSeedUniverse),
          dbLoadAppearance(),
        ]);
        if (!active) return;
        setUniverse(data);
        setAppearance(loadedAppearance);
        const fit = computeFitCamera(
          data.nodes,
          window.innerWidth,
          window.innerHeight - 56,
          110,
          data.galaxies
        );
        cameraSeqRef.current += 1;
        currentCameraRef.current = fit;
        setZoomReadout(fit.zoom);
        setTargetCamera({ camera: fit, seq: cameraSeqRef.current });
        setDbReady(true);
        await refreshStorageHealth();
        if (migratedFromLocalStorage) {
          notify('Seus dados foram migrados automaticamente para o banco local (IndexedDB).');
        }
      } catch {
        if (!active) return;
        setDbReady(true);
        notify('Não foi possível abrir o IndexedDB; usando sessão temporária em memória.');
      }
    })();
    return () => {
      active = false;
    };
  }, [notify, refreshStorageHealth]);

  // Detecta shell desktop nativo (Electron) sem afetar o modo navegador
  useEffect(() => {
    let active = true;
    void getDesktopInfo().then((info) => {
      if (active && info) setDesktopInfo(info);
    });
    return () => {
      active = false;
    };
  }, []);

  // Grava snapshot JSON leve e atômico na pasta de dados do aplicativo desktop
  useEffect(() => {
    if (!desktopInfo || !dbReady) return;
    const timer = window.setTimeout(() => {
      const sanitizedNotes = Object.fromEntries(
        Object.entries(universe.notes).map(([nodeId, note]) => [
          nodeId,
          stripNoteAttachmentPayloads(note),
        ])
      );
      const snapshot: UniverseData = {
        ...universe,
        notes: sanitizedNotes,
      };
      void writeDesktopSnapshot(JSON.stringify(snapshot));
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [desktopInfo, dbReady, universe]);

  // Sincroniza paleta e cores escolhidas com as variáveis CSS globais
  useEffect(() => {
    applyThemeCssVariables(appearance);
  }, [appearance]);

  // Atualiza métricas de espaço ao abrir Diagnóstico
  useEffect(() => {
    if (activeScreen === 'diagnostics' && dbReady) {
      void refreshStorageHealth();
    }
  }, [activeScreen, dbReady, refreshStorageHealth]);

  // Cálculo derivado de domínio e FSRS
  const masteries = useMemo(
    () =>
      computeAllNodeMasteries(
        universe.nodes,
        universe.questions,
        universe.reviewHistory,
        universe.learningStates
      ),
    [universe.nodes, universe.questions, universe.reviewHistory, universe.learningStates]
  );

  const galaxySummaries = useMemo(
    () => computeGalaxyMasteries(universe.galaxies, universe.nodes, masteries),
    [universe.galaxies, universe.nodes, masteries]
  );

  const totalDueCount = useMemo(
    () => universe.questions.filter((q) => isQuestionDue(universe.learningStates[q.id])).length,
    [universe.questions, universe.learningStates]
  );

  const overallScore = useMemo(() => {
    const evaluated = Object.values(masteries).filter((m) => m.score !== null);
    if (evaluated.length === 0) return 0;
    return Math.round(evaluated.reduce((sum, m) => sum + (m.score ?? 0), 0) / evaluated.length);
  }, [masteries]);

  const animateCameraTo = useCallback((camera: CameraState) => {
    cameraSeqRef.current += 1;
    currentCameraRef.current = camera;
    setZoomReadout(camera.zoom);
    setTargetCamera({ camera, seq: cameraSeqRef.current });
  }, []);

  const handleFitAll = useCallback(() => {
    setFocusedGalaxyId(null);
    const fit = computeFitCamera(
      universe.nodes,
      window.innerWidth,
      window.innerHeight - 56,
      110,
      universe.galaxies
    );
    animateCameraTo(fit);
  }, [universe.nodes, universe.galaxies, animateCameraTo]);

  const handleFocusGalaxy = useCallback(
    (galaxyId: string | null) => {
      setFocusedGalaxyId(galaxyId);
      setActiveScreen('universe');
      if (!galaxyId) {
        handleFitAll();
        return;
      }
      const members = universe.nodes.filter((n) => n.galaxyId === galaxyId);
      if (members.length === 0) {
        const g = universe.galaxies.find((x) => x.id === galaxyId);
        if (g) animateCameraTo({ x: g.centerX, y: g.centerY, zoom: 0.9 });
        return;
      }
      const fit = computeFitCamera(members, window.innerWidth, window.innerHeight - 56, 150);
      animateCameraTo(fit);
    },
    [universe.nodes, universe.galaxies, animateCameraTo, handleFitAll]
  );

  const handleLocateNode = useCallback(
    (nodeId: string) => {
      const node = universe.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      setActiveScreen('universe');
      setSelectedNodeId(nodeId);
      setFocusedGalaxyId(null);
      const panelOffsetX = window.innerWidth >= 640 ? 150 : 0;
      const minFocusZoom = getRecommendedFocusZoom(node.nodeType, appearance.semanticZoom);
      const nextZoom = Math.max(currentCameraRef.current.zoom, minFocusZoom);
      animateCameraTo({
        x: node.positionX + panelOffsetX / nextZoom,
        y: node.positionY,
        zoom: nextZoom,
      });
    },
    [universe.nodes, appearance.semanticZoom, animateCameraTo]
  );

  const handleCreateGalaxy = (input: { name: string; description: string; color: string }) => {
    const count = universe.galaxies.length;
    const angle = count * 1.9 + 0.5;
    const radius = 520 + Math.floor(count / 4) * 260;
    const centerX = Math.round(Math.cos(angle) * radius);
    const centerY = Math.round(Math.sin(angle) * radius);

    const newGalaxy = {
      id: createId('gal'),
      name: input.name,
      description: input.description,
      color: input.color,
      centerX,
      centerY,
      createdAt: new Date().toISOString(),
    };

    setUniverse((prev) => ({
      ...prev,
      galaxies: [...prev.galaxies, newGalaxy],
    }));
    void dbPutGalaxy(newGalaxy);
    setActiveScreen('universe');
    animateCameraTo({ x: centerX, y: centerY, zoom: 0.85 });
    notify(`Galáxia "${input.name}" criada.`);
  };

  const handleCreateNode = (input: {
    name: string;
    description: string;
    galaxyId: string;
    parentId: string | null;
    nodeType: NodeType;
    category: string;
    tags: string[];
    positionX?: number;
    positionY?: number;
  }) => {
    const galaxy = universe.galaxies.find((g) => g.id === input.galaxyId);
    if (!galaxy) return;
    const parentNode = input.parentId
      ? universe.nodes.find((n) => n.id === input.parentId) ?? null
      : null;

    const autoPos = computeNewNodePosition(galaxy, parentNode, universe.nodes, input.nodeType);
    const posX = input.positionX ?? autoPos.x;
    const posY = input.positionY ?? autoPos.y;
    const nowIso = new Date().toISOString();

    const newNode: KnowledgeNode = {
      id: createId('n'),
      galaxyId: input.galaxyId,
      parentId: input.parentId,
      name: input.name,
      description: input.description,
      nodeType: input.nodeType,
      category: input.category,
      tags: input.tags,
      positionX: posX,
      positionY: posY,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setUniverse((prev) => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
    }));
    void dbPutNode(newNode);
    setActiveScreen('universe');
    setSelectedNodeId(newNode.id);
    setPanelTab('overview');
    const panelOffsetX = window.innerWidth >= 640 ? 150 : 0;
    const nextZoom = Math.max(currentCameraRef.current.zoom, 0.95);
    animateCameraTo({
      x: posX + panelOffsetX / nextZoom,
      y: posY,
      zoom: nextZoom,
    });
    notify(`Círculo "${input.name}" adicionado.`);
  };

  const handleMoveNode = useCallback((nodeId: string, x: number, y: number) => {
    const nowIso = new Date().toISOString();
    setUniverse((prev) => {
      const nextNodes = prev.nodes.map((n) => {
        if (n.id !== nodeId) return n;
        const updated = { ...n, positionX: x, positionY: y, updatedAt: nowIso };
        void dbPutNode(updated);
        return updated;
      });
      return { ...prev, nodes: nextNodes };
    });
  }, []);

  const handleUpdateNode = (nodeId: string, patch: Partial<KnowledgeNode>) => {
    const nowIso = new Date().toISOString();
    setUniverse((prev) => {
      const nextNodes = prev.nodes.map((n) => {
        if (n.id !== nodeId) return n;
        const updated = { ...n, ...patch, updatedAt: nowIso };
        void dbPutNode(updated);
        return updated;
      });
      return { ...prev, nodes: nextNodes };
    });
  };

  const handleDeleteNode = (nodeId: string) => {
    const plan = buildNodeDeletionPlan(universe, nodeId);
    if (!plan.target) return;
    const removedConnSet = new Set(plan.removedConnectionIds);
    const removedQSet = new Set(plan.removedQuestionIds);
    const targetParentId = plan.target.parentId;
    const targetName = plan.target.name;

    setUniverse((prev) => {
      const nextNodes = prev.nodes
        .filter((n) => n.id !== nodeId)
        .map((n) => (n.parentId === nodeId ? { ...n, parentId: targetParentId } : n));
      const nextConnections = prev.connections.filter((c) => !removedConnSet.has(c.id));
      const nextNotes = { ...prev.notes };
      delete nextNotes[nodeId];
      const nextQuestions = prev.questions.filter((q) => !removedQSet.has(q.id));
      const nextLearningStates = Object.fromEntries(
        Object.entries(prev.learningStates).filter(([k]) => !removedQSet.has(k))
      );
      const nextHistory = prev.reviewHistory.filter((h) => h.nodeId !== nodeId);
      return {
        ...prev,
        nodes: nextNodes,
        connections: nextConnections,
        notes: nextNotes,
        questions: nextQuestions,
        learningStates: nextLearningStates,
        reviewHistory: nextHistory,
      };
    });

    void dbDeleteNodeCascade({
      nodeId,
      reparentedChildren: plan.reparentedChildren,
      removedConnectionIds: plan.removedConnectionIds,
      removedQuestionIds: plan.removedQuestionIds,
      removedHistoryIds: plan.removedHistoryIds,
      removedAttachmentIds: plan.removedAttachmentIds,
    });

    setSelectedNodeId(null);
    notify(`Círculo "${targetName}" removido.`);
  };

  const handleAddConnection = (
    sourceId: string,
    targetId: string,
    connectionType: ConnectionType,
    label?: string
  ) => {
    if (sourceId === targetId) return;
    const exists = universe.connections.some(
      (c) =>
        (c.sourceNodeId === sourceId && c.targetNodeId === targetId) ||
        (c.sourceNodeId === targetId && c.targetNodeId === sourceId)
    );
    if (exists) {
      notify('Estes dois círculos já estão conectados.');
      return;
    }
    const newConn = {
      id: createId('conn'),
      sourceNodeId: sourceId,
      targetNodeId: targetId,
      connectionType,
      label,
    };
    setUniverse((prev) => ({
      ...prev,
      connections: [...prev.connections, newConn],
    }));
    void dbPutConnection(newConn);
    notify('Conexão criada entre os círculos.');
  };

  const handleCanvasConnect = useCallback(
    (_srcId: string, clickedId: string) => {
      if (!connectSourceId) {
        setConnectSourceId(clickedId);
        return;
      }
      if (connectSourceId === clickedId) {
        setConnectSourceId(null);
        return;
      }
      handleAddConnection(connectSourceId, clickedId, 'related');
      setConnectSourceId(null);
      setConnectMode(false);
    },
    [connectSourceId, universe.connections]
  );

  const handleDeleteConnection = (connectionId: string) => {
    setUniverse((prev) => ({
      ...prev,
      connections: prev.connections.filter((c) => c.id !== connectionId),
    }));
    void dbDeleteConnection(connectionId);
  };

  const handleSaveNote = (nodeId: string, entry: NoteEntry) => {
    setUniverse((prev) => ({
      ...prev,
      notes: {
        ...prev.notes,
        [nodeId]: entry,
      },
    }));
    void dbPutNoteMetadata(entry);
  };

  const handleAddAttachmentBlob = async (nodeId: string, file: File, kind: 'image' | 'file') => {
    const attId = createId('att');
    const addedAt = new Date().toISOString();
    try {
      const objectUrl = await dbPutAttachment({
        id: attId,
        nodeId,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        kind,
        addedAt,
        blob: file,
      });

      setUniverse((prev) => {
        const currentNote = prev.notes[nodeId] ?? {
          id: createId('note'),
          nodeId,
          content: '',
          links: [],
          attachments: [],
          updatedAt: addedAt,
        };
        const updatedNote: NoteEntry = {
          ...currentNote,
          attachments: [
            ...currentNote.attachments,
            {
              id: attId,
              name: file.name,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              dataUrl: objectUrl,
              kind,
              addedAt,
            },
          ],
          updatedAt: addedAt,
        };
        void dbPutNoteMetadata(updatedNote);
        return {
          ...prev,
          notes: { ...prev.notes, [nodeId]: updatedNote },
        };
      });
      void refreshStorageHealth();
      notify(`Anexo "${file.name}" salvo localmente.`);
    } catch {
      notify('Erro ao salvar o anexo no banco local.');
    }
  };

  const handleDeleteAttachment = (nodeId: string, attachmentId: string) => {
    setUniverse((prev) => {
      const currentNote = prev.notes[nodeId];
      if (!currentNote) return prev;
      const updatedNote: NoteEntry = {
        ...currentNote,
        attachments: currentNote.attachments.filter((a) => a.id !== attachmentId),
        updatedAt: new Date().toISOString(),
      };
      void dbPutNoteMetadata(updatedNote);
      return {
        ...prev,
        notes: { ...prev.notes, [nodeId]: updatedNote },
      };
    });
    void dbDeleteAttachment(attachmentId);
    void refreshStorageHealth();
  };

  const storeQuestionImages = async (questionId: string, files: File[]) => {
    const addedAt = new Date().toISOString();
    const hydrated: Array<{
      id: string;
      name: string;
      mimeType: string;
      sizeBytes: number;
      dataUrl: string;
      kind: 'image';
      addedAt: string;
    }> = [];
    for (const file of files) {
      const imgId = createId('qimg');
      const objectUrl = await dbPutAttachment({
        id: imgId,
        nodeId: makeQuestionAttachmentOwner(questionId),
        name: file.name,
        mimeType: file.type || 'image/png',
        sizeBytes: file.size,
        kind: 'image',
        addedAt,
        blob: file,
      });
      hydrated.push({
        id: imgId,
        name: file.name,
        mimeType: file.type || 'image/png',
        sizeBytes: file.size,
        dataUrl: objectUrl,
        kind: 'image',
        addedAt,
      });
    }
    return hydrated;
  };

  const handleCreateQuestion = async (question: Question, imageFiles: File[] = []) => {
    try {
      const uploadedImages = imageFiles.length > 0 ? await storeQuestionImages(question.id, imageFiles) : [];
      const fullQuestion: Question =
        uploadedImages.length > 0 ? { ...question, images: uploadedImages } : question;
      setUniverse((prev) => ({
        ...prev,
        questions: [...prev.questions, fullQuestion],
      }));
      await dbPutQuestion(fullQuestion);
      if (uploadedImages.length > 0) void refreshStorageHealth();
      notify(
        uploadedImages.length > 0
          ? 'Pergunta e imagem salvas no banco local.'
          : 'Pergunta adicionada ao tópico.'
      );
    } catch {
      notify('Erro ao salvar a pergunta e suas imagens.');
    }
  };

  const handleUpdateQuestion = async (
    questionId: string,
    patch: Partial<Question>,
    newImageFiles: File[] = [],
    removedImageIds: string[] = []
  ) => {
    try {
      const uploadedImages =
        newImageFiles.length > 0 ? await storeQuestionImages(questionId, newImageFiles) : [];
      const currentQ = universe.questions.find((q) => q.id === questionId);
      if (!currentQ) return;
      const baseImages = patch.images ?? currentQ.images ?? [];
      const removedSet = new Set(removedImageIds);
      const mergedImages = [
        ...baseImages.filter((img) => !removedSet.has(img.id)),
        ...uploadedImages,
      ];
      const updatedQuestion: Question = {
        ...currentQ,
        ...patch,
        images: mergedImages.length > 0 ? mergedImages : undefined,
      };
      setUniverse((prev) => ({
        ...prev,
        questions: prev.questions.map((q) => (q.id === questionId ? updatedQuestion : q)),
      }));
      await dbPutQuestion(updatedQuestion);
      for (const remId of removedImageIds) {
        void dbDeleteAttachment(remId);
      }
      if (uploadedImages.length > 0 || removedImageIds.length > 0) {
        void refreshStorageHealth();
      }
      notify('Pergunta atualizada.');
    } catch {
      notify('Erro ao atualizar as imagens da pergunta.');
    }
  };

  const handleDeleteQuestion = (questionId: string) => {
    const targetQ = universe.questions.find((q) => q.id === questionId);
    const removedImageIds = (targetQ?.images ?? []).map((img) => img.id);
    setUniverse((prev) => {
      const nextStates = { ...prev.learningStates };
      delete nextStates[questionId];
      return {
        ...prev,
        questions: prev.questions.filter((q) => q.id !== questionId),
        learningStates: nextStates,
      };
    });
    void dbDeleteQuestion(questionId, removedImageIds);
    if (removedImageIds.length > 0) void refreshStorageHealth();
  };

  const handleRateQuestion = (question: Question, rating: ReviewRating, responseTimeMs: number) => {
    const now = new Date();
    const historyItem = {
      id: createId('rev'),
      questionId: question.id,
      nodeId: question.nodeId,
      rating,
      wasCorrect: rating >= 2,
      responseTimeMs,
      reviewedAt: now.toISOString(),
    };
    const nextState = scheduleReview(universe.learningStates[question.id], question.id, rating, now);

    setUniverse((prev) => ({
      ...prev,
      learningStates: {
        ...prev.learningStates,
        [question.id]: nextState,
      },
      reviewHistory: [...prev.reviewHistory, historyItem],
    }));
    void dbRecordReview(nextState, historyItem);
  };

  const importParsedUniverse = async (text: string) => {
    const parsed = JSON.parse(text) as unknown;
    if (!validateUniverseData(parsed)) {
      notify('Arquivo JSON inválido ou incompatível com o NEXUS.');
      return;
    }
    await replaceUniverseInDb(parsed);
    const fit = computeFitCamera(
      parsed.nodes,
      window.innerWidth,
      window.innerHeight - 56,
      110,
      parsed.galaxies
    );
    setUniverse(parsed);
    setSelectedNodeId(null);
    setFocusedGalaxyId(null);
    animateCameraTo(fit);
    void refreshStorageHealth();
    notify('Universo importado para o banco local com sucesso.');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      await importParsedUniverse(text);
    } catch {
      notify('Não foi possível ler o arquivo selecionado.');
    }
  };

  const handleOpenDesktopBackup = async () => {
    try {
      const res = await openDesktopBackup();
      if (!res || res.status === 'cancelled') return;
      if (res.status === 'error' || !res.json) {
        notify('Não foi possível abrir o arquivo selecionado.');
        return;
      }
      await importParsedUniverse(res.json);
    } catch {
      notify('Não foi possível ler o arquivo selecionado.');
    }
  };

  const handleRevealDataFolder = async () => {
    const ok = await revealDesktopDataFolder();
    if (!ok) notify('Não foi possível abrir a pasta de dados.');
  };

  const handleResetSeed = () => {
    const fresh = createSeedUniverse();
    void replaceUniverseInDb(fresh).then(() => refreshStorageHealth());
    setUniverse(fresh);
    setSelectedNodeId(null);
    setFocusedGalaxyId(null);
    const fit = computeFitCamera(
      fresh.nodes,
      window.innerWidth,
      window.innerHeight - 56,
      110,
      fresh.galaxies
    );
    animateCameraTo(fit);
    notify('Universo de exemplo restaurado.');
  };

  const handleExportToComputer = async () => {
    try {
      const outcome = await saveUniverseToComputerFile(universe);
      if (outcome === 'saved_picker') notify('Arquivo salvo diretamente no computador.');
      else if (outcome === 'downloaded') notify('Backup JSON baixado.');
    } catch {
      notify('Erro ao gerar backup local.');
    }
  };

  const handleRequestPersist = async () => {
    const granted = await requestPersistentLocalStorage();
    await refreshStorageHealth();
    if (granted) notify('Armazenamento local protegido contra limpeza automática.');
    else notify('O navegador gerencia a proteção conforme o uso do site.');
  };

  const handleChangeAppearance = useCallback((patch: Partial<AppearanceSettings>) => {
    setAppearance((prev) => {
      const next: AppearanceSettings = { ...prev, ...patch };
      void dbSaveAppearanceSettings(next);
      return next;
    });
  }, []);

  const handleUploadBackground = useCallback(
    async (file: File) => {
      try {
        const objectUrl = await dbSaveBackgroundImage(file, file.name);
        setAppearance((prev) => {
          const next: AppearanceSettings = {
            ...prev,
            bgImageUrl: objectUrl,
            bgImageName: file.name,
            builtinBackground: 'none',
          };
          void dbSaveAppearanceSettings(next);
          return next;
        });
        void refreshStorageHealth();
        notify(`Imagem "${file.name}" definida como plano de fundo.`);
      } catch {
        notify('Não foi possível salvar a imagem de plano de fundo.');
      }
    },
    [notify, refreshStorageHealth]
  );

  const handleClearBackground = useCallback(() => {
    void dbClearBackgroundImage().then(() => refreshStorageHealth());
    setAppearance((prev) => {
      const next: AppearanceSettings = {
        ...prev,
        bgImageUrl: null,
        bgImageName: null,
      };
      void dbSaveAppearanceSettings(next);
      return next;
    });
  }, [refreshStorageHealth]);

  const handleResetAppearance = useCallback(() => {
    void dbClearBackgroundImage().then(() => refreshStorageHealth());
    const next = { ...DEFAULT_APPEARANCE };
    setAppearance(next);
    void dbSaveAppearanceSettings(next);
    notify('Aparência padrão restaurada.');
  }, [notify, refreshStorageHealth]);

  const handleUpdateGalaxyColor = useCallback((galaxyId: string, color: string) => {
    setUniverse((prev) => {
      const nextGalaxies = prev.galaxies.map((g) => {
        if (g.id !== galaxyId) return g;
        const updated = { ...g, color };
        void dbPutGalaxy(updated);
        return updated;
      });
      return { ...prev, galaxies: nextGalaxies };
    });
  }, []);

  const attachmentCount = useMemo(
    () =>
      Object.values(universe.notes).reduce(
        (sum, note) => sum + (note.attachments?.length ?? 0),
        0
      ),
    [universe.notes]
  );

  const selectedNode = selectedNodeId
    ? universe.nodes.find((n) => n.id === selectedNodeId) ?? null
    : null;

  return (
    <div
      data-db-engine={storageHealth?.engine ?? 'indexeddb'}
      data-db-ready={dbReady ? 'true' : 'false'}
      data-desktop-mode={desktopInfo ? 'electron' : 'web'}
      data-theme-preset={appearance.themePreset}
      className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--nexus-bg)] text-[#E6EDF7]"
    >
      <TopBar
        activeScreen={activeScreen}
        dueCount={totalDueCount}
        onNavigate={(screen) => {
          if (screen === 'review') setReviewFocusNodeId(null);
          setActiveScreen(screen);
        }}
        onCreateNode={() =>
          setCreateNodeConfig({
            open: true,
            galaxyId: focusedGalaxyId || selectedNode?.galaxyId || universe.galaxies[0]?.id,
            parentId: selectedNode?.id ?? null,
            position: null,
          })
        }
      />

      {activeScreen === 'universe' && (
        <div className="relative flex-1 overflow-hidden">
          <UniverseCanvas
            galaxies={universe.galaxies}
            nodes={universe.nodes}
            connections={universe.connections}
            masteries={masteries}
            galaxySummaries={galaxySummaries}
            selectedNodeId={selectedNodeId}
            focusedGalaxyId={focusedGalaxyId}
            statusFilter={statusFilter}
            connectMode={connectMode}
            connectSourceId={connectSourceId}
            appearance={appearance}
            targetCamera={targetCamera}
            onSelectNode={(id) => {
              setSelectedNodeId(id);
            }}
            onMoveNode={handleMoveNode}
            onConnectNodes={handleCanvasConnect}
            onDoubleClickEmpty={(x, y) =>
              setCreateNodeConfig({
                open: true,
                galaxyId: focusedGalaxyId || universe.galaxies[0]?.id,
                parentId: null,
                position: { x, y },
              })
            }
            onFocusGalaxy={handleFocusGalaxy}
            onCameraChange={(cam) => {
              currentCameraRef.current = cam;
            }}
            onZoomReadout={(z) => setZoomReadout(z)}
          />

          <UniverseHud
            galaxies={universe.galaxies}
            nodes={universe.nodes}
            masteries={masteries}
            galaxySummaries={galaxySummaries}
            focusedGalaxyId={focusedGalaxyId}
            selectedNodeId={selectedNodeId}
            statusFilter={statusFilter}
            connectMode={connectMode}
            connectSourceId={connectSourceId}
            semanticZoom={appearance.semanticZoom}
            zoom={zoomReadout}
            overallScore={overallScore}
            totalDueCount={totalDueCount}
            onSearchSelect={handleLocateNode}
            onFocusGalaxy={handleFocusGalaxy}
            onCreateGalaxy={() => setShowCreateGalaxy(true)}
            onStatusFilterChange={setStatusFilter}
            onToggleConnectMode={() => {
              setConnectMode((prev) => !prev);
              setConnectSourceId(null);
            }}
            onToggleSemanticZoom={() => {
              const nextEnabled = !appearance.semanticZoom;
              handleChangeAppearance({ semanticZoom: nextEnabled });
              notify(
                nextEnabled
                  ? 'Visualização por zoom ativada.'
                  : 'Todos os astros visíveis em qualquer zoom.'
              );
            }}
            onJumpToZoom={(targetZoom) => {
              animateCameraTo({
                ...currentCameraRef.current,
                zoom: Math.max(MIN_UNIVERSE_ZOOM, Math.min(MAX_UNIVERSE_ZOOM, targetZoom)),
              });
            }}
            onZoomIn={() =>
              animateCameraTo({
                ...currentCameraRef.current,
                zoom: Math.min(MAX_UNIVERSE_ZOOM, currentCameraRef.current.zoom * 1.25),
              })
            }
            onZoomOut={() =>
              animateCameraTo({
                ...currentCameraRef.current,
                zoom: Math.max(MIN_UNIVERSE_ZOOM, currentCameraRef.current.zoom * 0.8),
              })
            }
            onFitAll={handleFitAll}
            onStartReview={() => {
              setReviewFocusNodeId(null);
              setActiveScreen('review');
            }}
          />

          {selectedNode && masteries[selectedNode.id] && (
            <KnowledgePanel
              node={selectedNode}
              galaxies={universe.galaxies}
              allNodes={universe.nodes}
              connections={universe.connections}
              mastery={masteries[selectedNode.id]}
              note={universe.notes[selectedNode.id]}
              questions={universe.questions.filter((q) => q.nodeId === selectedNode.id)}
              reviewHistory={universe.reviewHistory.filter((h) => h.nodeId === selectedNode.id)}
              learningStates={universe.learningStates}
              activeTab={panelTab}
              appearance={appearance}
              onTabChange={setPanelTab}
              onClose={() => setSelectedNodeId(null)}
              onFocusNode={handleLocateNode}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onAddSubtopic={(galaxyId, parentId) =>
                setCreateNodeConfig({
                  open: true,
                  galaxyId,
                  parentId,
                  position: null,
                })
              }
              onAddConnection={handleAddConnection}
              onDeleteConnection={handleDeleteConnection}
              onSaveNote={handleSaveNote}
              onAddAttachmentBlob={(nid, file, kind) => {
                void handleAddAttachmentBlob(nid, file, kind);
              }}
              onDeleteAttachment={handleDeleteAttachment}
              onCreateQuestion={(q, files) => {
                void handleCreateQuestion(q, files);
              }}
              onUpdateQuestion={(id, patch, newFiles, removedIds) => {
                void handleUpdateQuestion(id, patch, newFiles, removedIds);
              }}
              onDeleteQuestion={handleDeleteQuestion}
              onStartReviewNode={(nodeId) => {
                setReviewFocusNodeId(nodeId);
                setActiveScreen('review');
              }}
              onNotify={notify}
            />
          )}
        </div>
      )}

      {activeScreen === 'review' && (
        <ReviewScreen
          galaxies={universe.galaxies}
          nodes={universe.nodes}
          questions={universe.questions}
          learningStates={universe.learningStates}
          initialNodeId={reviewFocusNodeId}
          onRateQuestion={handleRateQuestion}
          onLocateNode={handleLocateNode}
          onBackToUniverse={() => setActiveScreen('universe')}
        />
      )}

      {activeScreen === 'diagnostics' && (
        <DiagnosticsScreen
          galaxies={universe.galaxies}
          nodes={universe.nodes}
          masteries={masteries}
          galaxySummaries={galaxySummaries}
          reviewHistory={universe.reviewHistory}
          totalDueCount={totalDueCount}
          questionCount={universe.questions.length}
          attachmentCount={attachmentCount}
          storageHealth={storageHealth}
          desktopInfo={desktopInfo}
          onLocateNode={handleLocateNode}
          onStartReviewNode={(nodeId) => {
            setReviewFocusNodeId(nodeId);
            setActiveScreen('review');
          }}
          onStartReviewAll={() => {
            setReviewFocusNodeId(null);
            setActiveScreen('review');
          }}
          onExportJson={() => {
            void handleExportToComputer();
          }}
          onImportJson={handleImportJson}
          onOpenDesktopBackup={
            desktopInfo
              ? () => {
                  void handleOpenDesktopBackup();
                }
              : undefined
          }
          onRevealDataFolder={
            desktopInfo
              ? () => {
                  void handleRevealDataFolder();
                }
              : undefined
          }
          onRequestPersist={() => {
            void handleRequestPersist();
          }}
          onResetSeed={handleResetSeed}
        />
      )}

      {activeScreen === 'settings' && (
        <SettingsScreen
          appearance={appearance}
          galaxies={universe.galaxies}
          onChangeAppearance={handleChangeAppearance}
          onUploadBackground={(file) => {
            void handleUploadBackground(file);
          }}
          onClearBackground={handleClearBackground}
          onResetAppearance={handleResetAppearance}
          onUpdateGalaxyColor={handleUpdateGalaxyColor}
          onOpenUniverse={() => setActiveScreen('universe')}
        />
      )}

      {showCreateGalaxy && (
        <CreateGalaxyModal
          onClose={() => setShowCreateGalaxy(false)}
          onCreate={handleCreateGalaxy}
        />
      )}

      {createNodeConfig.open && universe.galaxies.length > 0 && (
        <CreateNodeModal
          galaxies={universe.galaxies}
          nodes={universe.nodes}
          defaultGalaxyId={createNodeConfig.galaxyId}
          defaultParentId={createNodeConfig.parentId}
          defaultPosition={createNodeConfig.position}
          onClose={() => setCreateNodeConfig({ open: false })}
          onCreate={handleCreateNode}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-4 py-2 text-xs font-medium text-[#E6EDF7] shadow-xl sm:bottom-5"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
