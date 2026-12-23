import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNodeDeletionPlan,
  countUniverseRecords,
  extractQuestionIdFromOwner,
  formatBytes,
  isQuestionAttachmentOwner,
  makeQuestionAttachmentOwner,
  stripNoteAttachmentPayloads,
  stripQuestionImagePayloads,
} from './dbUtils';
import { createSeedUniverse } from '../data/seedUniverse';

test('formatBytes exibe unidades legíveis em português', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2,0 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5,0 MB');
  assert.equal(formatBytes(2.5 * 1024 * 1024 * 1024), '2,5 GB');
  assert.equal(formatBytes(null), '—');
});

test('stripNoteAttachmentPayloads remove dataUrl pesado dos metadados', () => {
  const cleaned = stripNoteAttachmentPayloads({
    id: 'note_1',
    nodeId: 'n_1',
    content: 'Texto',
    links: [],
    attachments: [
      {
        id: 'att_1',
        name: 'foto.png',
        mimeType: 'image/png',
        sizeBytes: 90000,
        dataUrl: 'data:image/png;base64,AAAA',
        kind: 'image',
        addedAt: '2026-06-01T00:00:00Z',
      },
    ],
    updatedAt: '2026-06-01T00:00:00Z',
  });

  assert.equal(cleaned.attachments[0].dataUrl, '');
  assert.equal(cleaned.attachments[0].name, 'foto.png');
  assert.equal(cleaned.content, 'Texto');
});

test('buildNodeDeletionPlan reparenta filhos e coleta cascata completa sem perder subtópicos', () => {
  const seed = createSeedUniverse(new Date('2026-06-15T12:00:00Z'));
  const plan = buildNodeDeletionPlan(seed, 'n_dna');

  assert.ok(plan.target);
  assert.equal(plan.target?.id, 'n_dna');
  // Replicação era filha de DNA -> deve ser reparentada para Genética
  const reparented = plan.reparentedChildren.find((c) => c.id === 'n_rep');
  assert.ok(reparented);
  assert.equal(reparented?.parentId, 'n_gen');
  assert.equal(plan.removedQuestionIds.length, 3);
  assert.ok(plan.removedHistoryIds.length > 0);
});

test('countUniverseRecords contabiliza corretamente todas as tabelas do banco local', () => {
  const seed = createSeedUniverse(new Date('2026-06-15T12:00:00Z'));
  const counts = countUniverseRecords(seed);

  assert.equal(counts.galaxies, 3);
  assert.equal(counts.nodes, 22);
  assert.equal(counts.questions, 24);
  assert.equal(counts.reviewHistory, 43);
});

test('helpers de imagem de pergunta separam donos, limpam dataUrl e entram no plano de exclusão', () => {
  const owner = makeQuestionAttachmentOwner('q_123');
  assert.equal(isQuestionAttachmentOwner(owner), true);
  assert.equal(isQuestionAttachmentOwner('n_dna'), false);
  assert.equal(extractQuestionIdFromOwner(owner), 'q_123');

  const cleaned = stripQuestionImagePayloads({
    id: 'q_123',
    nodeId: 'n_dna',
    questionText: 'Qual base é exibida?',
    answerText: 'Adenina',
    questionType: 'open',
    difficulty: 2,
    createdAt: '2026-06-01T00:00:00Z',
    images: [
      {
        id: 'qimg_1',
        name: 'estrutura.png',
        mimeType: 'image/png',
        sizeBytes: 12000,
        dataUrl: 'data:image/png;base64,BBBB',
        kind: 'image',
        addedAt: '2026-06-01T00:00:00Z',
      },
    ],
  });
  assert.equal(cleaned.images?.[0].dataUrl, '');
  assert.equal(cleaned.images?.[0].name, 'estrutura.png');

  const seed = createSeedUniverse(new Date('2026-06-15T12:00:00Z'));
  const targetQ = seed.questions.find((q) => q.nodeId === 'n_dna');
  assert.ok(targetQ);
  targetQ.images = [
    {
      id: 'qimg_del_1',
      name: 'dna.png',
      mimeType: 'image/png',
      sizeBytes: 500,
      dataUrl: 'blob:test',
      kind: 'image',
      addedAt: '2026-06-01T00:00:00Z',
    },
  ];
  const plan = buildNodeDeletionPlan(seed, 'n_dna');
  assert.ok(plan.removedAttachmentIds.includes('qimg_del_1'));
});
