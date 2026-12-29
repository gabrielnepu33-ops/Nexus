import type {
  KnowledgeConnection,
  KnowledgeNode,
  NoteAttachment,
  UniverseData,
} from '../types/nexus';

export type LibraryFileCategory = 'pdf' | 'image' | 'text' | 'file';

export function isPdfLike(att: Pick<NoteAttachment, 'name' | 'mimeType'>): boolean {
  return (
    att.mimeType?.toLowerCase() === 'application/pdf' ||
    /\.pdf$/i.test(att.name)
  );
}

export function isImageLike(att: Pick<NoteAttachment, 'name' | 'mimeType' | 'kind'>): boolean {
  if (att.kind === 'image') return true;
  if (att.mimeType?.toLowerCase().startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(att.name);
}

export function isTextLike(att: Pick<NoteAttachment, 'name' | 'mimeType'>): boolean {
  const mime = (att.mimeType ?? '').toLowerCase();
  if (mime.startsWith('text/')) return true;
  if (mime === 'application/json' || mime === 'application/xml') return true;
  return /\.(txt|md|markdown|csv|tsv|json|log|yaml|yml|xml|ini|rst)$/i.test(att.name);
}

export function classifyLibraryCategory(
  att: Pick<NoteAttachment, 'name' | 'mimeType' | 'kind'>
): LibraryFileCategory {
  if (isPdfLike(att)) return 'pdf';
  if (isImageLike(att)) return 'image';
  if (isTextLike(att)) return 'text';
  return 'file';
}

export interface UnifiedLibraryItem {
  id: string;
  attachment: NoteAttachment;
  category: LibraryFileCategory;
  /** Astro onde o arquivo foi originalmente enviado (null se enviado diretamente na Biblioteca). */
  originNodeId: string | null;
  originGalaxyId: string | null;
  /** Todos os astros vinculados (dono original + todos que possuem referência em libraryRefs). */
  linkedNodeIds: string[];
  /** Astros que apenas referenciam o arquivo (sem serem o dono original). */
  referencedByNodeIds: string[];
  /** Verdadeiro quando o arquivo não está vinculado a nenhum astro (avulso). */
  isStandalone: boolean;
  /** Verdadeiro quando o arquivo está vinculado a 2 ou mais astros. */
  isShared: boolean;
}

export interface NodeResolvedMaterial {
  id: string;
  attachment: NoteAttachment;
  category: LibraryFileCategory;
  isReference: boolean;
  originNodeId: string | null;
  linkedNodeIds: string[];
}

export function buildUnifiedLibrary(universe: UniverseData): UnifiedLibraryItem[] {
  const nodeMap = new Map<string, KnowledgeNode>(universe.nodes.map((n) => [n.id, n]));
  const itemsById = new Map<
    string,
    {
      attachment: NoteAttachment;
      originNodeId: string | null;
      refSet: Set<string>;
    }
  >();

  // 1) Arquivos avulsos ou promovidos à Biblioteca
  for (const file of universe.libraryFiles ?? []) {
    if (!itemsById.has(file.id)) {
      itemsById.set(file.id, {
        attachment: file,
        originNodeId: null,
        refSet: new Set<string>(),
      });
    }
  }

  // 2) Anexos enviados diretamente em cada astro
  for (const note of Object.values(universe.notes)) {
    const validOrigin = nodeMap.has(note.nodeId) ? note.nodeId : null;
    for (const att of note.attachments ?? []) {
      const existing = itemsById.get(att.id);
      if (existing) {
        if (!existing.originNodeId && validOrigin) {
          existing.originNodeId = validOrigin;
        }
      } else {
        itemsById.set(att.id, {
          attachment: att,
          originNodeId: validOrigin,
          refSet: new Set<string>(),
        });
      }
    }
  }

  // 3) Referências cruzadas (note.libraryRefs)
  for (const note of Object.values(universe.notes)) {
    if (!nodeMap.has(note.nodeId)) continue;
    for (const refId of note.libraryRefs ?? []) {
      const target = itemsById.get(refId);
      if (!target) continue;
      if (target.originNodeId !== note.nodeId) {
        target.refSet.add(note.nodeId);
      }
    }
  }

  const unified: UnifiedLibraryItem[] = [];
  for (const [id, entry] of itemsById.entries()) {
    const linkedSet = new Set<string>();
    if (entry.originNodeId) linkedSet.add(entry.originNodeId);
    for (const r of entry.refSet) linkedSet.add(r);
    const linkedNodeIds = Array.from(linkedSet);
    const referencedByNodeIds = Array.from(entry.refSet);
    const originNode = entry.originNodeId ? nodeMap.get(entry.originNodeId) : undefined;

    unified.push({
      id,
      attachment: entry.attachment,
      category: classifyLibraryCategory(entry.attachment),
      originNodeId: entry.originNodeId,
      originGalaxyId: originNode?.galaxyId ?? null,
      linkedNodeIds,
      referencedByNodeIds,
      isStandalone: linkedNodeIds.length === 0,
      isShared: linkedNodeIds.length > 1,
    });
  }

  // Ordena dos mais recentes para os mais antigos
  unified.sort((a, b) => {
    const ta = Date.parse(a.attachment.addedAt || '') || 0;
    const tb = Date.parse(b.attachment.addedAt || '') || 0;
    return tb - ta;
  });

  return unified;
}

export function getMaterialsForNode(
  nodeId: string,
  unifiedItems: UnifiedLibraryItem[],
  noteLibraryRefs?: string[]
): NodeResolvedMaterial[] {
  const refSet = new Set(noteLibraryRefs ?? []);
  const result: NodeResolvedMaterial[] = [];
  for (const item of unifiedItems) {
    const isOwner = item.originNodeId === nodeId;
    const isRef = !isOwner && refSet.has(item.id);
    if (!isOwner && !isRef) continue;
    result.push({
      id: item.id,
      attachment: item.attachment,
      category: item.category,
      isReference: isRef,
      originNodeId: item.originNodeId,
      linkedNodeIds: item.linkedNodeIds,
    });
  }
  return result;
}

/**
 * Calcula quais anexos de um nó excluído devem ser promovidos para libraryFiles
 * em vez de apagados, preservando referências ativas em outros astros.
 */
export function findAttachmentsToPromoteOnNodeDelete(
  universe: UniverseData,
  deletedNodeId: string
): { promoteIds: string[]; deleteIds: string[] } {
  const note = universe.notes[deletedNodeId];
  const ownedIds = (note?.attachments ?? []).map((a) => a.id);
  if (ownedIds.length === 0) return { promoteIds: [], deleteIds: [] };

  const referencedElsewhere = new Set<string>();
  for (const otherNote of Object.values(universe.notes)) {
    if (otherNote.nodeId === deletedNodeId) continue;
    for (const refId of otherNote.libraryRefs ?? []) {
      referencedElsewhere.add(refId);
    }
  }

  const promoteIds: string[] = [];
  const deleteIds: string[] = [];
  for (const id of ownedIds) {
    if (referencedElsewhere.has(id)) promoteIds.push(id);
    else deleteIds.push(id);
  }
  return { promoteIds, deleteIds };
}

/* ------------------------------------------------------------------ */
/*  Layout lógico simples (sem formato interplanetário)               */
/* ------------------------------------------------------------------ */

export interface LogicalGraphNode {
  id: string;
  kind: 'astro' | 'file';
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  sublabel: string;
  accentColor: string;
  astro?: KnowledgeNode;
  file?: UnifiedLibraryItem;
  linkedCount: number;
}

export interface LogicalGraphEdge {
  id: string;
  kind: 'owns' | 'refs' | 'knowledge';
  sourceId: string;
  targetId: string;
  label?: string;
}

export interface LogicalGraphLayout {
  width: number;
  height: number;
  nodes: LogicalGraphNode[];
  edges: LogicalGraphEdge[];
  standaloneHeaderY: number | null;
}

const ASTRO_W = 206;
const ASTRO_H = 54;
const FILE_W = 236;
const FILE_H = 58;
const ROW_GAP = 16;

export function buildLogicalGraph(params: {
  universe: UniverseData;
  items: UnifiedLibraryItem[];
  galaxyFilter: string | 'all';
  onlyWithFiles?: boolean;
}): LogicalGraphLayout {
  const { universe, items, galaxyFilter, onlyWithFiles = false } = params;
  const galaxyMap = new Map(universe.galaxies.map((g) => [g.id, g]));

  // Quais arquivos estão ligados a quais astros
  const fileIdsWithGalaxyMatch = new Set<string>();
  const astroIdsWithAnyFile = new Set<string>();
  for (const item of items) {
    for (const nid of item.linkedNodeIds) {
      astroIdsWithAnyFile.add(nid);
    }
    if (galaxyFilter === 'all') {
      fileIdsWithGalaxyMatch.add(item.id);
    } else if (item.isStandalone) {
      fileIdsWithGalaxyMatch.add(item.id);
    } else {
      const touchesGalaxy = item.linkedNodeIds.some((nid) => {
        const node = universe.nodes.find((n) => n.id === nid);
        return node?.galaxyId === galaxyFilter;
      });
      if (touchesGalaxy) fileIdsWithGalaxyMatch.add(item.id);
    }
  }

  const visibleFiles = items.filter((item) => fileIdsWithGalaxyMatch.has(item.id));
  const visibleFileNodeLinks = new Set<string>();
  for (const f of visibleFiles) {
    for (const nid of f.linkedNodeIds) visibleFileNodeLinks.add(nid);
  }

  const visibleAstros = universe.nodes
    .filter((node) => {
      if (galaxyFilter !== 'all' && node.galaxyId !== galaxyFilter) {
        return visibleFileNodeLinks.has(node.id);
      }
      if (onlyWithFiles && !astroIdsWithAnyFile.has(node.id)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.galaxyId !== b.galaxyId) return a.galaxyId.localeCompare(b.galaxyId);
      return a.name.localeCompare(b.name);
    });

  const astroX = 110;
  const fileX = 500;
  const topPad = 60;

  // Posiciona astros em coluna organizada por galáxia
  const graphNodes: LogicalGraphNode[] = [];
  const astroPos = new Map<string, LogicalGraphNode>();
  let cursorY = topPad;
  let lastGalaxyId: string | null = null;

  for (const astro of visibleAstros) {
    if (lastGalaxyId !== null && lastGalaxyId !== astro.galaxyId) {
      cursorY += 22; // pequeno respiro lógico entre galáxias
    }
    lastGalaxyId = astro.galaxyId;
    const galaxy = galaxyMap.get(astro.galaxyId);
    const linkedCount = visibleFiles.filter((f) => f.linkedNodeIds.includes(astro.id)).length;

    const gNode: LogicalGraphNode = {
      id: `astro:${astro.id}`,
      kind: 'astro',
      x: astroX,
      y: cursorY,
      width: ASTRO_W,
      height: ASTRO_H,
      label: astro.name,
      sublabel: galaxy?.name ?? '',
      accentColor: galaxy?.color ?? '#38BDF8',
      astro,
      linkedCount,
    };
    graphNodes.push(gNode);
    astroPos.set(astro.id, gNode);
    cursorY += ASTRO_H + ROW_GAP;
  }

  // Separa arquivos vinculados dos avulsos
  const linkedFiles = visibleFiles.filter((f) => f.linkedNodeIds.some((nid) => astroPos.has(nid)));
  const standaloneFiles = visibleFiles.filter((f) => !f.linkedNodeIds.some((nid) => astroPos.has(nid)));

  // Ordena arquivos vinculados pela média Y dos astros conectados para reduzir cruzamentos
  const linkedWithDesiredY = linkedFiles.map((file) => {
    const ys = file.linkedNodeIds
      .map((nid) => astroPos.get(nid))
      .filter((n): n is LogicalGraphNode => Boolean(n))
      .map((n) => n.y + n.height / 2);
    const avgY = ys.length > 0 ? ys.reduce((s, v) => s + v, 0) / ys.length : topPad;
    return { file, desiredY: avgY };
  });
  linkedWithDesiredY.sort((a, b) => a.desiredY - b.desiredY);

  let fileCursorY = topPad;
  const catColor = (cat: LibraryFileCategory) => {
    if (cat === 'pdf') return '#38BDF8';
    if (cat === 'image') return '#34D399';
    if (cat === 'text') return '#FBBF24';
    return '#94A3B8';
  };

  for (const { file, desiredY } of linkedWithDesiredY) {
    const y = Math.max(fileCursorY, desiredY - FILE_H / 2);
    graphNodes.push({
      id: `file:${file.id}`,
      kind: 'file',
      x: fileX,
      y,
      width: FILE_W,
      height: FILE_H,
      label: file.attachment.name,
      sublabel: file.category.toUpperCase(),
      accentColor: catColor(file.category),
      file,
      linkedCount: file.linkedNodeIds.length,
    });
    fileCursorY = y + FILE_H + ROW_GAP;
  }

  // Bloco visual de arquivos avulsos (não vinculados ainda)
  let standaloneHeaderY: number | null = null;
  if (standaloneFiles.length > 0) {
    const baseStandaloneY = Math.max(fileCursorY + 26, topPad);
    standaloneHeaderY = baseStandaloneY;
    let sY = baseStandaloneY + 28;
    for (const file of standaloneFiles) {
      graphNodes.push({
        id: `file:${file.id}`,
        kind: 'file',
        x: fileX,
        y: sY,
        width: FILE_W,
        height: FILE_H,
        label: file.attachment.name,
        sublabel: file.category.toUpperCase(),
        accentColor: catColor(file.category),
        file,
        linkedCount: 0,
      });
      sY += FILE_H + ROW_GAP;
    }
    fileCursorY = sY;
  }

  // Conexões lógicas: arquivo -> astro (owns = sólida, refs = tracejada)
  const edges: LogicalGraphEdge[] = [];
  for (const file of visibleFiles) {
    for (const nid of file.linkedNodeIds) {
      if (!astroPos.has(nid)) continue;
      edges.push({
        id: `edge:${file.id}:${nid}`,
        kind: file.originNodeId === nid ? 'owns' : 'refs',
        sourceId: `astro:${nid}`,
        targetId: `file:${file.id}`,
      });
    }
  }

  // Conexões lógicas entre astros (arcos sutis à esquerda)
  const seenKnowledgeEdges = new Set<string>();
  const addKnowledgeEdge = (conn: KnowledgeConnection) => {
    if (!astroPos.has(conn.sourceNodeId) || !astroPos.has(conn.targetNodeId)) return;
    if (seenKnowledgeEdges.has(conn.id)) return;
    seenKnowledgeEdges.add(conn.id);
    edges.push({
      id: `kconn:${conn.id}`,
      kind: 'knowledge',
      sourceId: `astro:${conn.sourceNodeId}`,
      targetId: `astro:${conn.targetNodeId}`,
      label: conn.label,
    });
  };
  for (const conn of universe.connections) {
    addKnowledgeEdge(conn);
  }

  const maxBottom = Math.max(
    420,
    cursorY + 40,
    fileCursorY + 60
  );

  return {
    width: fileX + FILE_W + 90,
    height: maxBottom,
    nodes: graphNodes,
    edges,
    standaloneHeaderY,
  };
}
