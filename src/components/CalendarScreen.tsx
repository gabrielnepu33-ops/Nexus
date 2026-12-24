import { useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  GripVertical,
  Play,
  RotateCcw,
} from 'lucide-react';
import type {
  Galaxy,
  KnowledgeNode,
  LearningState,
  Question,
  ReviewHistoryItem,
} from '../types/nexus';
import {
  buildCalendarDayMap,
  buildMonthGrid,
  buildYearCalendar,
  countMonthScheduledReviews,
  countYearScheduledReviews,
  formatFullDateKey,
  formatShortDateKey,
  MONTH_NAMES_EN,
  MONTH_NAMES_PT,
  toLocalDateKey,
  WEEKDAY_MIN_EN,
  WEEKDAY_MIN_PT,
  WEEKDAY_SHORT_EN,
  WEEKDAY_SHORT_PT,
  type CalendarDaySummary,
} from '../engine/calendar';
import { useI18n } from '../i18n';

type CalendarViewMode = 'year' | 'month';

interface DragPayload {
  questionIds: string[];
  sourceDateKey: string;
  label: string;
}

export interface RescheduleUndoEntry {
  previousStates: Record<string, LearningState | undefined>;
  description: string;
}

interface CalendarScreenProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  questions: Question[];
  learningStates: Record<string, LearningState>;
  reviewHistory: ReviewHistoryItem[];
  onRescheduleQuestions: (
    questionIds: string[],
    targetDateKey: string,
    label: string
  ) => void;
  onUndoReschedule?: () => void;
  canUndoReschedule?: boolean;
  onLocateNode: (nodeId: string) => void;
  onStartReviewNode: (nodeId: string) => void;
  onOpenUniverse: () => void;
}

function getDensityClasses(count: number, hasOverdue: boolean, isSelected: boolean): string {
  if (isSelected) {
    return 'bg-[var(--nexus-accent)]/18 text-[#E6EDF7] ring-1 ring-[var(--nexus-accent)]';
  }
  if (hasOverdue) {
    return 'bg-amber-500/16 text-amber-100 hover:bg-amber-500/24';
  }
  if (count === 0) {
    return 'text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]';
  }
  if (count <= 2) {
    return 'bg-sky-500/12 text-[#E6EDF7] hover:bg-sky-500/22';
  }
  if (count <= 5) {
    return 'bg-sky-500/24 text-[#F8FAFC] hover:bg-sky-500/34';
  }
  return 'bg-sky-500/38 text-white hover:bg-sky-500/48';
}

export function CalendarScreen({
  galaxies,
  nodes,
  questions,
  learningStates,
  reviewHistory,
  onRescheduleQuestions,
  onUndoReschedule,
  canUndoReschedule = false,
  onLocateNode,
  onStartReviewNode,
  onOpenUniverse,
}: CalendarScreenProps) {
  const { language, isEn, tr } = useI18n();
  const monthNames = isEn ? MONTH_NAMES_EN : MONTH_NAMES_PT;
  const weekdayMin = isEn ? WEEKDAY_MIN_EN : WEEKDAY_MIN_PT;
  const weekdayShort = isEn ? WEEKDAY_SHORT_EN : WEEKDAY_SHORT_PT;

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('year');
  const [activeYear, setActiveYear] = useState<number>(() => today.getFullYear());
  const [activeMonth, setActiveMonth] = useState<number>(() => today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [galaxyFilterId, setGalaxyFilterId] = useState<string>('all');

  const activeDragRef = useRef<DragPayload | null>(null);
  const [draggingLabel, setDraggingLabel] = useState<string | null>(null);
  const [dragOverDateKey, setDragOverDateKey] = useState<string | null>(null);
  const [moveMenuKey, setMoveMenuKey] = useState<string | null>(null);

  const dayMap = useMemo(
    () =>
      buildCalendarDayMap({
        questions,
        nodes,
        galaxies,
        learningStates,
        reviewHistory,
        galaxyFilterId: galaxyFilterId === 'all' ? null : galaxyFilterId,
        today,
      }),
    [questions, nodes, galaxies, learningStates, reviewHistory, galaxyFilterId, today]
  );

  const yearMonths = useMemo(
    () => buildYearCalendar(activeYear, today),
    [activeYear, today]
  );

  const activeMonthGrid = useMemo(
    () => buildMonthGrid(activeYear, activeMonth, today),
    [activeYear, activeMonth, today]
  );

  const yearTotalCount = useMemo(
    () => countYearScheduledReviews(dayMap, activeYear),
    [dayMap, activeYear]
  );

  const overdueTotalCount = useMemo(() => {
    let total = 0;
    for (const summary of Object.values(dayMap)) {
      total += summary.overdueCount;
    }
    return total;
  }, [dayMap]);

  const dueTodayCount = dayMap[todayKey]?.items.length ?? 0;

  const selectedDay: CalendarDaySummary = dayMap[selectedDateKey] ?? {
    dateKey: selectedDateKey,
    items: [],
    nodeGroups: [],
    galaxyColors: [],
    overdueCount: 0,
    unstudiedCount: 0,
    completedCount: 0,
  };

  const beginDrag = (e: React.DragEvent, payload: DragPayload) => {
    activeDragRef.current = payload;
    setDraggingLabel(payload.label);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify(payload));
    } catch {
      // Fallback via ref garante funcionamento em qualquer navegador
    }
  };

  const endDrag = () => {
    activeDragRef.current = null;
    setDraggingLabel(null);
    setDragOverDateKey(null);
  };

  const handleDragOverCell = (e: React.DragEvent, dateKey: string) => {
    if (!activeDragRef.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDateKey !== dateKey) {
      setDragOverDateKey(dateKey);
    }
  };

  const handleDragLeaveCell = (dateKey: string) => {
    if (dragOverDateKey === dateKey) {
      setDragOverDateKey(null);
    }
  };

  const handleDropOnCell = (e: React.DragEvent, targetDateKey: string) => {
    e.preventDefault();
    let payload = activeDragRef.current;
    if (!payload) {
      try {
        const raw = e.dataTransfer.getData('text/plain');
        if (raw) payload = JSON.parse(raw) as DragPayload;
      } catch {
        payload = null;
      }
    }
    setDragOverDateKey(null);
    setDraggingLabel(null);
    activeDragRef.current = null;

    if (!payload || payload.questionIds.length === 0) return;
    if (payload.sourceDateKey === targetDateKey) return;

    onRescheduleQuestions(payload.questionIds, targetDateKey, payload.label);
    setSelectedDateKey(targetDateKey);
  };

  const handleJumpToday = () => {
    setActiveYear(today.getFullYear());
    setActiveMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  };

  const handlePrevPeriod = () => {
    if (viewMode === 'year') {
      setActiveYear((y) => y - 1);
      return;
    }
    if (activeMonth === 0) {
      setActiveMonth(11);
      setActiveYear((y) => y - 1);
    } else {
      setActiveMonth((m) => m - 1);
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'year') {
      setActiveYear((y) => y + 1);
      return;
    }
    if (activeMonth === 11) {
      setActiveMonth(0);
      setActiveYear((y) => y + 1);
    } else {
      setActiveMonth((m) => m + 1);
    }
  };

  const renderAgendaPanel = (compactHeight = false) => (
    <aside
      aria-label={tr(
        `Agenda de ${formatFullDateKey(selectedDateKey, language)}`,
        `Schedule for ${formatFullDateKey(selectedDateKey, language)}`
      )}
      className={`flex flex-col rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] ${
        compactHeight ? '' : 'lg:sticky lg:top-6 lg:max-h-[calc(100vh-140px)]'
      }`}
    >
      <div className="shrink-0 border-b border-[var(--nexus-border)] px-5 py-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#E6EDF7] text-balance">
              {formatFullDateKey(selectedDateKey, language)}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
              {selectedDay.items.length === 0
                ? tr('Nenhuma revisão agendada', 'No reviews scheduled')
                : `${selectedDay.items.length} ${
                    isEn
                      ? selectedDay.items.length === 1
                        ? 'review'
                        : 'reviews'
                      : selectedDay.items.length === 1
                        ? 'revisão'
                        : 'revisões'
                  } · ${selectedDay.nodeGroups.length} ${
                    isEn
                      ? selectedDay.nodeGroups.length === 1
                        ? 'topic'
                        : 'topics'
                      : selectedDay.nodeGroups.length === 1
                        ? 'tópico'
                        : 'tópicos'
                  }`}
              {selectedDay.completedCount > 0 && (
                <span>
                  {' · '}
                  {isEn
                    ? `${selectedDay.completedCount} done`
                    : `${selectedDay.completedCount} feita${selectedDay.completedCount === 1 ? '' : 's'}`}
                </span>
              )}
            </p>
          </div>
          {selectedDateKey === todayKey && (
            <span className="shrink-0 text-[11px] font-semibold text-[var(--nexus-accent)]">
              {tr('Hoje', 'Today')}
            </span>
          )}
        </div>

        {selectedDay.overdueCount > 0 && (
          <p className="mt-2.5 text-xs text-amber-300 tabular-nums">
            {selectedDay.overdueCount}{' '}
            {isEn
              ? selectedDay.overdueCount === 1
                ? 'overdue review on this day.'
                : 'overdue reviews on this day.'
              : selectedDay.overdueCount === 1
                ? 'revisão atrasada neste dia.'
                : 'revisões atrasadas neste dia.'}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {selectedDay.nodeGroups.length === 0 ? (
          <div className="py-8 text-center">
            <CalendarDays className="mx-auto mb-2.5 h-6 w-6 text-[#64748B]" aria-hidden="true" />
            <p className="text-xs font-medium text-[#CBD5E1]">{tr('Dia livre', 'Free day')}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
              {tr(
                'Arraste uma revisão ou um dia marcado para cá para reagendar.',
                'Drag a review or marked day here to reschedule.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {selectedDay.nodeGroups.map((group) => {
              const groupQuestionIds = group.items.map((it) => it.question.id);
              const groupMoveKey = `group:${group.node.id}:${selectedDateKey}`;
              return (
                <div
                  key={group.node.id}
                  className="border-b border-[var(--nexus-border)] pb-3.5 last:border-b-0 last:pb-0"
                >
                  {/* Cabeçalho arrastável do tópico */}
                  <div
                    draggable
                    onDragStart={(e) =>
                      beginDrag(e, {
                        questionIds: groupQuestionIds,
                        sourceDateKey: selectedDateKey,
                        label: `${group.node.name} (${groupQuestionIds.length})`,
                      })
                    }
                    onDragEnd={endDrag}
                    title={tr(
                      'Arraste para mover todas as revisões deste tópico para outro dia',
                      'Drag to move all reviews of this topic to another day'
                    )}
                    className="group flex cursor-grab items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--nexus-surface)] active:cursor-grabbing"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <GripVertical
                        className="h-3.5 w-3.5 shrink-0 text-[#64748B] transition-colors group-hover:text-[#CBD5E1]"
                        aria-hidden="true"
                      />
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: group.galaxy?.color ?? '#38BDF8' }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs font-semibold text-[#E6EDF7]">
                        {group.node.name}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMoveMenuKey((prev) => (prev === groupMoveKey ? null : groupMoveKey));
                        }}
                        title={tr('Mover tópico para outra data', 'Move topic to another date')}
                        className="rounded px-1.5 py-0.5 text-[10.5px] font-medium text-[#94A3B8] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                      >
                        {tr('Mover', 'Move')}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onLocateNode(group.node.id);
                        }}
                        aria-label={tr(
                          `Localizar ${group.node.name} no Universo`,
                          `Locate ${group.node.name} in Universe`
                        )}
                        title={tr('Ver no Universo', 'View in Universe')}
                        className="rounded p-1 text-[#94A3B8] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                      >
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartReviewNode(group.node.id);
                        }}
                        aria-label={tr(`Revisar ${group.node.name}`, `Review ${group.node.name}`)}
                        title={tr('Revisar este tópico', 'Review this topic')}
                        className="rounded p-1 text-[var(--nexus-accent)] transition-colors hover:bg-[var(--nexus-elevated)]"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {moveMenuKey === groupMoveKey && (
                    <div className="mt-1.5 flex items-center gap-2 px-2">
                      <label className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                        {tr('Nova data:', 'New date:')}
                      </label>
                      <input
                        type="date"
                        defaultValue={selectedDateKey}
                        onChange={(e) => {
                          if (!e.target.value || e.target.value === selectedDateKey) return;
                          onRescheduleQuestions(
                            groupQuestionIds,
                            e.target.value,
                            `${group.node.name} (${groupQuestionIds.length})`
                          );
                          setSelectedDateKey(e.target.value);
                          setMoveMenuKey(null);
                        }}
                        className="h-7 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2 text-[11px] text-[#E6EDF7] tabular-nums"
                      />
                    </div>
                  )}

                  {/* Perguntas individuais arrastáveis */}
                  <ul className="mt-1.5 space-y-1 pl-2">
                    {group.items.map((item) => {
                      const qMoveKey = `q:${item.question.id}`;
                      return (
                        <li key={item.question.id}>
                          <div
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              beginDrag(e, {
                                questionIds: [item.question.id],
                                sourceDateKey: selectedDateKey,
                                label: item.question.questionText.slice(0, 48),
                              });
                            }}
                            onDragEnd={endDrag}
                            title={tr(
                              'Arraste para qualquer dia do calendário',
                              'Drag to any day on the calendar'
                            )}
                            className="group flex cursor-grab items-start gap-2 rounded-lg border border-transparent bg-[var(--nexus-surface)]/65 px-2.5 py-2 text-left transition-colors hover:border-[var(--nexus-border-strong)] hover:bg-[var(--nexus-surface)] active:cursor-grabbing"
                          >
                            <GripVertical
                              className="mt-0.5 h-3 w-3 shrink-0 text-[#64748B] group-hover:text-[#CBD5E1]"
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-2 text-xs leading-snug text-[#CBD5E1]">
                                {item.question.questionText}
                              </p>
                              <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-[#64748B]">
                                <span
                                  className={
                                    item.isOverdue
                                      ? 'font-medium text-amber-300'
                                      : item.isUnstudied
                                        ? 'text-sky-300/90'
                                        : 'text-[#64748B]'
                                  }
                                >
                                  {item.isOverdue
                                    ? tr('Atrasada', 'Overdue')
                                    : item.isUnstudied
                                      ? tr('Nova pergunta', 'New question')
                                      : tr('Agendada', 'Scheduled')}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMoveMenuKey((prev) => (prev === qMoveKey ? null : qMoveKey));
                                  }}
                                  className="font-medium text-[#94A3B8] hover:text-[#E6EDF7]"
                                >
                                  {tr('Data', 'Date')}
                                </button>
                              </div>
                            </div>
                          </div>
                          {moveMenuKey === qMoveKey && (
                            <div className="mt-1 flex items-center gap-2 px-2">
                              <label className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                                {tr('Mover para:', 'Move to:')}
                              </label>
                              <input
                                type="date"
                                defaultValue={selectedDateKey}
                                onChange={(e) => {
                                  if (!e.target.value || e.target.value === selectedDateKey) return;
                                  onRescheduleQuestions(
                                    [item.question.id],
                                    e.target.value,
                                    item.question.questionText.slice(0, 48)
                                  );
                                  setSelectedDateKey(e.target.value);
                                  setMoveMenuKey(null);
                                }}
                                className="h-7 flex-1 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2 text-[11px] text-[#E6EDF7] tabular-nums"
                              />
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-[var(--nexus-border)] px-5 py-3 text-[11px] text-[#64748B]">
        {draggingLabel
          ? tr(
              `Solte "${draggingLabel}" em qualquer dia para reagendar.`,
              `Drop "${draggingLabel}" on any day to reschedule.`
            )
          : tr(
              'Arraste um tópico, pergunta ou dia inteiro para outra data.',
              'Drag a topic, question, or whole day to another date.'
            )}
      </div>
    </aside>
  );

  return (
    <main className="animate-screen-in flex-1 overflow-y-auto bg-[var(--nexus-bg)] px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-[1400px] space-y-6">
        {/* Cabeçalho e controles principais */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--nexus-border)] pb-5">
          <div>
            <h1 className="text-2xl font-semibold text-[#E6EDF7]">
              {tr('Calendário de revisões', 'Review calendar')}
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8] tabular-nums">
              {isEn
                ? `${yearTotalCount} scheduled ${yearTotalCount === 1 ? 'review' : 'reviews'} in ${activeYear} · ${dueTodayCount} today${overdueTotalCount > 0 ? ` · ${overdueTotalCount} overdue` : ''}`
                : `${yearTotalCount} ${yearTotalCount === 1 ? 'revisão agendada' : 'revisões agendadas'} em ${activeYear} · ${dueTodayCount} hoje${overdueTotalCount > 0 ? ` · ${overdueTotalCount} atrasada${overdueTotalCount === 1 ? '' : 's'}` : ''}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canUndoReschedule && onUndoReschedule && (
              <button
                type="button"
                onClick={onUndoReschedule}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Desfazer', 'Undo')}
              </button>
            )}

            <select
              aria-label={tr('Filtrar por galáxia', 'Filter by galaxy')}
              value={galaxyFilterId}
              onChange={(e) => setGalaxyFilterId(e.target.value)}
              className="h-9 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 text-xs text-[#CBD5E1] focus:border-[var(--nexus-accent)]"
            >
              <option value="all">{tr('Todas as galáxias', 'All galaxies')}</option>
              {galaxies.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            <div className="inline-flex h-9 items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-0.5">
              <button
                type="button"
                onClick={handlePrevPeriod}
                aria-label={
                  viewMode === 'year'
                    ? tr('Ano anterior', 'Previous year')
                    : tr('Mês anterior', 'Previous month')
                }
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#94A3B8] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[84px] px-2 text-center text-xs font-semibold text-[#E6EDF7] tabular-nums whitespace-nowrap">
                {viewMode === 'year'
                  ? activeYear
                  : `${monthNames[activeMonth]} ${activeYear}`}
              </span>
              <button
                type="button"
                onClick={handleNextPeriod}
                aria-label={
                  viewMode === 'year'
                    ? tr('Próximo ano', 'Next year')
                    : tr('Próximo mês', 'Next month')
                }
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#94A3B8] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleJumpToday}
              className="inline-flex h-9 items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7] whitespace-nowrap shrink-0"
            >
              {tr('Hoje', 'Today')}
            </button>

            <div
              role="tablist"
              aria-label={tr('Modo de visualização do calendário', 'Calendar view mode')}
              className="inline-flex h-9 items-center rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'year'}
                onClick={() => setViewMode('year')}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'year'
                    ? 'bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                {tr('Ano', 'Year')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'month'}
                onClick={() => setViewMode('month')}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'month'
                    ? 'bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                    : 'text-[#94A3B8] hover:text-[#E6EDF7]'
                }`}
              >
                {tr('Mês', 'Month')}
              </button>
            </div>
          </div>
        </div>

        {/* Legenda discreta e sem caixas */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm ring-1 ring-[var(--nexus-accent)]" aria-hidden="true" />
              {tr('Hoje', 'Today')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500/20" aria-hidden="true" />
              1–2
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500/38" aria-hidden="true" />
              {tr('3+ revisões', '3+ reviews')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/28" aria-hidden="true" />
              {tr('Atrasada', 'Overdue')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-full bg-emerald-400/75" aria-hidden="true" />
              {tr('Revisão feita', 'Completed review')}
            </span>
          </div>

          {galaxies.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              {galaxies.slice(0, 6).map((g) => (
                <span key={g.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: g.color }}
                    aria-hidden="true"
                  />
                  <span>{g.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Estado vazio quando não existem perguntas */}
        {questions.length === 0 ? (
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-12 text-center">
            <CalendarDays className="mx-auto mb-3 h-8 w-8 text-[#64748B]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#E6EDF7]">
              {tr('Nenhuma revisão cadastrada ainda', 'No reviews registered yet')}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">
              {tr(
                'Adicione perguntas aos seus astros no Universo para acompanhar o cronograma anual e organizar suas revisões arrastando entre os dias.',
                'Add questions to your astros in the Universe to follow the yearly schedule and organize reviews by dragging between days.'
              )}
            </p>
            <button
              type="button"
              onClick={onOpenUniverse}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]"
            >
              {tr('Ir para o Universo', 'Go to Universe')}
            </button>
          </div>
        ) : viewMode === 'year' ? (
          /* Visualização Anual: todos os 12 meses + painel lateral do dia */
          <div
            key={`year-${activeYear}`}
            className="animate-tab-in grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {yearMonths.map((cells, monthIndex) => {
                const monthTotal = countMonthScheduledReviews(dayMap, activeYear, monthIndex);
                const isCurrentMonth =
                  activeYear === today.getFullYear() && monthIndex === today.getMonth();

                return (
                  <section
                    key={monthIndex}
                    aria-label={tr(
                      `${monthNames[monthIndex]} de ${activeYear}`,
                      `${monthNames[monthIndex]} ${activeYear}`
                    )}
                    className={`rounded-xl border p-3.5 ${
                      isCurrentMonth
                        ? 'border-[var(--nexus-accent)]/40 bg-[var(--nexus-panel)]'
                        : 'border-[var(--nexus-border)] bg-[var(--nexus-panel)]/90'
                    }`}
                  >
                    <div className="mb-2.5 flex items-baseline justify-between gap-2 px-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMonth(monthIndex);
                          setViewMode('month');
                        }}
                        title={tr(
                          `Abrir visão mensal de ${monthNames[monthIndex]}`,
                          `Open monthly view for ${monthNames[monthIndex]}`
                        )}
                        className="text-sm font-semibold text-[#E6EDF7] transition-colors hover:text-[var(--nexus-accent)]"
                      >
                        {monthNames[monthIndex]}
                      </button>
                      <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                        {monthTotal > 0 ? `${monthTotal} rev.` : '—'}
                      </span>
                    </div>

                    <div className="mb-1 grid grid-cols-7 gap-0.5 text-center text-[10px] font-medium text-[#64748B]">
                      {weekdayMin.map((wd, i) => (
                        <span key={i} className="py-0.5">
                          {wd}
                        </span>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {cells.map((cell) => {
                        if (!cell.inCurrentMonth) {
                          return (
                            <div
                              key={cell.dateKey}
                              aria-hidden="true"
                              className="h-9 rounded-md"
                            />
                          );
                        }

                        const summary = dayMap[cell.dateKey];
                        const count = summary?.items.length ?? 0;
                        const hasOverdue = (summary?.overdueCount ?? 0) > 0;
                        const completedCount = summary?.completedCount ?? 0;
                        const isSelected = cell.dateKey === selectedDateKey;
                        const isDragTarget = dragOverDateKey === cell.dateKey;
                        const densityClass = getDensityClasses(count, hasOverdue, isSelected);
                        const titleParts = [formatShortDateKey(cell.dateKey, language)];
                        if (count > 0) {
                          titleParts.push(
                            isEn
                              ? `${count} ${count === 1 ? 'review' : 'reviews'} (drag to move day)`
                              : `${count} ${count === 1 ? 'revisão' : 'revisões'} (arraste para mover o dia)`
                          );
                        }
                        if (completedCount > 0) {
                          titleParts.push(
                            isEn
                              ? `${completedCount} completed`
                              : `${completedCount} concluída${completedCount === 1 ? '' : 's'}`
                          );
                        }

                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            draggable={count > 0}
                            onDragStart={(e) => {
                              if (!summary || count === 0) return;
                              beginDrag(e, {
                                questionIds: summary.items.map((it) => it.question.id),
                                sourceDateKey: cell.dateKey,
                                label: isEn
                                  ? `${count} ${count === 1 ? 'review' : 'reviews'} from ${formatShortDateKey(cell.dateKey, language)}`
                                  : `${count} ${count === 1 ? 'revisão' : 'revisões'} de ${formatShortDateKey(cell.dateKey, language)}`,
                              });
                            }}
                            onDragEnd={endDrag}
                            onDragOver={(e) => handleDragOverCell(e, cell.dateKey)}
                            onDragLeave={() => handleDragLeaveCell(cell.dateKey)}
                            onDrop={(e) => handleDropOnCell(e, cell.dateKey)}
                            onClick={() => setSelectedDateKey(cell.dateKey)}
                            title={titleParts.join(' · ')}
                            aria-label={titleParts.join(', ')}
                            aria-pressed={isSelected}
                            className={`relative flex h-9 flex-col items-center justify-center rounded-md text-xs transition-all tabular-nums ${densityClass} ${
                              count > 0 ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                            } ${
                              cell.isToday && !isSelected
                                ? 'ring-1 ring-[var(--nexus-accent)]/85 font-semibold text-[var(--nexus-accent)]'
                                : ''
                            } ${
                              isDragTarget
                                ? 'scale-105 bg-[var(--nexus-accent)]/30 ring-2 ring-[var(--nexus-accent)] text-white z-10'
                                : ''
                            }`}
                          >
                            <span className={cell.isToday || count > 0 ? 'font-semibold leading-none' : 'leading-none'}>
                              {cell.dayNumber}
                            </span>

                            {/* Marcadores das galáxias com revisão neste dia */}
                            <span className="mt-1 flex h-1.5 items-center justify-center gap-0.5">
                              {count > 0 ? (
                                summary.galaxyColors.slice(0, 3).map((color, idx) => (
                                  <span
                                    key={idx}
                                    className="h-1 w-1 rounded-full"
                                    style={{ backgroundColor: color }}
                                    aria-hidden="true"
                                  />
                                ))
                              ) : completedCount > 0 ? (
                                <span
                                  className="h-1 w-2.5 rounded-full bg-emerald-400/75"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </span>

                            {count > 0 && (
                              <span className="sr-only">
                                {tr(`${count} revisões agendadas`, `${count} reviews scheduled`)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>

            {renderAgendaPanel()}
          </div>
        ) : (
          /* Visualização Mensal expandida: arrastar diretamente entre células */
          <div
            key={`month-${activeYear}-${activeMonth}`}
            className="animate-tab-in space-y-6"
          >
            <div className="overflow-x-auto rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)]">
              <div className="min-w-[780px]">
                <div className="grid grid-cols-7 border-b border-[var(--nexus-border)] bg-[var(--nexus-surface)]/50">
                  {weekdayShort.map((wd) => (
                    <div
                      key={wd}
                      className="px-3 py-2.5 text-center text-xs font-medium text-[#94A3B8]"
                    >
                      {wd}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 divide-x divide-y divide-[var(--nexus-border)]">
                  {activeMonthGrid.map((cell) => {
                    const summary = dayMap[cell.dateKey];
                    const groups = summary?.nodeGroups ?? [];
                    const totalCount = summary?.items.length ?? 0;
                    const completedCount = summary?.completedCount ?? 0;
                    const isSelected = cell.dateKey === selectedDateKey;
                    const isDragTarget = dragOverDateKey === cell.dateKey;
                    const visibleGroups = groups.slice(0, 3);
                    const hiddenGroupCount = Math.max(0, groups.length - visibleGroups.length);

                    return (
                      <div
                        key={cell.dateKey}
                        onDragOver={(e) => handleDragOverCell(e, cell.dateKey)}
                        onDragLeave={() => handleDragLeaveCell(cell.dateKey)}
                        onDrop={(e) => handleDropOnCell(e, cell.dateKey)}
                        onClick={() => setSelectedDateKey(cell.dateKey)}
                        className={`flex min-h-[124px] cursor-pointer flex-col p-2 transition-colors ${
                          !cell.inCurrentMonth
                            ? 'bg-[var(--nexus-bg)]/45 opacity-55'
                            : isSelected
                              ? 'bg-[var(--nexus-accent)]/8'
                              : 'hover:bg-[var(--nexus-surface)]/45'
                        } ${
                          isDragTarget
                            ? 'bg-[var(--nexus-accent)]/22 ring-2 ring-inset ring-[var(--nexus-accent)]'
                            : isSelected
                              ? 'ring-1 ring-inset ring-[var(--nexus-accent)]/70'
                              : ''
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-1">
                          <span
                            className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-xs tabular-nums ${
                              cell.isToday
                                ? 'bg-[var(--nexus-accent)] font-semibold text-[var(--nexus-accent-ink)]'
                                : 'font-medium text-[#CBD5E1]'
                            }`}
                          >
                            {cell.dayNumber}
                          </span>
                          <span className="font-mono text-[10.5px] text-[#64748B] tabular-nums">
                            {totalCount > 0 ? `${totalCount}` : completedCount > 0 ? `${completedCount}✓` : ''}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col gap-1">
                          {visibleGroups.map((group) => (
                            <button
                              key={group.node.id}
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                beginDrag(e, {
                                  questionIds: group.items.map((it) => it.question.id),
                                  sourceDateKey: cell.dateKey,
                                  label: `${group.node.name} (${group.items.length})`,
                                });
                              }}
                              onDragEnd={endDrag}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDateKey(cell.dateKey);
                              }}
                              title={tr(
                                `Arraste para mover ${group.node.name} (${group.items.length}) para outro dia`,
                                `Drag to move ${group.node.name} (${group.items.length}) to another day`
                              )}
                              className={`flex w-full cursor-grab items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-left text-[11px] transition-colors active:cursor-grabbing ${
                                group.overdueCount > 0
                                  ? 'border-amber-500/35 bg-amber-500/12 text-amber-100 hover:bg-amber-500/20'
                                  : 'border-[var(--nexus-border)] bg-[var(--nexus-surface)] text-[#CBD5E1] hover:border-[var(--nexus-border-strong)] hover:text-[#E6EDF7]'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: group.galaxy?.color ?? '#38BDF8' }}
                                  aria-hidden="true"
                                />
                                <span className="truncate font-medium">{group.node.name}</span>
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-[#94A3B8] tabular-nums">
                                {group.items.length}
                              </span>
                            </button>
                          ))}

                          {hiddenGroupCount > 0 && (
                            <span className="px-1 text-[10.5px] text-[#94A3B8] tabular-nums">
                              +{hiddenGroupCount}{' '}
                              {isEn
                                ? hiddenGroupCount === 1
                                  ? 'topic'
                                  : 'topics'
                                : hiddenGroupCount === 1
                                  ? 'tópico'
                                  : 'tópicos'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {renderAgendaPanel(true)}
          </div>
        )}
      </div>
    </main>
  );
}
