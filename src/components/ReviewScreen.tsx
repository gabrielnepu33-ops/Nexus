import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  Galaxy,
  KnowledgeConnection,
  KnowledgeNode,
  LearningState,
  Question,
  ReviewRating,
} from '../types/nexus';
import { previewRatingIntervals } from '../engine/fsrs';
import {
  buildReviewQueue,
  computeGalaxyQuestionStats,
  getRelatedReviewNodeIds,
  type NodeReviewScope,
} from '../engine/reviewQueue';

interface ReviewScreenProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  questions: Question[];
  learningStates: Record<string, LearningState>;
  initialFocus: { nodeId: string; scope: NodeReviewScope } | null;
  onRateQuestion: (question: Question, rating: ReviewRating, responseTimeMs: number) => void;
  onLocateNode: (nodeId: string) => void;
  onBackToUniverse: () => void;
}

type ReviewMode = 'standard' | 'custom';

const RATING_CONFIG: Array<{
  rating: ReviewRating;
  label: string;
  desc: string;
  classes: string;
}> = [
  {
    rating: 1,
    label: 'Novamente',
    desc: 'Não lembrei',
    classes: 'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
  },
  {
    rating: 2,
    label: 'Difícil',
    desc: 'Com esforço',
    classes: 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
  },
  {
    rating: 3,
    label: 'Bom',
    desc: 'Lembrei bem',
    classes: 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20',
  },
  {
    rating: 4,
    label: 'Fácil',
    desc: 'Sem hesitar',
    classes: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
  },
];

export function ReviewScreen({
  galaxies,
  nodes,
  connections,
  questions,
  learningStates,
  initialFocus,
  onRateQuestion,
  onLocateNode,
  onBackToUniverse,
}: ReviewScreenProps) {
  const [reviewMode, setReviewMode] = useState<ReviewMode>('standard');

  // Filtros da sessão de revisão padrão
  const [filterGalaxyId, setFilterGalaxyId] = useState<string>('all');
  const [filterNodeId, setFilterNodeId] = useState<string | null>(initialFocus?.nodeId ?? null);
  const [focusScope, setFocusScope] = useState<NodeReviewScope>(initialFocus?.scope ?? 'self');
  const [onlyDue, setOnlyDue] = useState<boolean>(!initialFocus);

  // Estado da revisão personalizada (conjunto específico de galáxias + pendentes/tudo)
  const [customGalaxyIds, setCustomGalaxyIds] = useState<string[]>(() =>
    galaxies.map((g) => g.id)
  );
  const [customOnlyDue, setCustomOnlyDue] = useState<boolean>(true);
  const [customStarted, setCustomStarted] = useState<boolean>(false);

  const [sessionQueue, setSessionQueue] = useState<string[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [userAnswer, setUserAnswer] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [selectedBool, setSelectedBool] = useState<boolean | null>(null);
  const [startedAtMs, setStartedAtMs] = useState<number>(Date.now());
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name: string } | null>(null);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage]);

  // Mantém seleção personalizada consistente caso alguma galáxia seja removida
  useEffect(() => {
    const validIds = new Set(galaxies.map((g) => g.id));
    setCustomGalaxyIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [galaxies]);

  const resetQuestionInteraction = () => {
    setRevealed(false);
    setUserAnswer('');
    setSelectedChoice(null);
    setSelectedBool(null);
    setLightboxImage(null);
    setStartedAtMs(Date.now());
  };

  const rebuildStandardQueue = (
    galId: string,
    nodeId: string | null,
    scope: NodeReviewScope,
    dueOnly: boolean
  ) => {
    const relatedNodeIds = nodeId
      ? getRelatedReviewNodeIds(nodeId, scope, nodes, connections)
      : undefined;
    const filtered = buildReviewQueue(questions, nodes, learningStates, {
      galaxyIds: galId === 'all' ? undefined : [galId],
      nodeIds: relatedNodeIds,
      priorityRootNodeId: nodeId,
      onlyDue: dueOnly,
    });
    setSessionQueue(filtered.map((q) => q.id));
    setCompletedCount(0);
    resetQuestionInteraction();
  };

  const startCustomQueue = (galaxyIds: string[], dueOnly: boolean) => {
    const filtered = buildReviewQueue(questions, nodes, learningStates, {
      galaxyIds,
      strictGalaxySelection: true,
      onlyDue: dueOnly,
    });
    setSessionQueue(filtered.map((q) => q.id));
    setCompletedCount(0);
    setCustomStarted(true);
    resetQuestionInteraction();
  };

  useEffect(() => {
    setReviewMode('standard');
    setCustomStarted(false);
    const nextNodeId = initialFocus?.nodeId ?? null;
    const nextScope = initialFocus?.scope ?? 'self';
    setFilterNodeId(nextNodeId);
    setFocusScope(nextScope);
    const shouldOnlyDue = !initialFocus;
    setOnlyDue(shouldOnlyDue);
    rebuildStandardQueue('all', nextNodeId, nextScope, shouldOnlyDue);
  }, [initialFocus]);

  const galaxyStats = useMemo(
    () => computeGalaxyQuestionStats(galaxies, nodes, questions, learningStates),
    [galaxies, nodes, questions, learningStates]
  );

  const customPreviewDueCount = useMemo(
    () =>
      buildReviewQueue(questions, nodes, learningStates, {
        galaxyIds: customGalaxyIds,
        strictGalaxySelection: true,
        onlyDue: true,
      }).length,
    [questions, nodes, learningStates, customGalaxyIds]
  );

  const customPreviewTotalCount = useMemo(
    () =>
      buildReviewQueue(questions, nodes, learningStates, {
        galaxyIds: customGalaxyIds,
        strictGalaxySelection: true,
        onlyDue: false,
      }).length,
    [questions, nodes, learningStates, customGalaxyIds]
  );

  const customPreviewCount = customOnlyDue ? customPreviewDueCount : customPreviewTotalCount;

  const selectedCustomGalaxies = useMemo(
    () => galaxies.filter((g) => customGalaxyIds.includes(g.id)),
    [galaxies, customGalaxyIds]
  );

  const toggleCustomGalaxy = (galaxyId: string) => {
    setCustomGalaxyIds((prev) =>
      prev.includes(galaxyId) ? prev.filter((id) => id !== galaxyId) : [...prev, galaxyId]
    );
  };

  const handleSwitchMode = (nextMode: ReviewMode) => {
    if (nextMode === reviewMode) return;
    setReviewMode(nextMode);
    if (nextMode === 'standard') {
      rebuildStandardQueue(filterGalaxyId, filterNodeId, focusScope, onlyDue);
    } else if (customStarted) {
      startCustomQueue(customGalaxyIds, customOnlyDue);
    }
  };

  const currentQuestionId = sessionQueue[0] ?? null;
  const currentQuestion = currentQuestionId
    ? questions.find((q) => q.id === currentQuestionId) ?? null
    : null;
  const currentNode = currentQuestion
    ? nodes.find((n) => n.id === currentQuestion.nodeId) ?? null
    : null;
  const currentGalaxy = currentNode
    ? galaxies.find((g) => g.id === currentNode.galaxyId) ?? null
    : null;

  const intervals = useMemo(() => {
    if (!currentQuestion) return null;
    return previewRatingIntervals(learningStates[currentQuestion.id], currentQuestion.id);
  }, [currentQuestion, learningStates]);

  const totalSession = completedCount + sessionQueue.length;
  const progressPct = totalSession > 0 ? Math.round((completedCount / totalSession) * 100) : 0;

  const handleRate = (rating: ReviewRating) => {
    if (!currentQuestion) return;
    const elapsed = Math.max(400, Date.now() - startedAtMs);
    onRateQuestion(currentQuestion, rating, elapsed);

    setSessionQueue((prev) => {
      const rest = prev.slice(1);
      // Se errou ("Novamente"), coloca de volta ao final da fila para reforço na mesma sessão
      if (rating === 1) return [...rest, currentQuestion.id];
      return rest;
    });
    if (rating !== 1) {
      setCompletedCount((c) => c + 1);
    }
    resetQuestionInteraction();
  };

  const evaluateObjectiveFeedback = (): { correct: boolean; message: string } | null => {
    if (!currentQuestion || !revealed) return null;
    if (currentQuestion.questionType === 'multiple_choice' && selectedChoice !== null) {
      const isOk = selectedChoice === currentQuestion.correctOptionIndex;
      return {
        correct: isOk,
        message: isOk ? 'Alternativa correta.' : 'Alternativa incorreta.',
      };
    }
    if (currentQuestion.questionType === 'true_false' && selectedBool !== null) {
      const isOk = selectedBool === currentQuestion.correctBoolean;
      return {
        correct: isOk,
        message: isOk ? 'Você acertou.' : 'Resposta diferente do esperado.',
      };
    }
    if (currentQuestion.questionType === 'fill_blank' && userAnswer.trim()) {
      const expected = (currentQuestion.blankAnswer ?? '').trim().toLowerCase();
      const got = userAnswer.trim().toLowerCase();
      const isOk = expected.length > 0 && got === expected;
      return {
        correct: isOk,
        message: isOk ? 'Lacuna preenchida corretamente.' : `Esperado: "${currentQuestion.blankAnswer}"`,
      };
    }
    return null;
  };

  const objectiveFeedback = evaluateObjectiveFeedback();
  const focusNodeName = filterNodeId ? nodes.find((n) => n.id === filterNodeId)?.name : null;

  const isCustomConfigScreen = reviewMode === 'custom' && !customStarted;
  const isCustomActiveSession = reviewMode === 'custom' && customStarted;

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--nexus-bg)] px-4 py-6 sm:px-8 sm:py-8 animate-screen-in">
      <div className="mx-auto max-w-3xl">
        {/* Topo da revisão, alternador de modo e filtros */}
        <div className="mb-6 space-y-4 border-b border-[var(--nexus-border)] pb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBackToUniverse}
                className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-2 text-[#94A3B8] hover:text-[#E6EDF7]"
                aria-label="Voltar ao universo"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-xl font-semibold text-[#E6EDF7]">
                  {reviewMode === 'custom'
                    ? 'Revisão personalizada'
                    : focusNodeName
                      ? focusScope === 'direct'
                        ? `Revisão: ${focusNodeName} + diretos (mesma galáxia)`
                        : focusScope === 'indirect'
                          ? `Revisão: ${focusNodeName} + indiretos (entre galáxias)`
                          : `Revisão: ${focusNodeName}`
                      : 'Sessão de revisão'}
                </h1>
                <p className="text-xs text-[#94A3B8] tabular-nums">
                  {isCustomConfigScreen
                    ? 'Monte sua revisão por galáxias · Repetição espaçada FSRS'
                    : `${completedCount} de ${totalSession} concluídas · Repetição espaçada FSRS`}
                </p>
              </div>
            </div>

            {/* Alternador entre Sessão de revisão e Revisão personalizada */}
            <div
              role="tablist"
              aria-label="Tipo de revisão"
              className="inline-flex items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={reviewMode === 'standard'}
                onClick={() => handleSwitchMode('standard')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  reviewMode === 'standard'
                    ? 'bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                Sessão de revisão
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={reviewMode === 'custom'}
                onClick={() => handleSwitchMode('custom')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  reviewMode === 'custom'
                    ? 'bg-[var(--nexus-accent)]/20 text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Revisão personalizada
              </button>
            </div>
          </div>

          {/* Controles da Sessão de revisão padrão */}
          {reviewMode === 'standard' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {filterNodeId ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    role="group"
                    aria-label="Alcance dos astros ligados"
                    className="inline-flex items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-0.5"
                  >
                    {(
                      [
                        { id: 'self', label: 'Somente este', title: 'Revisar apenas o astro selecionado' },
                        { id: 'direct', label: '+ Diretos', title: 'Incluir conexões diretas na mesma galáxia' },
                        { id: 'indirect', label: '+ Indiretos', title: 'Incluir conexões entre galáxias e indiretas' },
                      ] as Array<{ id: NodeReviewScope; label: string; title: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={focusScope === opt.id}
                        title={opt.title}
                        onClick={() => {
                          setFocusScope(opt.id);
                          rebuildStandardQueue(filterGalaxyId, filterNodeId, opt.id, onlyDue);
                        }}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          focusScope === opt.id
                            ? 'bg-sky-400/20 text-sky-200'
                            : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterNodeId(null);
                      setFocusScope('self');
                      rebuildStandardQueue(filterGalaxyId, null, 'self', onlyDue);
                    }}
                    className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-1.5 text-xs text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
                  >
                    Limpar foco
                  </button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filtrar revisões por galáxia"
                  value={filterGalaxyId}
                  onChange={(e) => {
                    const next = e.target.value;
                    setFilterGalaxyId(next);
                    setFilterNodeId(null);
                    setFocusScope('self');
                    rebuildStandardQueue(next, null, 'self', onlyDue);
                  }}
                  className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-1.5 text-xs text-[#E6EDF7]"
                >
                  <option value="all">Todas as galáxias</option>
                  {galaxies.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    const next = !onlyDue;
                    setOnlyDue(next);
                    rebuildStandardQueue(filterGalaxyId, filterNodeId, focusScope, next);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    onlyDue
                      ? 'border-sky-400/50 bg-sky-400/15 text-sky-200'
                      : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] text-[#94A3B8] hover:text-[#E6EDF7]'
                  }`}
                >
                  {onlyDue ? 'Somente pendentes' : 'Todas as perguntas'}
                </button>
              </div>
            </div>
          )}

          {/* Faixa informativa durante a Revisão personalizada em andamento */}
          {isCustomActiveSession && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#CBD5E1]">
                {selectedCustomGalaxies.map((g) => (
                  <span
                    key={g.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nexus-border)] bg-[var(--nexus-panel)] px-2.5 py-1"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: g.color }}
                      aria-hidden="true"
                    />
                    {g.name}
                  </span>
                ))}
                <span className="rounded-md border border-sky-400/35 bg-sky-400/10 px-2.5 py-1 text-sky-200">
                  {customOnlyDue ? 'Somente pendentes' : 'Todas as perguntas'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomStarted(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Alterar galáxias
                </button>
                <button
                  type="button"
                  onClick={() => startCustomQueue(customGalaxyIds, customOnlyDue)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-1.5 text-xs text-[#94A3B8] hover:text-[#E6EDF7]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reiniciar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Construtor da Revisão personalizada */}
        {isCustomConfigScreen ? (
          <div className="animate-tab-in space-y-6 rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 sm:p-8">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#E6EDF7]">
                    Selecione as galáxias ({customGalaxyIds.length} de {galaxies.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    Combine uma ou mais galáxias para montar uma sessão focada.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomGalaxyIds(galaxies.map((g) => g.id))}
                    className="rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    Selecionar todas
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomGalaxyIds([])}
                    className="rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    Limpar
                  </button>
                </div>
              </div>

              {galaxies.length === 0 ? (
                <p className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)] p-4 text-xs text-[#94A3B8]">
                  Nenhuma galáxia cadastrada ainda.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {galaxies.map((g) => {
                    const selected = customGalaxyIds.includes(g.id);
                    const stats = galaxyStats[g.id] ?? {
                      galaxyId: g.id,
                      nodeCount: 0,
                      totalQuestions: 0,
                      dueQuestions: 0,
                    };
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCustomGalaxy(g.id)}
                        className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-[var(--nexus-accent)]/70 bg-[var(--nexus-accent)]/12 text-[#E6EDF7]'
                            : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:border-[var(--nexus-border-strong)] hover:bg-[var(--nexus-surface)] hover:text-[#CBD5E1]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            selected
                              ? 'border-[var(--nexus-accent)] bg-[var(--nexus-accent)] text-[var(--nexus-accent-ink)]'
                              : 'border-[#475569] bg-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: g.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate text-sm font-medium text-[#E6EDF7]">
                              {g.name}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                            {stats.dueQuestions}{' '}
                            {stats.dueQuestions === 1 ? 'pendente' : 'pendentes'} ·{' '}
                            {stats.totalQuestions}{' '}
                            {stats.totalQuestions === 1 ? 'pergunta' : 'perguntas'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Escolha entre somente pendentes ou tudo */}
            <div className="border-t border-[var(--nexus-border)] pt-5">
              <h2 className="mb-2.5 text-sm font-semibold text-[#E6EDF7]">
                Quais perguntas incluir
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={customOnlyDue}
                  onClick={() => setCustomOnlyDue(true)}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    customOnlyDue
                      ? 'border-sky-400/70 bg-sky-400/12 text-[#E6EDF7]'
                      : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:bg-[var(--nexus-surface)] hover:text-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#E6EDF7]">Somente pendentes</span>
                    <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                      {customPreviewDueCount}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Apenas perguntas vencidas ou ainda não estudadas no FSRS.
                  </p>
                </button>

                <button
                  type="button"
                  aria-pressed={!customOnlyDue}
                  onClick={() => setCustomOnlyDue(false)}
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    !customOnlyDue
                      ? 'border-sky-400/70 bg-sky-400/12 text-[#E6EDF7]'
                      : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:bg-[var(--nexus-surface)] hover:text-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#E6EDF7]">Tudo</span>
                    <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                      {customPreviewTotalCount}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Todas as perguntas das galáxias escolhidas, mesmo já revisadas.
                  </p>
                </button>
              </div>
            </div>

            {/* Resumo e botão iniciar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--nexus-border)] pt-5">
              <div className="text-xs text-[#94A3B8] tabular-nums">
                {customGalaxyIds.length === 0 ? (
                  'Selecione pelo menos uma galáxia para iniciar.'
                ) : customPreviewCount === 0 ? (
                  <span>
                    Nenhuma pergunta {customOnlyDue ? 'pendente ' : ''}nas galáxias selecionadas.
                    {customOnlyDue && customPreviewTotalCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setCustomOnlyDue(false)}
                        className="ml-1.5 font-semibold text-sky-300 hover:underline"
                      >
                        Incluir tudo ({customPreviewTotalCount})
                      </button>
                    )}
                  </span>
                ) : (
                  <span>
                    <strong className="text-[#E6EDF7]">{customPreviewCount}</strong>{' '}
                    {customPreviewCount === 1 ? 'pergunta pronta' : 'perguntas prontas'} para
                    revisão em{' '}
                    <strong className="text-[#E6EDF7]">{customGalaxyIds.length}</strong>{' '}
                    {customGalaxyIds.length === 1 ? 'galáxia' : 'galáxias'}.
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={customPreviewCount === 0}
                onClick={() => startCustomQueue(customGalaxyIds, customOnlyDue)}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-5 py-2.5 text-sm font-semibold text-[var(--nexus-accent-ink)] transition-colors hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Iniciar revisão personalizada
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Barra de progresso */}
            {totalSession > 0 && (
              <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-[var(--nexus-surface)]">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            {/* Estado concluído / vazio */}
            {!currentQuestion ? (
              <div className="animate-tab-in rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-10 text-center">
                <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-400" />
                <h2 className="text-lg font-semibold text-[#E6EDF7]">
                  {isCustomActiveSession
                    ? 'Revisão personalizada concluída'
                    : onlyDue
                      ? 'Nenhuma revisão pendente'
                      : 'Nenhuma pergunta neste filtro'}
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">
                  {isCustomActiveSession
                    ? customOnlyDue
                      ? 'Todas as perguntas pendentes das galáxias selecionadas foram concluídas.'
                      : 'Você revisou todas as perguntas das galáxias selecionadas.'
                    : onlyDue
                      ? 'Você concluiu todas as perguntas agendadas pelo algoritmo FSRS para agora. Deseja praticar todas mesmo assim?'
                      : 'Adicione perguntas a um círculo de conhecimento no Universo para começar a estudar.'}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  {isCustomActiveSession ? (
                    <>
                      {customOnlyDue && customPreviewTotalCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomOnlyDue(false);
                            startCustomQueue(customGalaxyIds, false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Praticar tudo nestas galáxias ({customPreviewTotalCount})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setCustomStarted(false)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-4 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Alterar galáxias
                      </button>
                    </>
                  ) : (
                    onlyDue &&
                    questions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOnlyDue(false);
                          rebuildStandardQueue(filterGalaxyId, filterNodeId, focusScope, false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Praticar todas as perguntas
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={onBackToUniverse}
                    className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-4 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                  >
                    Voltar ao universo
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={currentQuestion.id}
                className="animate-tab-in rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 sm:p-8"
              >
                {/* Localização da pergunta no universo */}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: currentGalaxy?.color ?? '#38BDF8' }}
                      aria-hidden="true"
                    />
                    <span>{currentGalaxy?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#E6EDF7]">{currentNode?.name}</span>
                  </div>
                  {currentNode && (
                    <button
                      type="button"
                      onClick={() => onLocateNode(currentNode.id)}
                      className="inline-flex items-center gap-1.5 text-sky-300 hover:underline"
                    >
                      <Compass className="h-3.5 w-3.5" />
                      Localizar no universo
                    </button>
                  )}
                </div>

                {/* Enunciado */}
                <h2 className="text-balance text-xl font-semibold leading-snug text-[#E6EDF7] sm:text-2xl">
                  {currentQuestion.questionText}
                </h2>

                {/* Imagens vinculadas à pergunta */}
                {(currentQuestion.images ?? []).length > 0 && (
                  <div
                    className={`mt-5 grid gap-3 ${
                      (currentQuestion.images ?? []).length === 1
                        ? 'grid-cols-1'
                        : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {(currentQuestion.images ?? []).map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setLightboxImage({ src: img.dataUrl, name: img.name })}
                        aria-label={`Ampliar imagem ${img.name}`}
                        className="group relative overflow-hidden rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] transition-colors hover:border-[var(--nexus-accent)]"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className={`w-full object-contain ${
                            (currentQuestion.images ?? []).length === 1 ? 'max-h-80' : 'max-h-56'
                          }`}
                        />
                        <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[11px] font-medium text-[#E6EDF7] opacity-90 transition-opacity group-hover:opacity-100">
                          <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                          Ampliar
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Campo interativo conforme tipo */}
                <div className="mt-6">
                  {currentQuestion.questionType === 'open' && (
                    <textarea
                      rows={3}
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      disabled={revealed}
                      placeholder="Escreva sua tentativa de resposta (opcional)..."
                      className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] p-3.5 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
                    />
                  )}

                  {currentQuestion.questionType === 'fill_blank' && (
                    <input
                      type="text"
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      disabled={revealed}
                      placeholder="Preencha a lacuna..."
                      className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-4 py-3 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
                    />
                  )}

                  {currentQuestion.questionType === 'multiple_choice' && (
                    <div className="space-y-2.5">
                      {(currentQuestion.options ?? []).map((opt, idx) => {
                        const isPicked = selectedChoice === idx;
                        const isRight = idx === currentQuestion.correctOptionIndex;
                        let cls = 'border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#CBD5E1] hover:border-sky-400/50';
                        if (revealed) {
                          if (isRight) cls = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
                          else if (isPicked) cls = 'border-rose-500/60 bg-rose-500/15 text-rose-200';
                        } else if (isPicked) {
                          cls = 'border-sky-400 bg-sky-400/15 text-[#E6EDF7]';
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={revealed}
                            onClick={() => setSelectedChoice(idx)}
                            className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${cls}`}
                          >
                            <span className="font-mono text-xs text-[#64748B]">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQuestion.questionType === 'true_false' && (
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { val: true, label: 'Verdadeiro' },
                        { val: false, label: 'Falso' },
                      ].map((item) => {
                        const isPicked = selectedBool === item.val;
                        const isRight = currentQuestion.correctBoolean === item.val;
                        let cls = 'border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#CBD5E1] hover:border-sky-400/50';
                        if (revealed) {
                          if (isRight) cls = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
                          else if (isPicked) cls = 'border-rose-500/60 bg-rose-500/15 text-rose-200';
                        } else if (isPicked) {
                          cls = 'border-sky-400 bg-sky-400/15 text-[#E6EDF7]';
                        }
                        return (
                          <button
                            key={item.label}
                            type="button"
                            disabled={revealed}
                            onClick={() => setSelectedBool(item.val)}
                            className={`rounded-lg border py-3.5 text-sm font-medium transition-colors ${cls}`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Revelar resposta ou avaliar dificuldade */}
                {!revealed ? (
                  <div className="mt-7 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setRevealed(true)}
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-5 py-2.5 text-sm font-semibold text-[var(--nexus-accent-ink)] transition-colors hover:bg-sky-300"
                    >
                      <Eye className="h-4 w-4" />
                      Revelar resposta
                    </button>
                  </div>
                ) : (
                  <div className="mt-7 space-y-5 border-t border-[var(--nexus-border)] pt-6">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#94A3B8]">Resposta</span>
                        {objectiveFeedback && (
                          <span
                            className={`text-xs font-medium ${
                              objectiveFeedback.correct ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {objectiveFeedback.message}
                          </span>
                        )}
                      </div>
                      <p className="rounded-lg bg-[var(--nexus-surface)] p-4 text-sm leading-relaxed text-[#E6EDF7]">
                        {currentQuestion.answerText}
                      </p>
                    </div>

                    <div>
                      <p className="mb-2.5 text-xs text-[#94A3B8]">
                        Como foi lembrar dessa resposta? O FSRS ajustará a próxima revisão automaticamente.
                      </p>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {RATING_CONFIG.map((cfg) => (
                          <button
                            key={cfg.rating}
                            type="button"
                            onClick={() => handleRate(cfg.rating)}
                            className={`flex flex-col items-center rounded-lg border px-3 py-3 text-center transition-colors ${cfg.classes}`}
                          >
                            <span className="text-sm font-semibold">{cfg.label}</span>
                            <span className="mt-0.5 text-[11px] opacity-80">{cfg.desc}</span>
                            <span className="mt-1.5 font-mono text-[11px] tabular-nums opacity-95">
                              {intervals?.[cfg.rating] ?? ''}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Imagem ampliada: ${lightboxImage.name}`}
          onClick={() => setLightboxImage(null)}
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Fechar imagem ampliada"
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImage.src}
            alt={lightboxImage.name}
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in max-h-[90vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
          />
        </div>
      )}
    </main>
  );
}
