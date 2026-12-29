import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedUniverse } from '../data/seedUniverse';
import type { NoteAttachment } from '../types/nexus';
import {
  buildLogicalGraph,
  buildUnifiedLibrary,
  classifyLibraryCategory,
  findAttachmentsToPromoteOnNodeDelete,
  getMaterialsForNode,
} from './library';
import {
  extractLibraryIdFromOwner,
  isLibraryAttachmentOwner,
  makeLibraryAttachmentOwner,
} from './dbUtils';

const makeFile = (overrides: Partial<NoteAttachment> & { id: string; name: string }): NoteAttachment => ({
  mimeType: 'application/pdf',
  sizeBytes: 1024,
  dataUrl: 'blob:test',
  kind: 'file',
  addedAt: '2026-12-29T10:00:00.000Z',
  ...overrides,
});

test('library attachment owner helpers use lib: prefix accurately', () => {
  const owner = makeLibraryAttachmentOwner('lib_abc');
  assert.equal(owner, 'lib:lib_abc');
  assert.equal(isLibraryAttachmentOwner(owner), true);
  assert.equal(isLibraryAttachmentOwner('q:123'), false);
  assert.equal(isLibraryAttachmentOwner('node_1'), false);
  assert.equal(extractLibraryIdFromOwner(owner), 'lib_abc');
});

test('classifyLibraryCategory distinguishes pdf, image, text, and generic files', () => {
  assert.equal(classifyLibraryCategory({ name: 'artigo.pdf', mimeType: 'application/pdf', kind: 'file' }), 'pdf');
  assert.equal(classifyLibraryCategory({ name: 'diagrama.png', mimeType: 'image/png', kind: 'image' }), 'image');
  assert.equal(classifyLibraryCategory({ name: 'resumo.md', mimeType: 'text/markdown', kind: 'file' }), 'text');
  assert.equal(classifyLibraryCategory({ name: 'dados.json', mimeType: 'application/json', kind: 'file' }), 'text');
  assert.equal(classifyLibraryCategory({ name: 'pacote.zip', mimeType: 'application/zip', kind: 'file' }), 'file');
});

test('buildUnifiedLibrary merges owned attachments, standalone files, and cross-node references', () => {
  const universe = createSeedUniverse();
  const [n1, n2] = universe.nodes;
  assert.ok(n1 && n2);

  const sharedPdf = makeFile({ id: 'att_shared', name: 'apostila.pdf', addedAt: '2026-12-29T09:00:00.000Z' });
  const standaloneImg = makeFile({
    id: 'lib_img',
    name: 'esquema.png',
    mimeType: 'image/png',
    kind: 'image',
    addedAt: '2026-12-29T11:00:00.000Z',
  });

  universe.notes[n1.id] = {
    id: 'note_1',
    nodeId: n1.id,
    content: '',
    links: [],
    attachments: [sharedPdf],
    libraryRefs: [standaloneImg.id],
    updatedAt: '2026-12-29T09:00:00.000Z',
  };
  universe.notes[n2.id] = {
    id: 'note_2',
    nodeId: n2.id,
    content: '',
    links: [],
    attachments: [],
    libraryRefs: [sharedPdf.id],
    updatedAt: '2026-12-29T10:00:00.000Z',
  };
  universe.libraryFiles = [standaloneImg];

  const items = buildUnifiedLibrary(universe);
  assert.equal(items.length, 2);

  const pdfItem = items.find((i) => i.id === 'att_shared');
  assert.ok(pdfItem);
  assert.equal(pdfItem.originNodeId, n1.id);
  assert.deepEqual(pdfItem.linkedNodeIds, [n1.id, n2.id]);
  assert.equal(pdfItem.isShared, true);
  assert.equal(pdfItem.isStandalone, false);

  const imgItem = items.find((i) => i.id === 'lib_img');
  assert.ok(imgItem);
  assert.equal(imgItem.originNodeId, null);
  assert.deepEqual(imgItem.linkedNodeIds, [n1.id]);
  assert.equal(imgItem.isStandalone, false);

  const n2Materials = getMaterialsForNode(n2.id, items, universe.notes[n2.id].libraryRefs);
  assert.equal(n2Materials.length, 1);
  assert.equal(n2Materials[0].isReference, true);
  assert.equal(n2Materials[0].originNodeId, n1.id);
});

test('findAttachmentsToPromoteOnNodeDelete keeps files referenced by other nodes', () => {
  const universe = createSeedUniverse();
  const [n1, n2] = universe.nodes;
  assert.ok(n1 && n2);

  const keepFile = makeFile({ id: 'att_keep', name: 'compartilhado.pdf' });
  const dropFile = makeFile({ id: 'att_drop', name: 'exclusivo.pdf' });

  universe.notes[n1.id] = {
    id: 'note_1',
    nodeId: n1.id,
    content: '',
    links: [],
    attachments: [keepFile, dropFile],
    updatedAt: '2026-12-29T09:00:00.000Z',
  };
  universe.notes[n2.id] = {
    id: 'note_2',
    nodeId: n2.id,
    content: '',
    links: [],
    attachments: [],
    libraryRefs: [keepFile.id],
    updatedAt: '2026-12-29T09:30:00.000Z',
  };

  const plan = findAttachmentsToPromoteOnNodeDelete(universe, n1.id);
  assert.deepEqual(plan.promoteIds, ['att_keep']);
  assert.deepEqual(plan.deleteIds, ['att_drop']);
});

test('buildLogicalGraph places astros, linked files, standalone files, and reference edges', () => {
  const universe = createSeedUniverse();
  const [n1, n2] = universe.nodes;
  assert.ok(n1 && n2);

  const shared = makeFile({ id: 'f1', name: 'mapa.pdf' });
  const orphan = makeFile({ id: 'f2', name: 'rascunho.txt', mimeType: 'text/plain' });

  universe.notes[n1.id] = {
    id: 'note_1',
    nodeId: n1.id,
    content: '',
    links: [],
    attachments: [shared],
    updatedAt: '2026-12-29T09:00:00.000Z',
  };
  universe.notes[n2.id] = {
    id: 'note_2',
    nodeId: n2.id,
    content: '',
    links: [],
    attachments: [],
    libraryRefs: [shared.id],
    updatedAt: '2026-12-29T09:30:00.000Z',
  };
  universe.libraryFiles = [orphan];

  const items = buildUnifiedLibrary(universe);
  const graph = buildLogicalGraph({
    universe,
    items,
    galaxyFilter: 'all',
    onlyWithFiles: true,
  });

  assert.equal(graph.nodes.filter((n) => n.kind === 'astro').length, 2);
  assert.equal(graph.nodes.filter((n) => n.kind === 'file').length, 2);
  assert.ok(graph.standaloneHeaderY !== null);
  assert.ok(graph.edges.some((e) => e.kind === 'owns' && e.targetId === 'file:f1'));
  assert.ok(graph.edges.some((e) => e.kind === 'refs' && e.targetId === 'file:f1'));
});
