import type {
  Galaxy,
  KnowledgeNode,
  LearningState,
  Question,
  ReviewHistoryItem,
} from '../types/nexus';
import { createInitialLearningState } from './fsrs';

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAY_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const WEEKDAY_MIN_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;
export const WEEKDAY_MIN_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface CalendarDayCell {
  dateKey: string;
  year: number;
  monthIndex: number;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  isWeekend: boolean;
}

export interface ScheduledReviewItem {
  question: Question;
  node: KnowledgeNode;
  galaxy: Galaxy | undefined;
  state: LearningState | undefined;
  dateKey: string;
  isOverdue: boolean;
  isDueToday: boolean;
  isUnstudied: boolean;
}

export interface DayNodeGroup {
  node: KnowledgeNode;
  galaxy: Galaxy | undefined;
  items: ScheduledReviewItem[];
  overdueCount: number;
}

export interface CalendarDaySummary {
  dateKey: string;
  items: ScheduledReviewItem[];
  nodeGroups: DayNodeGroup[];
  galaxyColors: string[];
  overdueCount: number;
  unstudiedCount: number;
  completedCount: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Converte um Date para chave local 'YYYY-MM-DD' sem distorção de fuso horário UTC.
 */
export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Interpreta uma chave 'YYYY-MM-DD' como meia-noite no horário local.
 */
export function parseLocalDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Formata uma chave 'YYYY-MM-DD' para exibição amigável ('24/12/2026' ou '12/24/2026').
 */
export function formatShortDateKey(key: string, language: 'pt-BR' | 'en' = 'pt-BR'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return key;
  return language === 'en'
    ? `${match[2]}/${match[3]}/${match[1]}`
    : `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Formata uma chave 'YYYY-MM-DD' por extenso no idioma selecionado.
 */
export function formatFullDateKey(key: string, language: 'pt-BR' | 'en' = 'pt-BR'): string {
  const date = parseLocalDateKey(key);
  if (!date) return key;
  try {
    const formatted = new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return formatShortDateKey(key, language);
  }
}

/**
 * Constrói a grade de dias (7 colunas, Dom–Sáb) para um mês específico.
 */
export function buildMonthGrid(
  year: number,
  monthIndex: number,
  today: Date = new Date()
): CalendarDayCell[] {
  const todayKey = toLocalDateKey(today);
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstOfMonth.getDay(); // 0 = Dom
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - startWeekday;
    const cellDate = new Date(year, monthIndex, 1 + dayOffset, 0, 0, 0, 0);
    const dateKey = toLocalDateKey(cellDate);
    const weekday = cellDate.getDay();
    cells.push({
      dateKey,
      year: cellDate.getFullYear(),
      monthIndex: cellDate.getMonth(),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex && cellDate.getFullYear() === year,
      isToday: dateKey === todayKey,
      isPast: dateKey < todayKey,
      isWeekend: weekday === 0 || weekday === 6,
    });
  }
  return cells;
}

/**
 * Constrói as 12 grades mensais de um ano completo.
 */
export function buildYearCalendar(
  year: number,
  today: Date = new Date()
): CalendarDayCell[][] {
  return Array.from({ length: 12 }, (_, monthIndex) =>
    buildMonthGrid(year, monthIndex, today)
  );
}

/**
 * Determina a chave de data local ('YYYY-MM-DD') em que a pergunta está agendada.
 * Perguntas nunca estudadas sem data válida ficam agendadas para hoje.
 */
export function getScheduledDateKey(
  state: LearningState | undefined,
  today: Date = new Date()
): string {
  const todayKey = toLocalDateKey(today);
  if (!state?.dueDate) return todayKey;
  const dueMs = Date.parse(state.dueDate);
  if (!Number.isFinite(dueMs)) return todayKey;
  const dueKey = toLocalDateKey(new Date(dueMs));
  // Se nunca foi estudada e não está no futuro, agrupa no dia de hoje para não poluir dias passados
  if (!state.lastReviewedAt && dueKey < todayKey) {
    return todayKey;
  }
  return dueKey;
}

/**
 * Reagenda uma pergunta para uma nova data local sem alterar estabilidade, dificuldade ou histórico FSRS.
 */
export function rescheduleLearningState(
  prevState: LearningState | undefined,
  questionId: string,
  targetDateKey: string,
  now: Date = new Date()
): LearningState {
  const targetDate = parseLocalDateKey(targetDateKey);
  if (!targetDate) {
    throw new Error(`Data inválida para reagendamento: ${targetDateKey}`);
  }

  // Usa 00:00 local do dia alvo para que a pergunta fique disponível desde o início daquele dia
  // e pertença de forma inequívoca ao dia local escolhido.
  const nextDueIso = targetDate.toISOString();
  const base = prevState ?? createInitialLearningState(questionId, now.toISOString());

  let nextIntervalDays = base.intervalDays;
  if (base.lastReviewedAt) {
    const lastMs = Date.parse(base.lastReviewedAt);
    if (Number.isFinite(lastMs)) {
      const diffDays = (targetDate.getTime() - lastMs) / MS_PER_DAY;
      nextIntervalDays = Number(Math.max(0.007, diffDays).toFixed(4));
    }
  } else {
    const diffFromNow = (targetDate.getTime() - now.getTime()) / MS_PER_DAY;
    nextIntervalDays = Number(Math.max(0, diffFromNow).toFixed(4));
  }

  return {
    ...base,
    questionId,
    dueDate: nextDueIso,
    intervalDays: nextIntervalDays,
  };
}

/**
 * Agrupa revisões agendadas e revisões já concluídas por data local ('YYYY-MM-DD').
 */
export function buildCalendarDayMap(params: {
  questions: Question[];
  nodes: KnowledgeNode[];
  galaxies: Galaxy[];
  learningStates: Record<string, LearningState>;
  reviewHistory: ReviewHistoryItem[];
  galaxyFilterId?: string | null;
  today?: Date;
}): Record<string, CalendarDaySummary> {
  const today = params.today ?? new Date();
  const todayKey = toLocalDateKey(today);
  const nodeMap = new Map<string, KnowledgeNode>(params.nodes.map((n) => [n.id, n]));
  const galaxyMap = new Map<string, Galaxy>(params.galaxies.map((g) => [g.id, g]));
  const dayMap: Record<string, CalendarDaySummary> = {};

  const ensureDay = (dateKey: string): CalendarDaySummary => {
    let entry = dayMap[dateKey];
    if (!entry) {
      entry = {
        dateKey,
        items: [],
        nodeGroups: [],
        galaxyColors: [],
        overdueCount: 0,
        unstudiedCount: 0,
        completedCount: 0,
      };
      dayMap[dateKey] = entry;
    }
    return entry;
  };

  for (const question of params.questions) {
    const node = nodeMap.get(question.nodeId);
    if (!node) continue;
    if (params.galaxyFilterId && node.galaxyId !== params.galaxyFilterId) continue;

    const galaxy = galaxyMap.get(node.galaxyId);
    const state = params.learningStates[question.id];
    const dateKey = getScheduledDateKey(state, today);
    const isUnstudied = !state || !state.lastReviewedAt;
    const isOverdue = !isUnstudied && dateKey < todayKey;
    const isDueToday = dateKey === todayKey;

    const day = ensureDay(dateKey);
    day.items.push({
      question,
      node,
      galaxy,
      state,
      dateKey,
      isOverdue,
      isDueToday,
      isUnstudied,
    });
    if (isOverdue) day.overdueCount += 1;
    if (isUnstudied) day.unstudiedCount += 1;
  }

  for (const rev of params.reviewHistory) {
    const node = nodeMap.get(rev.nodeId);
    if (params.galaxyFilterId && (!node || node.galaxyId !== params.galaxyFilterId)) {
      continue;
    }
    const revMs = Date.parse(rev.reviewedAt);
    if (!Number.isFinite(revMs)) continue;
    const revKey = toLocalDateKey(new Date(revMs));
    ensureDay(revKey).completedCount += 1;
  }

  // Ordena itens e monta agrupamentos por astro + paleta única de galáxias por dia
  for (const day of Object.values(dayMap)) {
    const colorSet = new Set<string>();
    const groupsByNode = new Map<string, DayNodeGroup>();

    day.items.sort((a, b) => {
      const galCompare = (a.galaxy?.name ?? '').localeCompare(b.galaxy?.name ?? '', 'pt-BR');
      if (galCompare !== 0) return galCompare;
      const nodeCompare = a.node.name.localeCompare(b.node.name, 'pt-BR');
      if (nodeCompare !== 0) return nodeCompare;
      return a.question.questionText.localeCompare(b.question.questionText, 'pt-BR');
    });

    for (const item of day.items) {
      if (item.galaxy?.color) colorSet.add(item.galaxy.color);
      let group = groupsByNode.get(item.node.id);
      if (!group) {
        group = {
          node: item.node,
          galaxy: item.galaxy,
          items: [],
          overdueCount: 0,
        };
        groupsByNode.set(item.node.id, group);
      }
      group.items.push(item);
      if (item.isOverdue) group.overdueCount += 1;
    }

    day.nodeGroups = Array.from(groupsByNode.values());
    day.galaxyColors = Array.from(colorSet).slice(0, 4);
  }

  return dayMap;
}

/**
 * Soma quantidade de revisões agendadas em um determinado mês e ano.
 */
export function countMonthScheduledReviews(
  dayMap: Record<string, CalendarDaySummary>,
  year: number,
  monthIndex: number
): number {
  const prefix = `${year}-${pad2(monthIndex + 1)}-`;
  let total = 0;
  for (const [key, summary] of Object.entries(dayMap)) {
    if (key.startsWith(prefix)) {
      total += summary.items.length;
    }
  }
  return total;
}

/**
 * Soma quantidade de revisões agendadas em um ano inteiro.
 */
export function countYearScheduledReviews(
  dayMap: Record<string, CalendarDaySummary>,
  year: number
): number {
  const prefix = `${year}-`;
  let total = 0;
  for (const [key, summary] of Object.entries(dayMap)) {
    if (key.startsWith(prefix)) {
      total += summary.items.length;
    }
  }
  return total;
}
