import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  PenLine,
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
  createEmptyWeeklySchedule,
  getRelatedReviewNodeIds,
  getScheduledGalaxiesForDay,
  getWeekdayIndexFromDate,
  WEEKDAY_ORDER,
  type NodeReviewScope,
  type WeekdayIndex,
  type WeeklyReviewSchedule,
} from '../engine/reviewQueue';
import { getQuestionCategoryLabel, getRatingLabel, useI18n } from '../i18n';

interface ReviewScreenProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  questions: Question[];
  learningStates: Record<string, LearningState>;
  initialFocus: { nodeId: string; scope: NodeReviewScope } | null;
  weeklySchedule?: WeeklyReviewSchedule;
  onChangeWeeklySchedule?: (next: WeeklyReviewSchedule) => void;
  onRateQuestion: (question: Question, rating: ReviewRating, responseTimeMs: number) => void;
  onLocateNode: (nodeId: string) => void;
  onBackToUniverse: () => void;
}

type ReviewMode = 'standard' | 'custom';
type CustomSourceMode = 'manual' | 'weekday';

const WEEKDAY_LABELS: Record<WeekdayIndex, { shortPt: string; shortEn: string; fullPt: string; fullEn: string }> = {
  0: { shortPt: 'Dom', shortEn: 'Sun', fullPt: 'Domingo', fullEn: 'Sunday' },
  1: { shortPt: 'Seg', shortEn: 'Mon', fullPt: 'Segunda-feira', fullEn: 'Monday' },
  2: { shortPt: 'Ter', shortEn: 'Tue', fullPt: 'Terça-feira', fullEn: 'Tuesday' },
  3: { shortPt: 'Qua', shortEn: 'Wed', fullPt: 'Quarta-feira', fullEn: 'Wednesday' },
  4: { shortPt: 'Qui', shortEn: 'Thu', fullPt: 'Quinta-feira', fullEn: 'Thursday' },
  5: { shortPt: 'Sex', shortEn: 'Fri', fullPt: 'Sexta-feira', fullEn: 'Friday' },
  6: { shortPt: 'Sáb', shortEn: 'Sat', fullPt: 'Sábado', fullEn: 'Saturday' },
};

const RATING_CONFIG: Array<{
  rating: ReviewRating;
  descPt: string;
  descEn: string;
  classes: string;
}> = [
  {
    rating: 1,
    descPt: 'Não lembrei',
    descEn: 'Forgot it',
    classes: 'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20',
  },
  {
    rating: 2,
    descPt: 'Com esforço',
    descEn: 'With effort',
    classes: 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
  },
  {
    rating: 3,
    descPt: 'Lembrei bem',
    descEn: 'Recalled well',
    classes: 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20',
  },
  {
    rating: 4,
    descPt: 'Sem hesitar',
    descEn: 'Effortless',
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
  weeklySchedule,
  onChangeWeeklySchedule,
  onRateQuestion,
  onLocateNode,
  onBackToUniverse,
}: ReviewScreenProps) {
  const { language, isEn, tr } = useI18n();
  const [reviewMode, setReviewMode] = useState<ReviewMode>('standard');

  // Filtros da sessão de revisão padrão
  const [filterGalaxyId, setFilterGalaxyId] = useState<string>('all');
  const [filterNodeId, setFilterNodeId] = useState<string | null>(initialFocus?.nodeId ?? null);
  const [focusScope, setFocusScope] = useState<NodeReviewScope>(initialFocus?.scope ?? 'self');
  const [onlyDue, setOnlyDue] = useState<boolean>(!initialFocus);

  // Estado da revisão personalizada (seleção livre ou plano por dia da semana)
  const [customSourceMode, setCustomSourceMode] = useState<CustomSourceMode>('manual');
  const todayWeekday = useMemo<WeekdayIndex>(() => getWeekdayIndexFromDate(), []);
  const [selectedWeekday, setSelectedWeekday] = useState<WeekdayIndex>(todayWeekday);
  const [localWeeklySchedule, setLocalWeeklySchedule] = useState<WeeklyReviewSchedule>(() =>
    createEmptyWeeklySchedule()
  );
  const effectiveWeeklySchedule = weeklySchedule ?? localWeeklySchedule;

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

  const validGalaxyIdSet = useMemo(() => new Set(galaxies.map((g) => g.id)), [galaxies]);

  const activeCustomGalaxyIds = useMemo(() => {
    if (customSourceMode === 'weekday') {
      return getScheduledGalaxiesForDay(effectiveWeeklySchedule, selectedWeekday, validGalaxyIdSet);
    }
    return customGalaxyIds;
  }, [customSourceMode, effectiveWeeklySchedule, selectedWeekday, validGalaxyIdSet, customGalaxyIds]);

  const customPreviewDueCount = useMemo(
    () =>
      buildReviewQueue(questions, nodes, learningStates, {
        galaxyIds: activeCustomGalaxyIds,
        strictGalaxySelection: true,
        onlyDue: true,
      }).length,
    [questions, nodes, learningStates, activeCustomGalaxyIds]
  );

  const customPreviewTotalCount = useMemo(
    () =>
      buildReviewQueue(questions, nodes, learningStates, {
        galaxyIds: activeCustomGalaxyIds,
        strictGalaxySelection: true,
        onlyDue: false,
      }).length,
    [questions, nodes, learningStates, activeCustomGalaxyIds]
  );

  const customPreviewCount = customOnlyDue ? customPreviewDueCount : customPreviewTotalCount;

  const selectedCustomGalaxies = useMemo(
    () => galaxies.filter((g) => activeCustomGalaxyIds.includes(g.id)),
    [galaxies, activeCustomGalaxyIds]
  );

  const updateWeeklyDayGalaxies = (day: WeekdayIndex, nextIds: string[]) => {
    const nextSchedule: WeeklyReviewSchedule = {
      ...effectiveWeeklySchedule,
      [day]: nextIds,
    };
    if (onChangeWeeklySchedule) {
      onChangeWeeklySchedule(nextSchedule);
    } else {
      setLocalWeeklySchedule(nextSchedule);
    }
  };

  const toggleCustomGalaxy = (galaxyId: string) => {
    if (customSourceMode === 'weekday') {
      const current = getScheduledGalaxiesForDay(
        effectiveWeeklySchedule,
        selectedWeekday,
        validGalaxyIdSet
      );
      const next = current.includes(galaxyId)
        ? current.filter((id) => id !== galaxyId)
        : [...current, galaxyId];
      updateWeeklyDayGalaxies(selectedWeekday, next);
      return;
    }
    setCustomGalaxyIds((prev) =>
      prev.includes(galaxyId) ? prev.filter((id) => id !== galaxyId) : [...prev, galaxyId]
    );
  };

  const handleSelectAllActiveCustom = () => {
    const allIds = galaxies.map((g) => g.id);
    if (customSourceMode === 'weekday') {
      updateWeeklyDayGalaxies(selectedWeekday, allIds);
    } else {
      setCustomGalaxyIds(allIds);
    }
  };

  const handleClearActiveCustom = () => {
    if (customSourceMode === 'weekday') {
      updateWeeklyDayGalaxies(selectedWeekday, []);
    } else {
      setCustomGalaxyIds([]);
    }
  };

  const selectedDayMeta = WEEKDAY_LABELS[selectedWeekday];
  const selectedDayLabel = isEn ? selectedDayMeta.fullEn : selectedDayMeta.fullPt;

  const handleSwitchMode = (nextMode: ReviewMode) => {
    if (nextMode === reviewMode) return;
    setReviewMode(nextMode);
    if (nextMode === 'standard') {
      rebuildStandardQueue(filterGalaxyId, filterNodeId, focusScope, onlyDue);
    } else if (customStarted) {
      startCustomQueue(activeCustomGalaxyIds, customOnlyDue);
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
    return previewRatingIntervals(
      learningStates[currentQuestion.id],
      currentQuestion.id,
      undefined,
      language
    );
  }, [currentQuestion, learningStates, language]);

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
        message: isOk
          ? tr('Alternativa correta.', 'Correct answer.')
          : tr('Alternativa incorreta.', 'Incorrect answer.'),
      };
    }
    if (currentQuestion.questionType === 'true_false' && selectedBool !== null) {
      const isOk = selectedBool === currentQuestion.correctBoolean;
      return {
        correct: isOk,
        message: isOk
          ? tr('Você acertou.', 'You got it right.')
          : tr('Resposta diferente do esperado.', 'Different from expected answer.'),
      };
    }
    if (currentQuestion.questionType === 'fill_blank' && userAnswer.trim()) {
      const expected = (currentQuestion.blankAnswer ?? '').trim().toLowerCase();
      const got = userAnswer.trim().toLowerCase();
      const isOk = expected.length > 0 && got === expected;
      return {
        correct: isOk,
        message: isOk
          ? tr('Lacuna preenchida corretamente.', 'Blank filled correctly.')
          : tr(
              `Esperado: "${currentQuestion.blankAnswer}"`,
              `Expected: "${currentQuestion.blankAnswer}"`
            ),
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
                aria-label={tr('Voltar ao universo', 'Back to universe')}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-xl font-semibold text-[#E6EDF7]">
                  {reviewMode === 'custom'
                    ? tr('Revisão personalizada', 'Custom review')
                    : focusNodeName
                      ? focusScope === 'direct'
                        ? tr(
                            `Revisão: ${focusNodeName} + diretos (mesma galáxia)`,
                            `Review: ${focusNodeName} + direct (same galaxy)`
                          )
                        : focusScope === 'indirect'
                          ? tr(
                              `Revisão: ${focusNodeName} + indiretos (entre galáxias)`,
                              `Review: ${focusNodeName} + indirect (cross-galaxy)`
                            )
                          : tr(`Revisão: ${focusNodeName}`, `Review: ${focusNodeName}`)
                      : tr('Sessão de revisão', 'Review session')}
                </h1>
                <p className="text-xs text-[#94A3B8] tabular-nums">
                  {isCustomConfigScreen
                    ? tr(
                        'Monte sua revisão por galáxias · Repetição espaçada FSRS',
                        'Build your review by galaxy · FSRS spaced repetition'
                      )
                    : tr(
                        `${completedCount} de ${totalSession} concluídas · Repetição espaçada FSRS`,
                        `${completedCount} of ${totalSession} completed · FSRS spaced repetition`
                      )}
                </p>
              </div>
            </div>

            {/* Alternador entre Sessão de revisão e Revisão personalizada */}
            <div
              role="tablist"
              aria-label={tr('Tipo de revisão', 'Review type')}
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
                {tr('Sessão de revisão', 'Review session')}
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
                {tr('Revisão personalizada', 'Custom review')}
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
                    aria-label={tr('Alcance dos astros ligados', 'Linked astros scope')}
                    className="inline-flex items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-0.5"
                  >
                    {(
                      [
                        {
                          id: 'self',
                          label: tr('Somente este', 'Only this'),
                          title: tr('Revisar apenas o astro selecionado', 'Review only the selected astro'),
                        },
                        {
                          id: 'direct',
                          label: tr('+ Diretos', '+ Direct'),
                          title: tr(
                            'Incluir conexões diretas na mesma galáxia',
                            'Include direct connections in the same galaxy'
                          ),
                        },
                        {
                          id: 'indirect',
                          label: tr('+ Indiretos', '+ Indirect'),
                          title: tr(
                            'Incluir conexões entre galáxias e indiretas',
                            'Include cross-galaxy and indirect connections'
                          ),
                        },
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
                    {tr('Limpar foco', 'Clear focus')}
                  </button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={tr('Filtrar revisões por galáxia', 'Filter reviews by galaxy')}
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
                  <option value="all">{tr('Todas as galáxias', 'All galaxies')}</option>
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
                  {onlyDue
                    ? tr('Somente pendentes', 'Due only')
                    : tr('Todas as perguntas', 'All questions')}
                </button>
              </div>
            </div>
          )}

          {/* Faixa informativa durante a Revisão personalizada em andamento */}
          {isCustomActiveSession && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#CBD5E1]">
                {customSourceMode === 'weekday' && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nexus-accent)]/40 bg-[var(--nexus-accent)]/12 px-2.5 py-1 font-medium text-[#E6EDF7]">
                    <CalendarDays className="h-3.5 w-3.5 text-[var(--nexus-accent)]" aria-hidden="true" />
                    {selectedDayLabel}
                  </span>
                )}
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
                  {customOnlyDue
                    ? tr('Somente pendentes', 'Due only')
                    : tr('Todas as perguntas', 'All questions')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomStarted(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-1.5 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  {customSourceMode === 'weekday'
                    ? tr('Alterar plano', 'Edit schedule')
                    : tr('Alterar galáxias', 'Change galaxies')}
                </button>
                <button
                  type="button"
                  onClick={() => startCustomQueue(activeCustomGalaxyIds, customOnlyDue)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-1.5 text-xs text-[#94A3B8] hover:text-[#E6EDF7]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  {tr('Reiniciar', 'Restart')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Construtor da Revisão personalizada */}
        {isCustomConfigScreen ? (
          <div className="animate-tab-in space-y-6 rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 sm:p-8">
            {/* Alternador: Seleção livre vs Plano por dia da semana */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--nexus-border)] pb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#E6EDF7]">
                  {tr('Modo de organização', 'Organization mode')}
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {tr(
                    'Escolha galáxias manualmente agora ou defina uma rotina fixa por dia da semana.',
                    'Pick galaxies manually now or define a fixed weekly study schedule.'
                  )}
                </p>
              </div>
              <div
                role="tablist"
                aria-label={tr('Modo da revisão personalizada', 'Custom review mode')}
                className="inline-flex items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={customSourceMode === 'manual'}
                  onClick={() => setCustomSourceMode('manual')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    customSourceMode === 'manual'
                      ? 'bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                      : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                  }`}
                >
                  {tr('Seleção livre', 'Manual selection')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={customSourceMode === 'weekday'}
                  onClick={() => setCustomSourceMode('weekday')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    customSourceMode === 'weekday'
                      ? 'bg-[var(--nexus-accent)]/20 text-[#E6EDF7]'
                      : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {tr('Por dia da semana', 'By weekday')}
                </button>
              </div>
            </div>

            {/* Seletor dos dias da semana quando o modo semanal está ativo */}
            {customSourceMode === 'weekday' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#CBD5E1]">
                    {tr('Escolha o dia da semana para configurar', 'Choose a weekday to configure')}
                  </span>
                  {selectedWeekday !== todayWeekday && (
                    <button
                      type="button"
                      onClick={() => setSelectedWeekday(todayWeekday)}
                      className="text-[11px] font-medium text-sky-300 hover:underline"
                    >
                      {tr('Voltar para hoje', 'Jump to today')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_ORDER.map((day) => {
                    const meta = WEEKDAY_LABELS[day];
                    const isSelected = selectedWeekday === day;
                    const isToday = todayWeekday === day;
                    const assignedCount = getScheduledGalaxiesForDay(
                      effectiveWeeklySchedule,
                      day,
                      validGalaxyIdSet
                    ).length;

                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedWeekday(day)}
                        className={`relative flex flex-col items-center rounded-lg border px-1 py-2.5 text-center transition-colors ${
                          isSelected
                            ? 'border-[var(--nexus-accent)] bg-[var(--nexus-accent)]/15 text-[#E6EDF7]'
                            : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:bg-[var(--nexus-surface)] hover:text-[#CBD5E1]'
                        }`}
                      >
                        <span className="text-xs font-semibold">
                          {isEn ? meta.shortEn : meta.shortPt}
                        </span>
                        <span
                          className={`mt-1 font-mono text-[10px] tabular-nums ${
                            assignedCount > 0 ? 'text-sky-300' : 'text-[#64748B]'
                          }`}
                        >
                          {assignedCount > 0 ? assignedCount : '—'}
                        </span>
                        {isToday && (
                          <span
                            title={tr('Hoje', 'Today')}
                            className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--nexus-accent)]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#E6EDF7]">
                    {customSourceMode === 'weekday'
                      ? tr(
                          `Galáxias de ${selectedDayLabel} (${activeCustomGalaxyIds.length} de ${galaxies.length})`,
                          `${selectedDayLabel} galaxies (${activeCustomGalaxyIds.length} of ${galaxies.length})`
                        )
                      : tr(
                          `Selecione as galáxias (${activeCustomGalaxyIds.length} de ${galaxies.length})`,
                          `Select galaxies (${activeCustomGalaxyIds.length} of ${galaxies.length})`
                        )}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    {customSourceMode === 'weekday'
                      ? tr(
                          'As alterações neste dia ficam salvas automaticamente para suas próximas sessões.',
                          'Changes for this day are saved automatically for future sessions.'
                        )
                      : tr(
                          'Combine uma ou mais galáxias para montar uma sessão focada.',
                          'Combine one or more galaxies to build a focused session.'
                        )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAllActiveCustom}
                    className="rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    {tr('Selecionar todas', 'Select all')}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearActiveCustom}
                    className="rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                  >
                    {tr('Limpar', 'Clear')}
                  </button>
                </div>
              </div>

              {galaxies.length === 0 ? (
                <p className="rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)] p-4 text-xs text-[#94A3B8]">
                  {tr('Nenhuma galáxia cadastrada ainda.', 'No galaxies created yet.')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {galaxies.map((g) => {
                    const selected = activeCustomGalaxyIds.includes(g.id);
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
                            {isEn
                              ? `${stats.dueQuestions} due · ${stats.totalQuestions} ${stats.totalQuestions === 1 ? 'question' : 'questions'}`
                              : `${stats.dueQuestions} ${stats.dueQuestions === 1 ? 'pendente' : 'pendentes'} · ${stats.totalQuestions} ${stats.totalQuestions === 1 ? 'pergunta' : 'perguntas'}`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Resumo visual da rotina semanal */}
            {customSourceMode === 'weekday' && galaxies.length > 0 && (
              <div className="border-t border-[var(--nexus-border)] pt-5">
                <h3 className="mb-2.5 text-xs font-semibold text-[#CBD5E1]">
                  {tr('Resumo da semana', 'Weekly overview')}
                </h3>
                <div className="divide-y divide-[var(--nexus-border)] rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)]">
                  {WEEKDAY_ORDER.map((day) => {
                    const meta = WEEKDAY_LABELS[day];
                    const dayGalaxyIds = getScheduledGalaxiesForDay(
                      effectiveWeeklySchedule,
                      day,
                      validGalaxyIdSet
                    );
                    const dayGalaxies = galaxies.filter((g) => dayGalaxyIds.includes(g.id));
                    const isSelected = selectedWeekday === day;
                    const isToday = todayWeekday === day;

                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedWeekday(day)}
                        className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-xs transition-colors ${
                          isSelected ? 'bg-[var(--nexus-elevated)]/70' : 'hover:bg-[var(--nexus-surface)]'
                        }`}
                      >
                        <span className="flex w-28 shrink-0 items-center gap-1.5 font-medium text-[#E6EDF7]">
                          <span>{isEn ? meta.fullEn : meta.fullPt}</span>
                          {isToday && (
                            <span className="text-[10px] font-normal text-[var(--nexus-accent)]">
                              ({tr('hoje', 'today')})
                            </span>
                          )}
                        </span>
                        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3 gap-y-1">
                          {dayGalaxies.length === 0 ? (
                            <span className="text-[#64748B]">{tr('Sem galáxias', 'No galaxies')}</span>
                          ) : (
                            dayGalaxies.map((g) => (
                              <span key={g.id} className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: g.color }}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{g.name}</span>
                              </span>
                            ))
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Escolha entre somente pendentes ou tudo */}
            <div className="border-t border-[var(--nexus-border)] pt-5">
              <h2 className="mb-2.5 text-sm font-semibold text-[#E6EDF7]">
                {tr('Quais perguntas incluir', 'Questions to include')}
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
                    <span className="text-sm font-medium text-[#E6EDF7]">
                      {tr('Somente pendentes', 'Due only')}
                    </span>
                    <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                      {customPreviewDueCount}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    {tr(
                      'Apenas perguntas vencidas ou ainda não estudadas no FSRS.',
                      'Only questions due or not yet studied in FSRS.'
                    )}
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
                    <span className="text-sm font-medium text-[#E6EDF7]">{tr('Tudo', 'All')}</span>
                    <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                      {customPreviewTotalCount}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    {tr(
                      'Todas as perguntas das galáxias escolhidas, mesmo já revisadas.',
                      'All questions from the selected galaxies, even already reviewed.'
                    )}
                  </p>
                </button>
              </div>
            </div>

            {/* Resumo e botão iniciar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--nexus-border)] pt-5">
              <div className="text-xs text-[#94A3B8] tabular-nums">
                {activeCustomGalaxyIds.length === 0 ? (
                  customSourceMode === 'weekday' ? (
                    tr(
                      `Selecione pelo menos uma galáxia para ${selectedDayLabel}.`,
                      `Select at least one galaxy for ${selectedDayLabel}.`
                    )
                  ) : (
                    tr(
                      'Selecione pelo menos uma galáxia para iniciar.',
                      'Select at least one galaxy to start.'
                    )
                  )
                ) : customPreviewCount === 0 ? (
                  <span>
                    {isEn
                      ? `No ${customOnlyDue ? 'due ' : ''}questions in the selected galaxies.`
                      : `Nenhuma pergunta ${customOnlyDue ? 'pendente ' : ''}nas galáxias selecionadas.`}
                    {customOnlyDue && customPreviewTotalCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setCustomOnlyDue(false)}
                        className="ml-1.5 font-semibold text-sky-300 hover:underline"
                      >
                        {tr(
                          `Incluir tudo (${customPreviewTotalCount})`,
                          `Include all (${customPreviewTotalCount})`
                        )}
                      </button>
                    )}
                  </span>
                ) : isEn ? (
                  <span>
                    <strong className="text-[#E6EDF7]">{customPreviewCount}</strong>{' '}
                    {customPreviewCount === 1 ? 'question ready' : 'questions ready'} for review
                    across <strong className="text-[#E6EDF7]">{activeCustomGalaxyIds.length}</strong>{' '}
                    {activeCustomGalaxyIds.length === 1 ? 'galaxy' : 'galaxies'}
                    {customSourceMode === 'weekday' ? ` (${selectedDayLabel})` : ''}.
                  </span>
                ) : (
                  <span>
                    <strong className="text-[#E6EDF7]">{customPreviewCount}</strong>{' '}
                    {customPreviewCount === 1 ? 'pergunta pronta' : 'perguntas prontas'} para
                    revisão em{' '}
                    <strong className="text-[#E6EDF7]">{activeCustomGalaxyIds.length}</strong>{' '}
                    {activeCustomGalaxyIds.length === 1 ? 'galáxia' : 'galáxias'}
                    {customSourceMode === 'weekday' ? ` (${selectedDayLabel})` : ''}.
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={customPreviewCount === 0}
                onClick={() => startCustomQueue(activeCustomGalaxyIds, customOnlyDue)}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-5 py-2.5 text-sm font-semibold text-[var(--nexus-accent-ink)] transition-colors hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {customSourceMode === 'weekday'
                  ? tr(`Revisar ${selectedDayLabel}`, `Review ${selectedDayLabel}`)
                  : tr('Iniciar revisão personalizada', 'Start custom review')}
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
                    ? tr('Revisão personalizada concluída', 'Custom review completed')
                    : onlyDue
                      ? tr('Nenhuma revisão pendente', 'No pending reviews')
                      : tr('Nenhuma pergunta neste filtro', 'No questions in this filter')}
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">
                  {isCustomActiveSession
                    ? customOnlyDue
                      ? tr(
                          'Todas as perguntas pendentes das galáxias selecionadas foram concluídas.',
                          'All due questions from the selected galaxies are completed.'
                        )
                      : tr(
                          'Você revisou todas as perguntas das galáxias selecionadas.',
                          'You reviewed all questions from the selected galaxies.'
                        )
                    : onlyDue
                      ? tr(
                          'Você concluiu todas as perguntas agendadas pelo algoritmo FSRS para agora. Deseja praticar todas mesmo assim?',
                          'You completed all questions scheduled by the FSRS algorithm for now. Would you like to practice all anyway?'
                        )
                      : tr(
                          'Adicione perguntas a um círculo de conhecimento no Universo para começar a estudar.',
                          'Add questions to a knowledge node in the Universe to start studying.'
                        )}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  {isCustomActiveSession ? (
                    <>
                      {customOnlyDue && customPreviewTotalCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomOnlyDue(false);
                            startCustomQueue(activeCustomGalaxyIds, false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {tr(
                            `Praticar tudo nestas galáxias (${customPreviewTotalCount})`,
                            `Practice all in these galaxies (${customPreviewTotalCount})`
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setCustomStarted(false)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-4 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        {customSourceMode === 'weekday'
                          ? tr('Alterar plano', 'Edit schedule')
                          : tr('Alterar galáxias', 'Change galaxies')}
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
                        {tr('Praticar todas as perguntas', 'Practice all questions')}
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={onBackToUniverse}
                    className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-4 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                  >
                    {tr('Voltar ao universo', 'Back to universe')}
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={currentQuestion.id}
                className="animate-tab-in rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 sm:p-8"
              >
                {/* Localização da pergunta no universo */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: currentGalaxy?.color ?? '#38BDF8' }}
                      aria-hidden="true"
                    />
                    <span>{currentGalaxy?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#E6EDF7]">{currentNode?.name}</span>
                    {currentQuestion.category && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          currentQuestion.category === 'conceptual'
                            ? 'border-sky-400/45 bg-sky-400/15 text-sky-200'
                            : 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                        }`}
                      >
                        {currentQuestion.category === 'conceptual' ? (
                          <BookOpen className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <PenLine className="h-3 w-3" aria-hidden="true" />
                        )}
                        {getQuestionCategoryLabel(currentQuestion.category, language)}
                      </span>
                    )}
                  </div>
                  {currentNode && (
                    <button
                      type="button"
                      onClick={() => onLocateNode(currentNode.id)}
                      className="inline-flex items-center gap-1.5 text-sky-300 hover:underline"
                    >
                      <Compass className="h-3.5 w-3.5" />
                      {tr('Localizar no universo', 'Locate in universe')}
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
                        aria-label={tr(`Ampliar imagem ${img.name}`, `Zoom image ${img.name}`)}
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
                          {tr('Ampliar', 'Zoom')}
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
                      placeholder={tr(
                        'Escreva sua tentativa de resposta (opcional)...',
                        'Write your answer attempt (optional)...'
                      )}
                      className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] p-3.5 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
                    />
                  )}

                  {currentQuestion.questionType === 'fill_blank' && (
                    <input
                      type="text"
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      disabled={revealed}
                      placeholder={tr('Preencha a lacuna...', 'Fill in the blank...')}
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
                        { val: true, label: tr('Verdadeiro', 'True') },
                        { val: false, label: tr('Falso', 'False') },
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
                            key={String(item.val)}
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
                      {tr('Revelar resposta', 'Reveal answer')}
                    </button>
                  </div>
                ) : (
                  <div className="mt-7 space-y-5 border-t border-[var(--nexus-border)] pt-6">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#94A3B8]">
                          {tr('Resposta', 'Answer')}
                        </span>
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
                        {tr(
                          'Como foi lembrar dessa resposta? O FSRS ajustará a próxima revisão automaticamente.',
                          'How well did you recall this answer? FSRS will adjust the next review automatically.'
                        )}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {RATING_CONFIG.map((cfg) => (
                          <button
                            key={cfg.rating}
                            type="button"
                            onClick={() => handleRate(cfg.rating)}
                            className={`flex flex-col items-center rounded-lg border px-3 py-3 text-center transition-colors ${cfg.classes}`}
                          >
                            <span className="text-sm font-semibold">
                              {getRatingLabel(cfg.rating, language)}
                            </span>
                            <span className="mt-0.5 text-[11px] opacity-80">
                              {isEn ? cfg.descEn : cfg.descPt}
                            </span>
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
          aria-label={tr(
            `Imagem ampliada: ${lightboxImage.name}`,
            `Zoomed image: ${lightboxImage.name}`
          )}
          onClick={() => setLightboxImage(null)}
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label={tr('Fechar imagem ampliada', 'Close zoomed image')}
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
