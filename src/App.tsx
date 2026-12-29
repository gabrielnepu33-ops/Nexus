import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ActiveScreen,
  CameraState,
  ConnectionType,
  KnowledgeNode,
  LearningState,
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
import { formatShortDateKey, rescheduleLearningState } from './engine/calendar';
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
  diffNodePositionUpdates,
  resolveNodeOverlaps,
  type NodePositionUpdate,
} from './engine/collision';
import type { NodeReviewScope } from './engine/reviewQueue';
import {
  createId,
  validateUniverseData,
} from './engine/storage';
import {
  applyPortableAppearance,
  bootstrapUniverseDb,
  buildPortableAppearance,
  buildPortableExport,
  dbClearBackgroundImage,
  dbDeleteAttachment,
  dbDeleteConnection,
  dbDeleteLearningStates,
  dbDeleteNodeCascade,
  dbDeleteQuestion,
  dbLoadAppearance,
  dbPromoteAttachmentToLibrary,
  dbPutAttachment,
  dbPutConnection,
  dbPutGalaxy,
  dbPutLearningStates,
  dbPutNode,
  dbPutNodes,
  dbPutNoteMetadata,
  dbPutQuestion,
  dbRecordReview,
  dbSaveAppearanceSettings,
  dbSaveBackgroundImage,
  getStorageHealth,
  loadUniverseFromDb,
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
  makeLibraryAttachmentOwner,
  makeQuestionAttachmentOwner,
  stripNoteAttachmentPayloads,
  type StorageHealthInfo,
} from './engine/dbUtils';
import {
  chooseDesktopSyncFolder,
  clearDesktopSyncFolder,
  getDesktopInfo,
  getDesktopSyncStatus,
  markDesktopSyncPulled,
  openDesktopBackup,
  readDesktopSyncFile,
  revealDesktopDataFolder,
  revealDesktopSyncFolder,
  updateDesktopSyncConfig,
  writeDesktopSnapshot,
  writeDesktopSyncFile,
  type DesktopInfo,
  type DesktopSyncStatus,
} from './engine/desktopBridge';
import {
  buildSyncEnvelope,
  decideSyncAction,
  parseSyncEnvelope,
} from './engine/syncFolder';
import {
  clearDriveAccessToken,
  initGoogleAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  type GoogleDriveUser,
} from './engine/googleAuth';
import {
  buildDriveSyncEnvelope,
  decideDriveSyncAction,
  deleteDriveSyncFile,
  downloadDriveSyncFile,
  DriveApiError,
  findDriveSyncFile,
  findOrCreateNexusFolder,
  getBrowserDeviceLabel,
  loadDriveSyncPrefs,
  parseDriveSyncEnvelope,
  saveDriveSyncPrefs,
  uploadDriveSyncFile,
  type DriveFileMetadata,
  type DriveSyncPreferences,
} from './engine/googleDriveSync';
import { pickRandomSkinForType, resolveNodeSkinId } from './engine/nodeSkins';
import { TopBar } from './components/TopBar';
import { UniverseCanvas } from './components/UniverseCanvas';
import { UniverseHud } from './components/UniverseHud';
import { KnowledgePanel } from './components/KnowledgePanel';
import { ReviewScreen } from './components/ReviewScreen';
import { CalendarScreen, type RescheduleUndoEntry } from './components/CalendarScreen';
import { DiagnosticsScreen } from './components/DiagnosticsScreen';
import { LibraryScreen } from './components/LibraryScreen';
import { SettingsScreen } from './components/SettingsScreen';
import {
  buildUnifiedLibrary,
  findAttachmentsToPromoteOnNodeDelete,
} from './engine/library';
import { CreateGalaxyModal, CreateNodeModal, DeleteNodeModal } from './components/Modals';
import { ConnectionPopover } from './components/ConnectionPopover';
import { I18nProvider } from './i18n';

export default function App() {
  const [universe, setUniverse] = useState<UniverseData>(() => createSeedUniverse());
  const [dbReady, setDbReady] = useState(false);
  const [storageHealth, setStorageHealth] = useState<StorageHealthInfo | null>(null);
  const [desktopInfo, setDesktopInfo] = useState<DesktopInfo | null>(null);
  const [syncStatus, setSyncStatus] = useState<DesktopSyncStatus | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [appearance, setAppearance] = useState<AppearanceSettings>(DEFAULT_APPEARANCE);

  // Estado da sincronização com Google Drive (token mantido exclusivamente em memória)
  const [driveUser, setDriveUser] = useState<GoogleDriveUser | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveNeedsReauth, setDriveNeedsReauth] = useState(false);
  const [drivePrefs, setDrivePrefs] = useState<DriveSyncPreferences>(() => loadDriveSyncPrefs());
  const [driveRemoteMeta, setDriveRemoteMeta] = useState<DriveFileMetadata | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveBusyLabel, setDriveBusyLabel] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveNextSyncAt, setDriveNextSyncAt] = useState<number | null>(null);
  const [driveDirty, setDriveDirty] = useState(false);
  const [driveEditSeq, setDriveEditSeq] = useState(0);

  const universeRef = useRef<UniverseData>(universe);
  useEffect(() => {
    universeRef.current = universe;
  }, [universe]);

  const appearanceRef = useRef<AppearanceSettings>(appearance);
  useEffect(() => {
    appearanceRef.current = appearance;
  }, [appearance]);

  const drivePrefsRef = useRef<DriveSyncPreferences>(drivePrefs);
  useEffect(() => {
    drivePrefsRef.current = drivePrefs;
  }, [drivePrefs]);

  const driveInFlightRef = useRef(false);
  const driveDirtyRef = useRef(false);
  const driveBootDoneRef = useRef(false);
  const suppressDriveDirtyUntilRef = useRef(0);
  const syncInFlightRef = useRef(false);
  const syncBootDoneRef = useRef(false);
  const suppressNextSyncPushRef = useRef(false);
  const dirtyForSyncRef = useRef(false);
  const lastFocusSyncCheckRef = useRef(0);

  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('universe');
  const [libraryFocusFileId, setLibraryFocusFileId] = useState<string | null>(null);
  const [libraryLinkingNodeId, setLibraryLinkingNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState<PanelTab>('overview');
  const [focusedGalaxyId, setFocusedGalaxyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<MasteryStatus | 'all'>('all');
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [reviewFocus, setReviewFocus] = useState<{
    nodeId: string;
    scope: NodeReviewScope;
  } | null>(null);

  const [showCreateGalaxy, setShowCreateGalaxy] = useState(false);
  const [pendingDeleteNodeId, setPendingDeleteNodeId] = useState<string | null>(null);
  const [createNodeConfig, setCreateNodeConfig] = useState<{
    open: boolean;
    galaxyId?: string | null;
    parentId?: string | null;
    position?: { x: number; y: number } | null;
  }>({ open: false });

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [rescheduleUndoStack, setRescheduleUndoStack] = useState<RescheduleUndoEntry[]>([]);

  const [zoomReadout, setZoomReadout] = useState<number>(0.82);
  const currentCameraRef = useRef<CameraState>({ x: 0, y: 70, zoom: 0.82 });
  const cameraSeqRef = useRef(0);
  const [targetCamera, setTargetCamera] = useState<{ camera: CameraState; seq: number } | null>(null);

  const langRef = useRef(appearance.language);
  useEffect(() => {
    langRef.current = appearance.language;
  }, [appearance.language]);

  const trApp = useCallback((pt: string, en: string) => (langRef.current === 'en' ? en : pt), []);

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
          notify(
            loadedAppearance.language === 'en'
              ? 'Your data was automatically migrated to the local database (IndexedDB).'
              : 'Seus dados foram migrados automaticamente para o banco local (IndexedDB).'
          );
        }
      } catch {
        if (!active) return;
        setDbReady(true);
        notify(
          trApp(
            'Não foi possível abrir o IndexedDB; usando sessão temporária em memória.',
            'Could not open IndexedDB; using a temporary in-memory session.'
          )
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [notify, refreshStorageHealth, trApp]);

  // Detecta shell desktop nativo (Electron) sem afetar o modo navegador
  useEffect(() => {
    let active = true;
    void getDesktopInfo().then(async (info) => {
      if (!active || !info) return;
      setDesktopInfo(info);
      const status = await getDesktopSyncStatus();
      if (active && status) setSyncStatus(status);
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

  // Sincroniza paleta, cores e idioma com variáveis CSS globais e documento HTML
  useEffect(() => {
    applyThemeCssVariables(appearance);
    document.documentElement.lang = appearance.language === 'en' ? 'en' : 'pt-BR';
    document.title =
      appearance.language === 'en'
        ? 'NEXUS — Universe of Knowledge'
        : 'NEXUS — Universo de Conhecimento';
  }, [appearance]);

  // Atualiza métricas de espaço ao abrir Diagnóstico
  useEffect(() => {
    if (activeScreen === 'diagnostics' && dbReady) {
      void refreshStorageHealth();
    }
  }, [activeScreen, dbReady, refreshStorageHealth]);

  // Atalho Escape para limpar seleção múltipla, linha selecionada ou sair dos modos ativos
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedConnectionId) {
        setSelectedConnectionId(null);
      } else if (multiSelectedIds.length > 0) {
        setMultiSelectedIds([]);
      } else if (multiSelectMode) {
        setMultiSelectMode(false);
      } else if (connectMode) {
        setConnectMode(false);
        setConnectSourceId(null);
      } else if (
        activeScreen === 'universe' &&
        appearance.cinematic.enabled &&
        appearance.cinematic.hideHud
      ) {
        setAppearance((prev) => {
          const next: AppearanceSettings = {
            ...prev,
            cinematic: { ...prev.cinematic, hideHud: false },
          };
          void dbSaveAppearanceSettings(next);
          return next;
        });
        notify(trApp('Painéis do universo restaurados.', 'Universe panels restored.'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedConnectionId,
    multiSelectedIds.length,
    multiSelectMode,
    connectMode,
    activeScreen,
    appearance.cinematic.enabled,
    appearance.cinematic.hideHud,
    notify,
    trApp,
  ]);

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
    notify(
      trApp(`Galáxia "${input.name}" criada.`, `Galaxy "${input.name}" created.`)
    );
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

    setUniverse((prev) => {
      const candidates = [...prev.nodes, newNode];
      const resolved = resolveNodeOverlaps(candidates, {
        anchorIds: [newNode.id],
        zoom: currentCameraRef.current.zoom,
      });
      const pushUpdates = new Map(
        diffNodePositionUpdates(prev.nodes, resolved).map((u) => [u.id, u])
      );
      const changedNodes: KnowledgeNode[] = [newNode];
      const nextNodes = prev.nodes.map((n) => {
        const push = pushUpdates.get(n.id);
        if (!push) return n;
        const pushedNode: KnowledgeNode = {
          ...n,
          positionX: push.x,
          positionY: push.y,
          updatedAt: nowIso,
        };
        changedNodes.push(pushedNode);
        return pushedNode;
      });
      nextNodes.push(newNode);
      queueMicrotask(() => {
        void dbPutNodes(changedNodes);
      });
      return { ...prev, nodes: nextNodes };
    });
    setActiveScreen('universe');
    setSelectedNodeId(newNode.id);
    setMultiSelectedIds([]);
    setPanelTab('overview');
    const panelOffsetX = window.innerWidth >= 640 ? 150 : 0;
    const nextZoom = Math.max(currentCameraRef.current.zoom, 0.95);
    animateCameraTo({
      x: posX + panelOffsetX / nextZoom,
      y: posY,
      zoom: nextZoom,
    });
    notify(
      trApp(`Círculo "${input.name}" adicionado.`, `Node "${input.name}" added.`)
    );
  };

  const handleMoveNodes = useCallback((updates: NodePositionUpdate[]) => {
    if (updates.length === 0) return;
    const nowIso = new Date().toISOString();
    const updateMap = new Map(updates.map((u) => [u.id, u]));
    let changedToSave: KnowledgeNode[] = [];

    setUniverse((prev) => {
      const batch: KnowledgeNode[] = [];
      const nextNodes = prev.nodes.map((n) => {
        const u = updateMap.get(n.id);
        if (!u) return n;
        const updated: KnowledgeNode = {
          ...n,
          positionX: u.x,
          positionY: u.y,
          updatedAt: nowIso,
        };
        batch.push(updated);
        return updated;
      });
      changedToSave = batch;
      return { ...prev, nodes: nextNodes };
    });

    queueMicrotask(() => {
      if (changedToSave.length > 0) {
        void dbPutNodes(changedToSave);
      }
    });
  }, []);

  const handleToggleMultiSelectNode = useCallback((nodeId: string) => {
    setSelectedNodeId(null);
    setMultiSelectedIds((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
    );
  }, []);

  const handleSetMultiSelectedIds = useCallback((nodeIds: string[]) => {
    if (nodeIds.length > 0) setSelectedNodeId(null);
    setMultiSelectedIds(nodeIds);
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

  const handleRandomizeAllNodeSkins = () => {
    if (universe.nodes.length === 0) return;
    const nowIso = new Date().toISOString();
    const updatedCount = universe.nodes.length;
    setUniverse((prev) => {
      const nextNodes = prev.nodes.map((n) => {
        const customIds = (appearance.customImagePacks?.[n.nodeType] ?? []).map((img) => img.id);
        const currentResolved = resolveNodeSkinId(n.nodeType, n.skinId, appearance.nodeSkins);
        const nextSkinId = pickRandomSkinForType(n.nodeType, currentResolved, customIds);
        return { ...n, skinId: nextSkinId, updatedAt: nowIso };
      });
      void dbPutNodes(nextNodes);
      return { ...prev, nodes: nextNodes };
    });
    notify(
      trApp(
        `Modelos visuais sorteados em ${updatedCount} ${updatedCount === 1 ? 'astro' : 'astros'}.`,
        `Visual models randomized across ${updatedCount} ${updatedCount === 1 ? 'node' : 'nodes'}.`
      )
    );
  };

  const handleDeleteNode = (nodeId: string) => {
    const plan = buildNodeDeletionPlan(universe, nodeId);
    if (!plan.target) return;
    const removedConnSet = new Set(plan.removedConnectionIds);
    const removedQSet = new Set(plan.removedQuestionIds);
    const targetParentId = plan.target.parentId;
    const targetName = plan.target.name;
    const { promoteIds, deleteIds } = findAttachmentsToPromoteOnNodeDelete(universe, nodeId);
    const promoteSet = new Set(promoteIds);
    const promotedFiles = (universe.notes[nodeId]?.attachments ?? []).filter((a) =>
      promoteSet.has(a.id)
    );
    const questionImageIds = universe.questions
      .filter((q) => q.nodeId === nodeId)
      .flatMap((q) => (q.images ?? []).map((img) => img.id));
    const safeRemovedAttachmentIds = [...deleteIds, ...questionImageIds];

    for (const pid of promoteIds) {
      void dbPromoteAttachmentToLibrary(pid);
    }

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
      const nextLibraryFiles =
        promotedFiles.length > 0
          ? [...(prev.libraryFiles ?? []), ...promotedFiles]
          : prev.libraryFiles;
      return {
        ...prev,
        nodes: nextNodes,
        connections: nextConnections,
        notes: nextNotes,
        questions: nextQuestions,
        learningStates: nextLearningStates,
        reviewHistory: nextHistory,
        libraryFiles: nextLibraryFiles,
      };
    });

    void dbDeleteNodeCascade({
      nodeId,
      reparentedChildren: plan.reparentedChildren,
      removedConnectionIds: plan.removedConnectionIds,
      removedQuestionIds: plan.removedQuestionIds,
      removedHistoryIds: plan.removedHistoryIds,
      removedAttachmentIds: safeRemovedAttachmentIds,
    });

    setSelectedNodeId(null);
    setMultiSelectedIds((prev) => prev.filter((id) => id !== nodeId));
    notify(
      trApp(`Círculo "${targetName}" removido.`, `Node "${targetName}" deleted.`)
    );
  };

  const handleAddConnection = (
    sourceId: string,
    targetId: string,
    connectionType: ConnectionType,
    label?: string
  ): string | null => {
    if (sourceId === targetId) return null;
    const exists = universe.connections.some(
      (c) =>
        (c.sourceNodeId === sourceId && c.targetNodeId === targetId) ||
        (c.sourceNodeId === targetId && c.targetNodeId === sourceId)
    );
    if (exists) {
      notify(
        trApp(
          'Estes dois círculos já estão conectados.',
          'These two nodes are already connected.'
        )
      );
      return null;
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
    notify(trApp('Conexão criada entre os círculos.', 'Connection created between nodes.'));
    return newConn.id;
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
      const createdId = handleAddConnection(connectSourceId, clickedId, 'related');
      if (createdId) {
        setSelectedNodeId(null);
        setSelectedConnectionId(createdId);
      }
      setConnectSourceId(null);
      setConnectMode(false);
    },
    [connectSourceId, universe.connections]
  );

  const handleUpdateConnection = (
    connectionId: string,
    patch: { label?: string; connectionType?: ConnectionType }
  ) => {
    const existing = universe.connections.find((c) => c.id === connectionId);
    if (!existing) return;
    const updated = {
      ...existing,
      connectionType: patch.connectionType ?? existing.connectionType,
      label: 'label' in patch ? patch.label : existing.label,
    };
    setUniverse((prev) => ({
      ...prev,
      connections: prev.connections.map((c) => (c.id === connectionId ? updated : c)),
    }));
    void dbPutConnection(updated);
    notify(
      updated.label
        ? trApp(`Linha nomeada como "${updated.label}".`, `Line labeled "${updated.label}".`)
        : trApp('Conexão atualizada.', 'Connection updated.')
    );
  };

  const handleDeleteConnection = (connectionId: string) => {
    setUniverse((prev) => ({
      ...prev,
      connections: prev.connections.filter((c) => c.id !== connectionId),
    }));
    setSelectedConnectionId((prev) => (prev === connectionId ? null : prev));
    void dbDeleteConnection(connectionId);
    notify(trApp('Linha de conexão removida.', 'Connection line removed.'));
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
      notify(
        trApp(
          `Anexo "${file.name}" salvo localmente.`,
          `Attachment "${file.name}" saved locally.`
        )
      );
    } catch {
      notify(
        trApp(
          'Erro ao salvar o anexo no banco local.',
          'Failed to save attachment to local database.'
        )
      );
    }
  };

  const handleDeleteAttachment = (nodeId: string, attachmentId: string) => {
    const isReferencedElsewhere = Object.values(universeRef.current.notes).some(
      (n) => n.nodeId !== nodeId && (n.libraryRefs ?? []).includes(attachmentId)
    );
    setUniverse((prev) => {
      const currentNote = prev.notes[nodeId];
      if (!currentNote) return prev;
      const target = currentNote.attachments.find((a) => a.id === attachmentId);
      const updatedNote: NoteEntry = {
        ...currentNote,
        attachments: currentNote.attachments.filter((a) => a.id !== attachmentId),
        updatedAt: new Date().toISOString(),
      };
      void dbPutNoteMetadata(updatedNote);
      const nextLibraryFiles =
        isReferencedElsewhere && target
          ? [...(prev.libraryFiles ?? []).filter((f) => f.id !== attachmentId), target]
          : prev.libraryFiles;
      return {
        ...prev,
        notes: { ...prev.notes, [nodeId]: updatedNote },
        libraryFiles: nextLibraryFiles,
      };
    });
    if (isReferencedElsewhere) {
      void dbPromoteAttachmentToLibrary(attachmentId);
      notify(
        trApp(
          'Desvinculado deste astro. O arquivo continua salvo na Biblioteca por estar referenciado em outro astro.',
          'Unlinked from this node. The file remains in the Library because another node references it.'
        )
      );
    } else {
      void dbDeleteAttachment(attachmentId);
    }
    void refreshStorageHealth();
  };

  const handleAddLibraryFiles = async (files: File[]) => {
    const added: Array<{
      id: string;
      name: string;
      mimeType: string;
      sizeBytes: number;
      dataUrl: string;
      kind: 'image' | 'file';
      addedAt: string;
    }> = [];
    for (const file of files) {
      if (file.size > 50 * 1024 * 1024) {
        notify(
          trApp(
            `"${file.name}" ultrapassa o limite de 50 MB.`,
            `"${file.name}" exceeds the 50 MB limit.`
          )
        );
        continue;
      }
      try {
        const id = createId('lib');
        const kind: 'image' | 'file' = file.type.startsWith('image/') ? 'image' : 'file';
        const addedAt = new Date().toISOString();
        const objectUrl = await dbPutAttachment({
          id,
          nodeId: makeLibraryAttachmentOwner(id),
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          kind,
          addedAt,
          blob: file,
        });
        added.push({
          id,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          dataUrl: objectUrl,
          kind,
          addedAt,
        });
      } catch {
        notify(
          trApp(
            `Falha ao salvar "${file.name}" na Biblioteca.`,
            `Failed to save "${file.name}" to Library.`
          )
        );
      }
    }
    if (added.length > 0) {
      setUniverse((prev) => ({
        ...prev,
        libraryFiles: [...added, ...(prev.libraryFiles ?? [])],
      }));
      void refreshStorageHealth();
      notify(
        added.length === 1
          ? trApp(
              `"${added[0].name}" adicionado como arquivo avulso na Biblioteca.`,
              `"${added[0].name}" added as a standalone file in Library.`
            )
          : trApp(
              `${added.length} arquivos adicionados à Biblioteca.`,
              `${added.length} files added to Library.`
            )
      );
    }
  };

  const handleToggleFileNodeLink = (fileId: string, nodeId: string) => {
    const current = universeRef.current;
    const ownerNote = Object.values(current.notes).find((n) =>
      (n.attachments ?? []).some((a) => a.id === fileId)
    );

    // Se o usuário está desvinculando o arquivo do próprio astro de origem,
    // promovemos o arquivo para libraryFiles sem perder nenhum byte nem referência cruzada!
    if (ownerNote && ownerNote.nodeId === nodeId) {
      const target = ownerNote.attachments.find((a) => a.id === fileId);
      if (!target) return;
      void dbPromoteAttachmentToLibrary(fileId);
      setUniverse((prev) => {
        const note = prev.notes[nodeId];
        if (!note) return prev;
        const updatedNote: NoteEntry = {
          ...note,
          attachments: note.attachments.filter((a) => a.id !== fileId),
          libraryRefs: (note.libraryRefs ?? []).filter((id) => id !== fileId),
          updatedAt: new Date().toISOString(),
        };
        void dbPutNoteMetadata(updatedNote);
        const alreadyInLib = (prev.libraryFiles ?? []).some((f) => f.id === fileId);
        return {
          ...prev,
          notes: { ...prev.notes, [nodeId]: updatedNote },
          libraryFiles: alreadyInLib ? prev.libraryFiles : [target, ...(prev.libraryFiles ?? [])],
        };
      });
      notify(
        trApp(
          'Arquivo movido para a Biblioteca (desvinculado deste astro).',
          'File moved to Library (unlinked from this node).'
        )
      );
      return;
    }

    setUniverse((prev) => {
      const existingNote = prev.notes[nodeId];
      const currentRefs = existingNote?.libraryRefs ?? [];
      const hasRef = currentRefs.includes(fileId);
      const nextRefs = hasRef
        ? currentRefs.filter((id) => id !== fileId)
        : [...currentRefs, fileId];
      const updatedNote: NoteEntry = existingNote
        ? {
            ...existingNote,
            libraryRefs: nextRefs,
            updatedAt: new Date().toISOString(),
          }
        : {
            id: createId('note'),
            nodeId,
            content: '',
            links: [],
            attachments: [],
            libraryRefs: nextRefs,
            updatedAt: new Date().toISOString(),
          };
      void dbPutNoteMetadata(updatedNote);
      return {
        ...prev,
        notes: { ...prev.notes, [nodeId]: updatedNote },
      };
    });
  };

  const handleDeleteLibraryFile = (fileId: string) => {
    setUniverse((prev) => {
      const nextNotes: Record<string, NoteEntry> = {};
      for (const [nid, note] of Object.entries(prev.notes)) {
        const nextAtts = (note.attachments ?? []).filter((a) => a.id !== fileId);
        const nextRefs = (note.libraryRefs ?? []).filter((id) => id !== fileId);
        const changed =
          nextAtts.length !== (note.attachments ?? []).length ||
          nextRefs.length !== (note.libraryRefs ?? []).length;
        if (changed) {
          const updated: NoteEntry = {
            ...note,
            attachments: nextAtts,
            libraryRefs: nextRefs,
            updatedAt: new Date().toISOString(),
          };
          void dbPutNoteMetadata(updated);
          nextNotes[nid] = updated;
        } else {
          nextNotes[nid] = note;
        }
      }
      return {
        ...prev,
        notes: nextNotes,
        libraryFiles: (prev.libraryFiles ?? []).filter((f) => f.id !== fileId),
      };
    });
    void dbDeleteAttachment(fileId);
    void refreshStorageHealth();
    notify(trApp('Arquivo excluído da Biblioteca.', 'File deleted from Library.'));
  };

  const handleOpenNodeNotes = (nodeId: string) => {
    setActiveScreen('universe');
    setSelectedNodeId(nodeId);
    setPanelTab('notes');
    handleLocateNode(nodeId);
  };

  const handleOpenFileInLibrary = (fileId?: string, targetNodeId?: string) => {
    setLibraryFocusFileId(fileId ?? null);
    setLibraryLinkingNodeId(targetNodeId ?? null);
    setActiveScreen('library');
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
          ? trApp(
              'Pergunta e imagem salvas no banco local.',
              'Question and image saved to local database.'
            )
          : trApp('Pergunta adicionada ao tópico.', 'Question added to topic.')
      );
    } catch {
      notify(
        trApp(
          'Erro ao salvar a pergunta e suas imagens.',
          'Failed to save question and its images.'
        )
      );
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
      notify(trApp('Pergunta atualizada.', 'Question updated.'));
    } catch {
      notify(
        trApp(
          'Erro ao atualizar as imagens da pergunta.',
          'Failed to update question images.'
        )
      );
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

  const handleRescheduleQuestions = (
    questionIds: string[],
    targetDateKey: string,
    label: string
  ) => {
    const uniqueIds = Array.from(new Set(questionIds));
    if (uniqueIds.length === 0) return;

    const now = new Date();
    const previousStates: Record<string, LearningState | undefined> = {};
    const nextStatesToSave: LearningState[] = [];

    for (const qId of uniqueIds) {
      const prev = universe.learningStates[qId];
      previousStates[qId] = prev;
      nextStatesToSave.push(rescheduleLearningState(prev, qId, targetDateKey, now));
    }

    setUniverse((prev) => {
      const nextMap = { ...prev.learningStates };
      for (const st of nextStatesToSave) {
        nextMap[st.questionId] = st;
      }
      return {
        ...prev,
        learningStates: nextMap,
      };
    });
    setRescheduleUndoStack((prev) => [
      ...prev.slice(-19),
      { previousStates, description: label },
    ]);
    void dbPutLearningStates(nextStatesToSave);

    const dateLabel = formatShortDateKey(targetDateKey, langRef.current);
    const qtyLabel =
      langRef.current === 'en'
        ? uniqueIds.length === 1
          ? '1 review moved'
          : `${uniqueIds.length} reviews moved`
        : uniqueIds.length === 1
          ? '1 revisão movida'
          : `${uniqueIds.length} revisões movidas`;
    notify(trApp(`${qtyLabel} para ${dateLabel}.`, `${qtyLabel} to ${dateLabel}.`));
  };

  const handleUndoReschedule = () => {
    const lastEntry = rescheduleUndoStack[rescheduleUndoStack.length - 1];
    if (!lastEntry) return;

    setRescheduleUndoStack((prev) => prev.slice(0, -1));
    const statesToPut: LearningState[] = [];
    const idsToDelete: string[] = [];

    for (const [qId, prevState] of Object.entries(lastEntry.previousStates)) {
      if (prevState) {
        statesToPut.push(prevState);
      } else {
        idsToDelete.push(qId);
      }
    }

    setUniverse((prev) => {
      const nextMap = { ...prev.learningStates };
      for (const st of statesToPut) {
        nextMap[st.questionId] = st;
      }
      for (const qId of idsToDelete) {
        delete nextMap[qId];
      }
      return {
        ...prev,
        learningStates: nextMap,
      };
    });

    if (statesToPut.length > 0) void dbPutLearningStates(statesToPut);
    if (idsToDelete.length > 0) void dbDeleteLearningStates(idsToDelete);
    notify(trApp('Movimentação desfeita.', 'Reschedule undone.'));
  };

  const importParsedUniverse = async (text: string) => {
    const parsed = JSON.parse(text) as unknown;
    if (!validateUniverseData(parsed)) {
      notify(
        trApp(
          'Arquivo JSON inválido ou incompatível com o NEXUS.',
          'Invalid or incompatible NEXUS JSON file.'
        )
      );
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
    notify(
      trApp(
        'Universo importado para o banco local com sucesso.',
        'Universe imported to local database.'
      )
    );
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      await importParsedUniverse(text);
    } catch {
      notify(trApp('Não foi possível ler o arquivo selecionado.', 'Could not read the selected file.'));
    }
  };

  const handleOpenDesktopBackup = async () => {
    try {
      const res = await openDesktopBackup();
      if (!res || res.status === 'cancelled') return;
      if (res.status === 'error' || !res.json) {
        notify(trApp('Não foi possível abrir o arquivo selecionado.', 'Could not open the selected file.'));
        return;
      }
      await importParsedUniverse(res.json);
    } catch {
      notify(trApp('Não foi possível ler o arquivo selecionado.', 'Could not read the selected file.'));
    }
  };

  const handleRevealDataFolder = async () => {
    const ok = await revealDesktopDataFolder();
    if (!ok) {
      notify(trApp('Não foi possível abrir a pasta de dados.', 'Could not open the data folder.'));
    }
  };

  // === Pasta sincronizada automática (Syncthing / Dropbox / OneDrive / Google Drive) ===
  const pullFromSyncFolder = useCallback(
    async (opts?: { silent?: boolean }): Promise<boolean> => {
      if (syncInFlightRef.current) return false;
      syncInFlightRef.current = true;
      setSyncBusy(true);
      try {
        const res = await readDesktopSyncFile();
        if (!res || res.status === 'missing') {
          if (!opts?.silent) {
            notify(
              trApp(
                'Nenhum arquivo de sincronização encontrado na pasta ainda.',
                'No sync file found in the folder yet.'
              )
            );
          }
          return false;
        }
        if (res.status === 'error' || !res.json) {
          if (!opts?.silent) {
            notify(
              trApp(
                'Não foi possível ler o arquivo da pasta sincronizada.',
                'Could not read the file from the synced folder.'
              )
            );
          }
          return false;
        }
        const parsed = parseSyncEnvelope(res.json);
        if (!parsed) {
          if (!opts?.silent) {
            notify(
              trApp(
                'O arquivo de sincronização está inválido ou corrompido.',
                'The sync file is invalid or corrupted.'
              )
            );
          }
          return false;
        }

        await replaceUniverseInDb(parsed.data);
        suppressNextSyncPushRef.current = true;
        dirtyForSyncRef.current = false;
        setUniverse(parsed.data);
        setSelectedNodeId(null);
        setFocusedGalaxyId(null);
        const fit = computeFitCamera(
          parsed.data.nodes,
          window.innerWidth,
          window.innerHeight - 56,
          110,
          parsed.data.galaxies
        );
        cameraSeqRef.current += 1;
        currentCameraRef.current = fit;
        setZoomReadout(fit.zoom);
        setTargetCamera({ camera: fit, seq: cameraSeqRef.current });

        await markDesktopSyncPulled({
          mtimeMs: res.file?.mtimeMs,
          updatedAt: parsed.updatedAt,
          deviceName: parsed.deviceName,
        });
        const nextStatus = await getDesktopSyncStatus();
        if (nextStatus) setSyncStatus(nextStatus);
        void refreshStorageHealth();
        notify(
          trApp(
            'Dados atualizados a partir da pasta sincronizada.',
            'Data updated from the synced folder.'
          )
        );
        return true;
      } catch {
        if (!opts?.silent) {
          notify(
            trApp(
              'Falha ao carregar dados da pasta sincronizada.',
              'Failed to load data from the synced folder.'
            )
          );
        }
        return false;
      } finally {
        syncInFlightRef.current = false;
        setSyncBusy(false);
      }
    },
    [notify, refreshStorageHealth, trApp]
  );

  const pushToSyncFolder = useCallback(
    async (opts?: { force?: boolean; silent?: boolean }): Promise<'ok' | 'remote_newer' | 'error'> => {
      if (syncInFlightRef.current) return 'error';
      syncInFlightRef.current = true;
      setSyncBusy(true);
      try {
        const currentStatus = await getDesktopSyncStatus();
        if (!currentStatus?.config.folderPath) return 'error';
        const portable = await buildPortableExport(universeRef.current);
        const updatedAt = new Date().toISOString();
        const deviceName = currentStatus.deviceName || desktopInfo?.deviceName || 'desktop';
        const envelope = buildSyncEnvelope(portable, deviceName, updatedAt);
        const res = await writeDesktopSyncFile({
          json: JSON.stringify(envelope),
          updatedAt,
          deviceName,
          force: opts?.force,
        });
        if (!res) return 'error';
        if (res.status === 'remote_newer') {
          return 'remote_newer';
        }
        if (res.status !== 'ok') {
          if (!opts?.silent) {
            notify(
              trApp(
                'Não foi possível salvar na pasta sincronizada.',
                'Could not save to the synced folder.'
              )
            );
          }
          return 'error';
        }
        dirtyForSyncRef.current = false;
        const nextStatus = await getDesktopSyncStatus();
        if (nextStatus) setSyncStatus(nextStatus);
        if (!opts?.silent) {
          notify(
            trApp(
              'Dados enviados para a pasta sincronizada.',
              'Data saved to the synced folder.'
            )
          );
        }
        return 'ok';
      } catch {
        if (!opts?.silent) {
          notify(
            trApp(
              'Erro ao gravar na pasta sincronizada.',
              'Error writing to the synced folder.'
            )
          );
        }
        return 'error';
      } finally {
        syncInFlightRef.current = false;
        setSyncBusy(false);
      }
    },
    [desktopInfo, notify, trApp]
  );

  const runSmartSyncCheck = useCallback(
    async (opts?: { silent?: boolean }) => {
      const status = await getDesktopSyncStatus();
      if (!status) return;
      setSyncStatus(status);
      if (!status.config.folderPath) return;

      let remoteUpdatedAt: string | null = null;
      if (status.file.exists) {
        const metaRead = await readDesktopSyncFile();
        if (metaRead?.status === 'ok' && metaRead.json) {
          const parsed = parseSyncEnvelope(metaRead.json);
          remoteUpdatedAt = parsed?.updatedAt ?? null;
        }
      }

      const decision = decideSyncAction({
        fileExists: status.file.exists,
        fileMtimeMs: status.file.mtimeMs,
        lastSyncedMtimeMs: status.config.lastSyncedMtimeMs,
        remoteUpdatedAt,
        lastSyncedUpdatedAt: status.config.lastSyncedUpdatedAt,
        hasLocalDirtyChanges: dirtyForSyncRef.current,
      });

      if (decision === 'pull') {
        await pullFromSyncFolder({ silent: opts?.silent });
      } else if (decision === 'push') {
        const outcome = await pushToSyncFolder({ silent: opts?.silent });
        if (outcome === 'remote_newer') {
          await pullFromSyncFolder({ silent: opts?.silent });
        }
      } else if (!opts?.silent) {
        notify(
          trApp(
            'Pasta sincronizada já está em dia.',
            'Synced folder is already up to date.'
          )
        );
      }
    },
    [notify, pullFromSyncFolder, pushToSyncFolder, trApp]
  );

  // Sincronização automática ao abrir o app desktop
  useEffect(() => {
    if (!desktopInfo || !dbReady || syncBootDoneRef.current) return;
    syncBootDoneRef.current = true;
    void (async () => {
      const status = await getDesktopSyncStatus();
      if (!status) return;
      setSyncStatus(status);
      if (status.config.folderPath && status.config.autoSync) {
        await runSmartSyncCheck({ silent: true });
      }
    })();
  }, [desktopInfo, dbReady, runSmartSyncCheck]);

  // Envia automaticamente alterações locais para a pasta sincronizada (debounce 4s)
  useEffect(() => {
    if (!desktopInfo || !dbReady || !syncBootDoneRef.current) return;
    if (suppressNextSyncPushRef.current) {
      suppressNextSyncPushRef.current = false;
      return;
    }
    if (!syncStatus?.config.folderPath || !syncStatus.config.autoSync) return;

    dirtyForSyncRef.current = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        const outcome = await pushToSyncFolder({ silent: true });
        if (outcome === 'remote_newer') {
          await pullFromSyncFolder({ silent: true });
        }
      })();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [desktopInfo, dbReady, universe, syncStatus?.config.folderPath, syncStatus?.config.autoSync, pushToSyncFolder, pullFromSyncFolder]);

  // Verifica se outro PC atualizou o arquivo ao retornar para a janela do NEXUS
  useEffect(() => {
    if (!desktopInfo || !dbReady || !syncStatus?.config.folderPath || !syncStatus.config.autoSync) {
      return;
    }
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusSyncCheckRef.current < 8000) return;
      lastFocusSyncCheckRef.current = now;
      void runSmartSyncCheck({ silent: true });
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [desktopInfo, dbReady, syncStatus?.config.folderPath, syncStatus?.config.autoSync, runSmartSyncCheck]);

  /* ------------------------------------------------------------------ */
  /*  Sincronização na nuvem com Google Drive (OAuth drive.file)        */
  /* ------------------------------------------------------------------ */

  const updateDrivePrefs = useCallback((patch: Partial<DriveSyncPreferences>) => {
    setDrivePrefs((prev) => {
      const next = { ...prev, ...patch };
      saveDriveSyncPrefs(next);
      return next;
    });
  }, []);

  const handleDriveApiError = useCallback(
    (err: unknown, fallbackPt: string, fallbackEn: string) => {
      if (err instanceof DriveApiError && err.status === 401) {
        clearDriveAccessToken();
        setDriveToken(null);
        setDriveNeedsReauth(true);
        setDriveError(
          trApp(
            'A sessão do Google Drive expirou. Clique em "Reconectar Google Drive" para continuar.',
            'Your Google Drive session expired. Click "Reconnect Google Drive" to continue.'
          )
        );
        return;
      }
      const message = err instanceof Error && err.message ? err.message : trApp(fallbackPt, fallbackEn);
      setDriveError(message);
    },
    [trApp]
  );

  const refreshDriveMetadata = useCallback(
    async (tokenOverride?: string): Promise<{ folderId: string; meta: DriveFileMetadata | null } | null> => {
      const token = tokenOverride ?? driveToken;
      if (!token) return null;
      try {
        const folderId = await findOrCreateNexusFolder(token, drivePrefsRef.current.folderId);
        const meta = await findDriveSyncFile(token, folderId, drivePrefsRef.current.fileId);
        setDriveRemoteMeta(meta);
        updateDrivePrefs({
          folderId,
          fileId: meta?.id ?? null,
        });
        setDriveError(null);
        return { folderId, meta };
      } catch (err) {
        handleDriveApiError(
          err,
          'Não foi possível consultar o arquivo de backup no Google Drive.',
          'Could not inspect the backup file on Google Drive.'
        );
        return null;
      }
    },
    [driveToken, handleDriveApiError, updateDrivePrefs]
  );

  const handleDrivePush = useCallback(
    async (opts?: { silent?: boolean }): Promise<boolean> => {
      if (!driveToken || driveInFlightRef.current) return false;
      driveInFlightRef.current = true;
      setDriveBusy(true);
      setDriveBusyLabel(trApp('Enviando...', 'Uploading...'));
      setDriveError(null);
      try {
        const folderId = await findOrCreateNexusFolder(driveToken, drivePrefsRef.current.folderId);
        const existing = await findDriveSyncFile(driveToken, folderId, drivePrefsRef.current.fileId);

        const [portableUniverse, portableAppearance] = await Promise.all([
          buildPortableExport(universeRef.current),
          buildPortableAppearance(appearanceRef.current),
        ]);
        const updatedAt = new Date().toISOString();
        const deviceName = desktopInfo?.deviceName || getBrowserDeviceLabel();
        const envelope = buildDriveSyncEnvelope(
          portableUniverse,
          portableAppearance,
          deviceName,
          updatedAt
        );
        const uploaded = await uploadDriveSyncFile(driveToken, {
          folderId,
          fileId: existing?.id ?? null,
          json: JSON.stringify(envelope),
          updatedAt,
          deviceName,
        });

        setDriveRemoteMeta(uploaded);
        driveDirtyRef.current = false;
        setDriveDirty(false);
        updateDrivePrefs({
          folderId,
          fileId: uploaded.id,
          lastSyncedAt: updatedAt,
          lastSyncedRemoteTime: uploaded.updatedAtProp || uploaded.modifiedTime || updatedAt,
          lastSyncedDevice: deviceName,
        });
        if (!opts?.silent) {
          notify(
            trApp(
              'Universo completo e visual enviados para o Google Drive.',
              'Full universe and visuals uploaded to Google Drive.'
            )
          );
        }
        return true;
      } catch (err) {
        handleDriveApiError(
          err,
          'Falha ao enviar o backup para o Google Drive.',
          'Failed to upload backup to Google Drive.'
        );
        if (!opts?.silent) {
          notify(
            trApp(
              'Não foi possível enviar para o Google Drive.',
              'Could not upload to Google Drive.'
            )
          );
        }
        return false;
      } finally {
        driveInFlightRef.current = false;
        setDriveBusy(false);
        setDriveBusyLabel(null);
      }
    },
    [desktopInfo, driveToken, handleDriveApiError, notify, trApp, updateDrivePrefs]
  );

  const handleDrivePull = useCallback(
    async (opts?: { silent?: boolean; knownMeta?: DriveFileMetadata | null }): Promise<boolean> => {
      if (!driveToken || driveInFlightRef.current) return false;
      driveInFlightRef.current = true;
      setDriveBusy(true);
      setDriveBusyLabel(trApp('Baixando...', 'Downloading...'));
      setDriveError(null);
      try {
        const folderId = await findOrCreateNexusFolder(driveToken, drivePrefsRef.current.folderId);
        const meta =
          opts?.knownMeta ?? (await findDriveSyncFile(driveToken, folderId, drivePrefsRef.current.fileId));
        if (!meta) {
          setDriveRemoteMeta(null);
          updateDrivePrefs({ folderId, fileId: null });
          if (!opts?.silent) {
            notify(
              trApp(
                'Nenhum backup encontrado no Google Drive.',
                'No backup found on Google Drive.'
              )
            );
          }
          return false;
        }

        const rawJson = await downloadDriveSyncFile(driveToken, meta.id);
        const parsed = parseDriveSyncEnvelope(rawJson);
        if (!parsed) {
          setDriveError(
            trApp(
              'O arquivo salvo no Google Drive está inválido ou corrompido.',
              'The backup file on Google Drive is invalid or corrupted.'
            )
          );
          return false;
        }

        suppressDriveDirtyUntilRef.current = Date.now() + 1200;
        suppressNextSyncPushRef.current = true;
        dirtyForSyncRef.current = false;
        driveDirtyRef.current = false;
        setDriveDirty(false);

        await replaceUniverseInDb(parsed.data);
        const hydrated = (await loadUniverseFromDb()) ?? parsed.data;
        setUniverse(hydrated);
        setSelectedNodeId(null);
        setFocusedGalaxyId(null);

        const fit = computeFitCamera(
          hydrated.nodes,
          window.innerWidth,
          window.innerHeight - 56,
          110,
          hydrated.galaxies
        );
        cameraSeqRef.current += 1;
        currentCameraRef.current = fit;
        setZoomReadout(fit.zoom);
        setTargetCamera({ camera: fit, seq: cameraSeqRef.current });

        if (parsed.appearance) {
          const restoredAppearance = await applyPortableAppearance(parsed.appearance);
          setAppearance(restoredAppearance);
          applyThemeCssVariables(restoredAppearance);
        }

        const nowIso = new Date().toISOString();
        setDriveRemoteMeta(meta);
        updateDrivePrefs({
          folderId,
          fileId: meta.id,
          lastSyncedAt: nowIso,
          lastSyncedRemoteTime: parsed.updatedAt || meta.updatedAtProp || meta.modifiedTime || nowIso,
          lastSyncedDevice: parsed.deviceName || meta.deviceNameProp || null,
        });
        void refreshStorageHealth();

        if (!opts?.silent) {
          notify(
            trApp(
              'Universo e visual restaurados do Google Drive.',
              'Universe and visuals restored from Google Drive.'
            )
          );
        }
        return true;
      } catch (err) {
        handleDriveApiError(
          err,
          'Falha ao baixar os dados do Google Drive.',
          'Failed to download data from Google Drive.'
        );
        if (!opts?.silent) {
          notify(
            trApp(
              'Não foi possível baixar do Google Drive.',
              'Could not download from Google Drive.'
            )
          );
        }
        return false;
      } finally {
        driveInFlightRef.current = false;
        setDriveBusy(false);
        setDriveBusyLabel(null);
      }
    },
    [driveToken, handleDriveApiError, notify, refreshStorageHealth, trApp, updateDrivePrefs]
  );

  const handleDriveSyncNow = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!driveToken || driveInFlightRef.current) return;
      const metaResult = await refreshDriveMetadata(driveToken);
      if (!metaResult) return;

      const decision = decideDriveSyncAction({
        remoteExists: Boolean(metaResult.meta),
        remoteModifiedTime: metaResult.meta?.modifiedTime ?? null,
        remoteUpdatedAt: metaResult.meta?.updatedAtProp ?? null,
        lastSyncedRemoteTime: drivePrefsRef.current.lastSyncedRemoteTime,
        lastSyncedAt: drivePrefsRef.current.lastSyncedAt,
        hasLocalDirtyChanges: driveDirtyRef.current,
      });

      if (decision === 'pull') {
        await handleDrivePull({ silent: opts?.silent, knownMeta: metaResult.meta });
      } else if (decision === 'push') {
        await handleDrivePush({ silent: opts?.silent });
      } else if (!opts?.silent) {
        notify(
          trApp(
            'Seu Google Drive já está em dia.',
            'Your Google Drive is already up to date.'
          )
        );
      }
    },
    [driveToken, handleDrivePull, handleDrivePush, notify, refreshDriveMetadata, trApp]
  );

  const handleDriveDeleteBackup = useCallback(async () => {
    if (!driveToken || !driveRemoteMeta || driveInFlightRef.current) return;
    driveInFlightRef.current = true;
    setDriveBusy(true);
    setDriveBusyLabel(trApp('Excluindo...', 'Deleting...'));
    setDriveError(null);
    try {
      await deleteDriveSyncFile(driveToken, driveRemoteMeta.id);
      setDriveRemoteMeta(null);
      updateDrivePrefs({
        fileId: null,
        lastSyncedRemoteTime: null,
      });
      notify(
        trApp(
          'Backup removido do Google Drive. Seus dados locais continuam salvos.',
          'Backup removed from Google Drive. Your local data remains intact.'
        )
      );
    } catch (err) {
      handleDriveApiError(
        err,
        'Falha ao excluir o backup no Google Drive.',
        'Failed to delete backup from Google Drive.'
      );
    } finally {
      driveInFlightRef.current = false;
      setDriveBusy(false);
      setDriveBusyLabel(null);
    }
  }, [driveRemoteMeta, driveToken, handleDriveApiError, notify, trApp, updateDrivePrefs]);

  const handleDriveSignIn = useCallback(async () => {
    setDriveError(null);
    try {
      const res = await signInWithGoogleDrive();
      if (!res) return;
      setDriveUser(res.user);
      setDriveToken(res.accessToken);
      setDriveNeedsReauth(false);
      await refreshDriveMetadata(res.accessToken);
      notify(
        trApp(
          'Conectado ao Google Drive com sucesso.',
          'Connected to Google Drive successfully.'
        )
      );
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setDriveError(
        err instanceof Error && err.message
          ? err.message
          : trApp(
              'Não foi possível autenticar com o Google Drive.',
              'Could not authenticate with Google Drive.'
            )
      );
    }
  }, [notify, refreshDriveMetadata, trApp]);

  const handleDriveSignOut = useCallback(async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setDriveToken(null);
    setDriveNeedsReauth(false);
    setDriveRemoteMeta(null);
    setDriveError(null);
    setDriveNextSyncAt(null);
    notify(trApp('Desconectado do Google Drive.', 'Signed out of Google Drive.'));
  }, [notify, trApp]);

  // Monitora sessão do Firebase Auth (mantendo token de acesso apenas em memória)
  useEffect(() => {
    return initGoogleAuth(
      (user, accessToken) => {
        setDriveUser(user);
        setDriveToken(accessToken);
        setDriveNeedsReauth(false);
      },
      (signedInUser) => {
        setDriveUser(signedInUser);
        setDriveToken(null);
        setDriveNeedsReauth(Boolean(signedInUser));
      }
    );
  }, []);

  // Marca alterações locais em dados ou visual para sincronização com Google Drive
  useEffect(() => {
    if (!dbReady) return;
    if (!driveBootDoneRef.current) {
      driveBootDoneRef.current = true;
      return;
    }
    if (Date.now() < suppressDriveDirtyUntilRef.current) {
      return;
    }
    driveDirtyRef.current = true;
    setDriveDirty(true);
    setDriveEditSeq((seq) => seq + 1);
  }, [dbReady, universe, appearance]);

  // Agendamento automático por tempo (intervalo decidido pelo usuário)
  useEffect(() => {
    if (!dbReady || !driveToken || driveNeedsReauth || drivePrefs.mode !== 'interval') {
      setDriveNextSyncAt(null);
      return;
    }
    const intervalMs = Math.max(1, drivePrefs.intervalMinutes) * 60_000;
    setDriveNextSyncAt(Date.now() + intervalMs);
    const id = window.setInterval(() => {
      setDriveNextSyncAt(Date.now() + intervalMs);
      void handleDriveSyncNow({ silent: true });
    }, intervalMs);
    return () => {
      window.clearInterval(id);
    };
  }, [dbReady, driveToken, driveNeedsReauth, drivePrefs.mode, drivePrefs.intervalMinutes, handleDriveSyncNow]);

  // Sincronização automática 15s após editar (modo "Ao editar")
  useEffect(() => {
    if (!dbReady || !driveToken || driveNeedsReauth || drivePrefs.mode !== 'on_edit') {
      return;
    }
    if (driveEditSeq === 0 || !driveDirtyRef.current) return;
    const timer = window.setTimeout(() => {
      void handleDriveSyncNow({ silent: true });
    }, 15_000);
    return () => window.clearTimeout(timer);
  }, [dbReady, driveToken, driveNeedsReauth, drivePrefs.mode, driveEditSeq, handleDriveSyncNow]);

  const handleChooseSyncFolder = async () => {
    const res = await chooseDesktopSyncFolder();
    if (!res || res.status === 'cancelled') return;
    if (res.status !== 'ok') {
      notify(
        trApp(
          'Não foi possível configurar a pasta sincronizada.',
          'Could not configure the synced folder.'
        )
      );
      return;
    }
    const status = await getDesktopSyncStatus();
    if (status) setSyncStatus(status);
    notify(
      trApp(
        'Pasta sincronizada conectada. Verificando dados...',
        'Synced folder connected. Checking data...'
      )
    );
    await runSmartSyncCheck({ silent: false });
  };

  const handleToggleAutoSync = async (enabled: boolean) => {
    const next = await updateDesktopSyncConfig({ autoSync: enabled });
    if (next) setSyncStatus(next);
  };

  const handleClearSyncFolder = async () => {
    const next = await clearDesktopSyncFolder();
    if (next) setSyncStatus(next);
    dirtyForSyncRef.current = false;
    notify(
      trApp(
        'Sincronização de pasta desativada.',
        'Folder sync disconnected.'
      )
    );
  };

  const handleRevealSyncFolder = async () => {
    const ok = await revealDesktopSyncFolder();
    if (!ok) {
      notify(
        trApp(
          'Não foi possível abrir a pasta sincronizada.',
          'Could not open the synced folder.'
        )
      );
    }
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
    notify(trApp('Universo de exemplo restaurado.', 'Sample universe restored.'));
  };

  const handleExportToComputer = async () => {
    try {
      const outcome = await saveUniverseToComputerFile(universe);
      if (outcome === 'saved_picker') {
        notify(trApp('Arquivo salvo diretamente no computador.', 'File saved directly to computer.'));
      } else if (outcome === 'downloaded') {
        notify(trApp('Backup JSON baixado.', 'JSON backup downloaded.'));
      }
    } catch {
      notify(trApp('Erro ao gerar backup local.', 'Failed to create local backup.'));
    }
  };

  const handleRequestPersist = async () => {
    const granted = await requestPersistentLocalStorage();
    await refreshStorageHealth();
    if (granted) {
      notify(
        trApp(
          'Armazenamento local protegido contra limpeza automática.',
          'Local storage protected from automatic clearing.'
        )
      );
    } else {
      notify(
        trApp(
          'O navegador gerencia a proteção conforme o uso do site.',
          'The browser manages storage persistence based on site usage.'
        )
      );
    }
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
        notify(
          trApp(
            `Imagem "${file.name}" definida como plano de fundo.`,
            `Image "${file.name}" set as background.`
          )
        );
      } catch {
        notify(
          trApp(
            'Não foi possível salvar a imagem de plano de fundo.',
            'Could not save the background image.'
          )
        );
      }
    },
    [notify, refreshStorageHealth, trApp]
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
    setAppearance((prev) => {
      const next = {
        ...DEFAULT_APPEARANCE,
        language: prev.language,
        weeklyReviewSchedule: prev.weeklyReviewSchedule,
      };
      void dbSaveAppearanceSettings(next);
      return next;
    });
    notify(trApp('Aparência padrão restaurada.', 'Default appearance restored.'));
  }, [notify, refreshStorageHealth, trApp]);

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

  const unifiedLibraryItems = useMemo(() => buildUnifiedLibrary(universe), [universe]);

  const attachmentCount = unifiedLibraryItems.length;

  const selectedNode = selectedNodeId
    ? universe.nodes.find((n) => n.id === selectedNodeId) ?? null
    : null;
  const selectedConnection = selectedConnectionId
    ? universe.connections.find((c) => c.id === selectedConnectionId) ?? null
    : null;
  const selectedConnSource = selectedConnection
    ? universe.nodes.find((n) => n.id === selectedConnection.sourceNodeId) ?? null
    : null;
  const selectedConnTarget = selectedConnection
    ? universe.nodes.find((n) => n.id === selectedConnection.targetNodeId) ?? null
    : null;

  return (
    <I18nProvider language={appearance.language}>
      <div
        data-db-engine={storageHealth?.engine ?? 'indexeddb'}
        data-db-ready={dbReady ? 'true' : 'false'}
        data-desktop-mode={desktopInfo ? 'electron' : 'web'}
        data-theme-preset={appearance.themePreset}
        className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--nexus-bg)] text-[#E6EDF7]"
      >
      {!(
        activeScreen === 'universe' &&
        appearance.cinematic.enabled &&
        appearance.cinematic.hideHud &&
        !selectedNode
      ) && (
        <TopBar
          activeScreen={activeScreen}
          dueCount={totalDueCount}
          onNavigate={(screen) => {
            if (screen === 'review') setReviewFocus(null);
            if (screen === 'library') setLibraryLinkingNodeId(null);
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
      )}

      {activeScreen === 'universe' && (
        <div key="screen-universe" className="relative flex-1 overflow-hidden animate-screen-in">
          <UniverseCanvas
            galaxies={universe.galaxies}
            nodes={universe.nodes}
            connections={universe.connections}
            masteries={masteries}
            galaxySummaries={galaxySummaries}
            selectedNodeId={selectedNodeId}
            selectedConnectionId={selectedConnectionId}
            multiSelectedIds={multiSelectedIds}
            focusedGalaxyId={focusedGalaxyId}
            statusFilter={statusFilter}
            connectMode={connectMode}
            connectSourceId={connectSourceId}
            multiSelectMode={multiSelectMode}
            appearance={appearance}
            targetCamera={targetCamera}
            onSelectNode={(id) => {
              setSelectedNodeId(id);
            }}
            onSelectConnection={(connId) => {
              setSelectedConnectionId(connId);
            }}
            onToggleMultiSelectNode={handleToggleMultiSelectNode}
            onSetMultiSelectedIds={handleSetMultiSelectedIds}
            onMoveNodes={handleMoveNodes}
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
            multiSelectMode={multiSelectMode}
            multiSelectedCount={multiSelectedIds.length}
            semanticZoom={appearance.semanticZoom}
            cinematic={appearance.cinematic}
            zoom={zoomReadout}
            overallScore={overallScore}
            totalDueCount={totalDueCount}
            onSearchSelect={handleLocateNode}
            onFocusGalaxy={handleFocusGalaxy}
            onCreateGalaxy={() => setShowCreateGalaxy(true)}
            onStatusFilterChange={setStatusFilter}
            onToggleConnectMode={() => {
              setConnectMode((prev) => {
                const next = !prev;
                if (next) {
                  setMultiSelectMode(false);
                  setMultiSelectedIds([]);
                }
                return next;
              });
              setConnectSourceId(null);
            }}
            onToggleMultiSelectMode={() => {
              setMultiSelectMode((prev) => {
                const next = !prev;
                if (next) {
                  setConnectMode(false);
                  setConnectSourceId(null);
                  setSelectedNodeId(null);
                } else {
                  setMultiSelectedIds([]);
                }
                return next;
              });
            }}
            onClearMultiSelection={() => setMultiSelectedIds([])}
            onToggleSemanticZoom={() => {
              const nextEnabled = !appearance.semanticZoom;
              handleChangeAppearance({ semanticZoom: nextEnabled });
              notify(
                nextEnabled
                  ? trApp('Visualização por zoom ativada.', 'Zoom-level view enabled.')
                  : trApp('Todos os astros visíveis em qualquer zoom.', 'All astros visible at any zoom.')
              );
            }}
            onUpdateCinematic={(patch) => {
              const nextCinematic = { ...appearance.cinematic, ...patch };
              handleChangeAppearance({ cinematic: nextCinematic });
              if ('enabled' in patch && Object.keys(patch).length === 1) {
                notify(
                  nextCinematic.enabled
                    ? trApp('Modo cinemático ativado.', 'Cinematic mode enabled.')
                    : trApp('Modo cinemático desativado.', 'Cinematic mode disabled.')
                );
              }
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
              setReviewFocus(null);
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
              allQuestions={universe.questions}
              libraryItems={unifiedLibraryItems}
              reviewHistory={universe.reviewHistory.filter((h) => h.nodeId === selectedNode.id)}
              learningStates={universe.learningStates}
              activeTab={panelTab}
              appearance={appearance}
              onTabChange={setPanelTab}
              onClose={() => setSelectedNodeId(null)}
              onFocusNode={handleLocateNode}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={(id) => setPendingDeleteNodeId(id)}
              onAddSubtopic={(galaxyId, parentId) =>
                setCreateNodeConfig({
                  open: true,
                  galaxyId,
                  parentId,
                  position: null,
                })
              }
              onAddConnection={handleAddConnection}
              onUpdateConnection={handleUpdateConnection}
              onDeleteConnection={handleDeleteConnection}
              onSaveNote={handleSaveNote}
              onAddAttachmentBlob={(nid, file, kind) => {
                void handleAddAttachmentBlob(nid, file, kind);
              }}
              onDeleteAttachment={handleDeleteAttachment}
              onToggleFileNodeLink={handleToggleFileNodeLink}
              onOpenFileInLibrary={handleOpenFileInLibrary}
              onCreateQuestion={(q, files) => {
                void handleCreateQuestion(q, files);
              }}
              onUpdateQuestion={(id, patch, newFiles, removedIds) => {
                void handleUpdateQuestion(id, patch, newFiles, removedIds);
              }}
              onDeleteQuestion={handleDeleteQuestion}
              onStartReviewNode={(nodeId, scope = 'self') => {
                setReviewFocus({ nodeId, scope });
                setActiveScreen('review');
              }}
              onNotify={notify}
            />
          )}

          {selectedConnection && selectedConnSource && selectedConnTarget && !selectedNode && (
            <ConnectionPopover
              connection={selectedConnection}
              sourceNode={selectedConnSource}
              targetNode={selectedConnTarget}
              onUpdate={(connId, patch) => {
                handleUpdateConnection(connId, patch);
              }}
              onDelete={handleDeleteConnection}
              onClose={() => setSelectedConnectionId(null)}
            />
          )}
        </div>
      )}

      {activeScreen === 'review' && (
        <ReviewScreen
          galaxies={universe.galaxies}
          nodes={universe.nodes}
          connections={universe.connections}
          questions={universe.questions}
          learningStates={universe.learningStates}
          initialFocus={reviewFocus}
          weeklySchedule={appearance.weeklyReviewSchedule}
          onChangeWeeklySchedule={(nextSchedule) =>
            handleChangeAppearance({ weeklyReviewSchedule: nextSchedule })
          }
          onRateQuestion={handleRateQuestion}
          onLocateNode={handleLocateNode}
          onBackToUniverse={() => setActiveScreen('universe')}
        />
      )}

      {activeScreen === 'calendar' && (
        <CalendarScreen
          galaxies={universe.galaxies}
          nodes={universe.nodes}
          questions={universe.questions}
          learningStates={universe.learningStates}
          reviewHistory={universe.reviewHistory}
          onRescheduleQuestions={handleRescheduleQuestions}
          onUndoReschedule={handleUndoReschedule}
          canUndoReschedule={rescheduleUndoStack.length > 0}
          onLocateNode={handleLocateNode}
          onStartReviewNode={(nodeId) => {
            setReviewFocus({ nodeId, scope: 'self' });
            setActiveScreen('review');
          }}
          onOpenUniverse={() => setActiveScreen('universe')}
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
          syncStatus={syncStatus}
          syncBusy={syncBusy}
          googleDrive={{
            user: driveUser,
            hasToken: Boolean(driveToken),
            needsReauth: driveNeedsReauth,
            prefs: drivePrefs,
            remoteMeta: driveRemoteMeta,
            busy: driveBusy,
            busyLabel: driveBusyLabel,
            error: driveError,
            nextSyncAt: driveNextSyncAt,
            hasLocalDirtyChanges: driveDirty,
            onSignIn: () => {
              void handleDriveSignIn();
            },
            onSignOut: () => {
              void handleDriveSignOut();
            },
            onRefreshMeta: () => {
              void refreshDriveMetadata();
            },
            onSyncNow: () => {
              void handleDriveSyncNow({ silent: false });
            },
            onPush: () => {
              void handleDrivePush({ silent: false });
            },
            onPull: () => {
              void handleDrivePull({ silent: false });
            },
            onDeleteBackup: () => {
              void handleDriveDeleteBackup();
            },
            onUpdatePrefs: (patch) => {
              updateDrivePrefs(patch);
            },
            onClearError: () => setDriveError(null),
          }}
          onLocateNode={handleLocateNode}
          onStartReviewNode={(nodeId) => {
            setReviewFocus({ nodeId, scope: 'self' });
            setActiveScreen('review');
          }}
          onStartReviewAll={() => {
            setReviewFocus(null);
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
          onChooseSyncFolder={
            desktopInfo
              ? () => {
                  void handleChooseSyncFolder();
                }
              : undefined
          }
          onSyncNow={
            desktopInfo
              ? () => {
                  void runSmartSyncCheck({ silent: false });
                }
              : undefined
          }
          onPushSync={
            desktopInfo
              ? () => {
                  void pushToSyncFolder({ force: true, silent: false });
                }
              : undefined
          }
          onPullSync={
            desktopInfo
              ? () => {
                  void pullFromSyncFolder({ silent: false });
                }
              : undefined
          }
          onToggleAutoSync={
            desktopInfo
              ? (enabled) => {
                  void handleToggleAutoSync(enabled);
                }
              : undefined
          }
          onRevealSyncFolder={
            desktopInfo
              ? () => {
                  void handleRevealSyncFolder();
                }
              : undefined
          }
          onClearSyncFolder={
            desktopInfo
              ? () => {
                  void handleClearSyncFolder();
                }
              : undefined
          }
          onRequestPersist={() => {
            void handleRequestPersist();
          }}
          onResetSeed={handleResetSeed}
        />
      )}

      {activeScreen === 'library' && (
        <LibraryScreen
          universe={universe}
          initialSelectedFileId={libraryFocusFileId}
          linkingTargetNodeId={libraryLinkingNodeId}
          onClearInitialSelection={() => setLibraryFocusFileId(null)}
          onExitLinkingMode={() => setLibraryLinkingNodeId(null)}
          onUploadStandaloneFiles={(files) => {
            void handleAddLibraryFiles(files);
          }}
          onToggleFileNodeLink={handleToggleFileNodeLink}
          onDeleteFile={handleDeleteLibraryFile}
          onOpenNodeNotes={handleOpenNodeNotes}
        />
      )}

      {activeScreen === 'settings' && (
        <SettingsScreen
          appearance={appearance}
          galaxies={universe.galaxies}
          nodeCount={universe.nodes.length}
          onChangeAppearance={handleChangeAppearance}
          onUploadBackground={(file) => {
            void handleUploadBackground(file);
          }}
          onClearBackground={handleClearBackground}
          onResetAppearance={handleResetAppearance}
          onRandomizeAllNodeSkins={handleRandomizeAllNodeSkins}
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

      {pendingDeleteNodeId && (
        <DeleteNodeModal
          universe={universe}
          nodeId={pendingDeleteNodeId}
          onClose={() => setPendingDeleteNodeId(null)}
          onConfirm={handleDeleteNode}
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
    </I18nProvider>
  );
}
