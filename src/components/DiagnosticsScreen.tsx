import { useRef } from 'react';
import {
  Compass,
  Download,
  FolderOpen,
  FolderSync,
  HardDrive,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Unlink,
  Upload,
} from 'lucide-react';
import type {
  Galaxy,
  KnowledgeNode,
  MasteryStatus,
  NodeMastery,
  ReviewHistoryItem,
} from '../types/nexus';
import {
  computeRetentionTimeline,
  MASTERY_META,
  type GalaxyMasterySummary,
} from '../engine/mastery';
import { formatBytes, type StorageHealthInfo } from '../engine/dbUtils';
import type { DesktopInfo, DesktopSyncStatus } from '../engine/desktopBridge';
import { getMasteryLabel, useI18n } from '../i18n';
import { GoogleDriveSyncCard, type GoogleDriveSyncProps } from './GoogleDriveSyncCard';

interface DiagnosticsScreenProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  masteries: Record<string, NodeMastery>;
  galaxySummaries: Record<string, GalaxyMasterySummary>;
  reviewHistory: ReviewHistoryItem[];
  totalDueCount: number;
  questionCount: number;
  attachmentCount: number;
  storageHealth: StorageHealthInfo | null;
  desktopInfo?: DesktopInfo | null;
  syncStatus?: DesktopSyncStatus | null;
  syncBusy?: boolean;
  googleDrive?: GoogleDriveSyncProps;
  onLocateNode: (nodeId: string) => void;
  onStartReviewNode: (nodeId: string) => void;
  onStartReviewAll: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenDesktopBackup?: () => void;
  onRevealDataFolder?: () => void;
  onChooseSyncFolder?: () => void;
  onSyncNow?: () => void;
  onPushSync?: () => void;
  onPullSync?: () => void;
  onToggleAutoSync?: (enabled: boolean) => void;
  onRevealSyncFolder?: () => void;
  onClearSyncFolder?: () => void;
  onRequestPersist: () => void;
  onResetSeed: () => void;
}

const STATUS_ORDER: MasteryStatus[] = ['mastered', 'unstable', 'learning', 'critical', 'unstudied'];

export function DiagnosticsScreen({
  galaxies,
  nodes,
  masteries,
  galaxySummaries,
  reviewHistory,
  totalDueCount,
  questionCount,
  attachmentCount,
  storageHealth,
  desktopInfo,
  syncStatus,
  syncBusy = false,
  googleDrive,
  onLocateNode,
  onStartReviewNode,
  onStartReviewAll,
  onExportJson,
  onImportJson,
  onOpenDesktopBackup,
  onRevealDataFolder,
  onChooseSyncFolder,
  onSyncNow,
  onPushSync,
  onPullSync,
  onToggleAutoSync,
  onRevealSyncFolder,
  onClearSyncFolder,
  onRequestPersist,
  onResetSeed,
}: DiagnosticsScreenProps) {
  const { language, isEn, tr } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allMasteries = nodes.map((n) => masteries[n.id]).filter(Boolean);
  const evaluated = allMasteries.filter((m) => m.score !== null);
  const overallScore =
    evaluated.length > 0
      ? Math.round(evaluated.reduce((sum, m) => sum + (m.score ?? 0), 0) / evaluated.length)
      : 0;

  const countsByStatus: Record<MasteryStatus, number> = {
    mastered: allMasteries.filter((m) => m.status === 'mastered').length,
    unstable: allMasteries.filter((m) => m.status === 'unstable').length,
    learning: allMasteries.filter((m) => m.status === 'learning').length,
    critical: allMasteries.filter((m) => m.status === 'critical').length,
    unstudied: allMasteries.filter((m) => m.status === 'unstudied').length,
  };

  const criticalNodes = nodes
    .filter((n) => masteries[n.id]?.status === 'critical')
    .sort((a, b) => (masteries[a.id]?.score ?? 0) - (masteries[b.id]?.score ?? 0));

  const unstableNodes = nodes
    .filter((n) => masteries[n.id]?.status === 'unstable')
    .sort((a, b) => (masteries[a.id]?.score ?? 0) - (masteries[b.id]?.score ?? 0));

  const masteredNodes = nodes
    .filter((n) => masteries[n.id]?.status === 'mastered')
    .sort((a, b) => (masteries[b.id]?.score ?? 0) - (masteries[a.id]?.score ?? 0));

  const timeline = computeRetentionTimeline(reviewHistory, 14);
  const maxReviews = Math.max(4, ...timeline.map((p) => p.reviews));

  // Dimensões do gráfico SVG de evolução
  const chartW = 640;
  const chartH = 180;
  const padL = 28;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const barStep = plotW / Math.max(1, timeline.length);

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--nexus-bg)] px-4 py-6 sm:px-8 sm:py-8 animate-screen-in">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Cabeçalho */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--nexus-border)] pb-5">
          <div>
            <h1 className="text-2xl font-semibold text-[#E6EDF7]">
              {tr('Diagnóstico de domínio', 'Mastery diagnostics')}
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {tr(
                'Panorama local das suas forças, lacunas de aprendizagem e revisões programadas.',
                'Local overview of your strengths, learning gaps, and scheduled reviews.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onStartReviewAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3.5 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
            >
              <Play className="h-3.5 w-3.5" />
              {tr(`Revisar pendentes (${totalDueCount})`, `Review due (${totalDueCount})`)}
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              <Download className="h-3.5 w-3.5" />
              {tr('Salvar no computador', 'Save to computer')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenDesktopBackup) onOpenDesktopBackup();
                else fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              <Upload className="h-3.5 w-3.5" />
              {tr('Importar', 'Import')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onImportJson(file);
              }}
            />
            <button
              type="button"
              onClick={onResetSeed}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#E6EDF7]"
              title={tr('Restaurar universo de exemplo inicial', 'Restore initial sample universe')}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {tr('Restaurar exemplo', 'Restore sample')}
            </button>
          </div>
        </div>

        {/* Faixa de indicadores tabulares */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-4">
            <div className="text-xs text-[#94A3B8]">{tr('Domínio geral', 'Overall mastery')}</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#E6EDF7] tabular-nums">
              {overallScore}%
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
              {evaluated.length}/{nodes.length} {tr('avaliados', 'assessed')}
            </div>
          </div>

          {(['mastered', 'unstable', 'learning', 'critical'] as MasteryStatus[]).map((status) => {
            const meta = MASTERY_META[status];
            return (
              <div key={status} className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-4">
                <div className="text-xs" style={{ color: meta.color }}>
                  {meta.glyph} {getMasteryLabel(status, language)}
                </div>
                <div className="mt-1.5 font-mono text-2xl font-semibold text-[#E6EDF7] tabular-nums">
                  {countsByStatus[status]}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">{tr('tópicos', 'topics')}</div>
              </div>
            );
          })}

          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-4">
            <div className="text-xs text-sky-300">{tr('Pendentes agora', 'Due now')}</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-[#E6EDF7] tabular-nums">
              {totalDueCount}
            </div>
            <div className="mt-0.5 text-[11px] text-[#64748B]">{tr('perguntas', 'questions')}</div>
          </div>
        </section>

        {/* Distribuição geral + Gráfico de evolução */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5 lg:col-span-5">
            <h2 className="text-sm font-semibold text-[#E6EDF7]">
              {tr('Distribuição por galáxia', 'Distribution by galaxy')}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {tr(
                'Um erro em um subtópico gera alerta, sem tornar toda a galáxia vermelha.',
                'A mistake in one subtopic triggers an alert without turning the whole galaxy red.'
              )}
            </p>

            {/* Barra global proporcional */}
            <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--nexus-bg)]">
              {STATUS_ORDER.map((status) => {
                const count = countsByStatus[status];
                if (count === 0 || nodes.length === 0) return null;
                return (
                  <div
                    key={status}
                    style={{
                      width: `${(count / nodes.length) * 100}%`,
                      backgroundColor: MASTERY_META[status].color,
                    }}
                    title={`${getMasteryLabel(status, language)}: ${count}`}
                  />
                );
              })}
            </div>

            <div className="mt-5 space-y-4">
              {galaxies.map((galaxy) => {
                const s = galaxySummaries[galaxy.id];
                if (!s) return null;
                return (
                  <div key={galaxy.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: galaxy.color }}
                        />
                        <span className="font-medium text-[#E6EDF7]">{galaxy.name}</span>
                        {s.attentionAlert && (
                          <span className="text-amber-300">
                            ▲ {s.criticalCount}{' '}
                            {isEn
                              ? 'critical'
                              : s.criticalCount === 1
                                ? 'crítico'
                                : 'críticos'}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[#CBD5E1] tabular-nums">
                        {s.averageScore !== null ? `${s.averageScore}%` : '—'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--nexus-bg)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${s.averageScore ?? 0}%`,
                          backgroundColor: galaxy.color,
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-x-2 text-[11px] text-[#64748B] tabular-nums">
                      <span>
                        {s.masteredCount}{' '}
                        {isEn
                          ? 'mastered'
                          : s.masteredCount === 1
                            ? 'dominado'
                            : 'dominados'}
                      </span>
                      <span>·</span>
                      <span>
                        {s.unstableCount}{' '}
                        {isEn
                          ? 'unstable'
                          : s.unstableCount === 1
                            ? 'instável'
                            : 'instáveis'}
                      </span>
                      <span>·</span>
                      <span>
                        {s.learningCount} {tr('em aprendizagem', 'learning')}
                      </span>
                      <span>·</span>
                      <span>
                        {s.dueCount}{' '}
                        {isEn ? 'due' : s.dueCount === 1 ? 'pendente' : 'pendentes'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Gráfico SVG de revisões nos últimos 14 dias */}
          <div className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#E6EDF7]">
                  {tr('Evolução nos últimos 14 dias', 'Progress over the last 14 days')}
                </h2>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  {tr(
                    'Volume diário de respostas registradas localmente e linha de acerto.',
                    'Daily volume of locally logged answers and accuracy line.'
                  )}
                </p>
              </div>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                {reviewHistory.length} {tr('revisões totais', 'total reviews')}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-48 w-full min-w-[440px]"
                role="img"
                aria-label={tr(
                  'Gráfico de revisões e taxa de acerto nos últimos 14 dias',
                  'Reviews and accuracy chart for the last 14 days'
                )}
              >
                {/* Grades horizontais */}
                {[0, 0.5, 1].map((t) => {
                  const y = padT + plotH * (1 - t);
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={y}
                        y2={y}
                        stroke="#1F2A3D"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        fill="#64748B"
                        fontSize="10"
                        textAnchor="end"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {Math.round(maxReviews * t)}
                      </text>
                    </g>
                  );
                })}

                {/* Barras de volume */}
                {timeline.map((pt, idx) => {
                  const x = padL + idx * barStep + barStep * 0.2;
                  const w = Math.max(8, barStep * 0.6);
                  const h = (pt.reviews / maxReviews) * plotH;
                  const y = padT + plotH - h;
                  return (
                    <g key={pt.dateKey}>
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={Math.max(0, h)}
                        rx={3}
                        fill="#38BDF8"
                        fillOpacity={pt.reviews > 0 ? 0.45 : 0.08}
                      >
                        <title>
                          {isEn
                            ? `${pt.label}: ${pt.reviews} ${pt.reviews === 1 ? 'review' : 'reviews'} · ${pt.accuracy}% accuracy`
                            : `${pt.label}: ${pt.reviews} ${pt.reviews === 1 ? 'revisão' : 'revisões'} · ${pt.accuracy}% acerto`}
                        </title>
                      </rect>
                      {idx % 2 === 0 && (
                        <text
                          x={x + w / 2}
                          y={chartH - 8}
                          fill="#64748B"
                          fontSize="9.5"
                          textAnchor="middle"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {pt.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Linha de taxa de acerto (%) sobre os dias com revisões */}
                {(() => {
                  const activePts = timeline
                    .map((pt, idx) => ({
                      pt,
                      cx: padL + idx * barStep + barStep * 0.5,
                      cy: padT + plotH * (1 - pt.accuracy / 100),
                    }))
                    .filter((item) => item.pt.reviews > 0);
                  if (activePts.length < 2) return null;
                  const pathD = activePts
                    .map((item, i) => `${i === 0 ? 'M' : 'L'} ${item.cx.toFixed(1)} ${item.cy.toFixed(1)}`)
                    .join(' ');
                  return (
                    <g>
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#34D399"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {activePts.map((item) => (
                        <circle
                          key={item.pt.dateKey}
                          cx={item.cx}
                          cy={item.cy}
                          r={3}
                          fill="#07090E"
                          stroke="#34D399"
                          strokeWidth={1.8}
                        >
                          <title>
                            {tr(
                              `${item.pt.label}: ${item.pt.accuracy}% de acerto`,
                              `${item.pt.label}: ${item.pt.accuracy}% accuracy`
                            )}
                          </title>
                        </circle>
                      ))}
                    </g>
                  );
                })()}
              </svg>
            </div>
          </div>
        </section>

        {/* Listas acionáveis de lacunas e destaques */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {[
            {
              title: tr('✖ Tópicos críticos', '✖ Critical topics'),
              empty: tr('Nenhum tópico crítico no momento.', 'No critical topics right now.'),
              items: criticalNodes,
              accent: 'text-rose-400',
            },
            {
              title: tr('▲ Conhecimentos instáveis', '▲ Unstable knowledge'),
              empty: tr('Nenhum tópico instável no momento.', 'No unstable topics right now.'),
              items: unstableNodes,
              accent: 'text-amber-300',
            },
            {
              title: tr('● Conhecimentos dominados', '● Mastered knowledge'),
              empty: tr(
                'Continue revisando para consolidar tópicos.',
                'Keep reviewing to consolidate topics.'
              ),
              items: masteredNodes,
              accent: 'text-emerald-400',
            },
          ].map((col) => (
            <div key={col.title} className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className={`text-sm font-semibold ${col.accent}`}>{col.title}</h2>
                <span className="font-mono text-xs text-[#64748B] tabular-nums">{col.items.length}</span>
              </div>

              {col.items.length === 0 ? (
                <p className="text-xs text-[#64748B]">{col.empty}</p>
              ) : (
                <ul className="divide-y divide-[var(--nexus-border)]">
                  {col.items.map((node) => {
                    const m = masteries[node.id];
                    const g = galaxies.find((gal) => gal.id === node.galaxyId);
                    return (
                      <li key={node.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#E6EDF7]">{node.name}</div>
                          <div className="text-xs text-[#64748B] tabular-nums">
                            {g?.name} · {m?.score ?? 0}%
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onLocateNode(node.id)}
                            aria-label={tr(
                              `Localizar ${node.name} no universo`,
                              `Locate ${node.name} in universe`
                            )}
                            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
                          >
                            <Compass className="h-3.5 w-3.5" />
                          </button>
                          {(m?.questionCount ?? 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => onStartReviewNode(node.id)}
                              aria-label={tr(`Revisar ${node.name}`, `Review ${node.name}`)}
                              className="rounded-md p-1.5 text-sky-300 hover:bg-[var(--nexus-elevated)]"
                            >
                              <Play className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </section>

        {/* Sincronização na nuvem (Google Drive) */}
        {googleDrive && <GoogleDriveSyncCard {...googleDrive} />}

        {/* Pasta sincronizada entre computadores (Syncthing / Dropbox / OneDrive / Google Drive) */}
        <section className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <FolderSync className="mt-0.5 h-5 w-5 shrink-0 text-[var(--nexus-accent)]" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#E6EDF7]">
                  {tr(
                    'Sincronização por pasta (Syncthing, Dropbox, OneDrive ou Google Drive)',
                    'Folder sync (Syncthing, Dropbox, OneDrive, or Google Drive)'
                  )}
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {tr(
                    'Aponte para uma pasta sincronizada em cada computador. O NEXUS salva e carrega automaticamente o arquivo nexus-sync.json com seus astros, perguntas, revisões e anexos.',
                    'Point each computer to the same synced folder. NEXUS automatically saves and loads nexus-sync.json with your nodes, questions, reviews, and attachments.'
                  )}
                </p>

                {desktopInfo ? (
                  syncStatus?.config.folderPath ? (
                    <div className="mt-2.5 space-y-1.5">
                      <p className="break-all font-mono text-[11px] text-[#7DD3FC]">
                        {syncStatus.config.folderPath}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-[#CBD5E1] tabular-nums">
                        <span>
                          {syncStatus.file.exists
                            ? `${formatBytes(syncStatus.file.sizeBytes)} · nexus-sync.json`
                            : tr('Aguardando primeiro envio', 'Waiting for first upload')}
                        </span>
                        {syncStatus.config.lastSyncedAt && (
                          <>
                            <span className="text-[#475569]">·</span>
                            <span>
                              {tr('Última sincronização:', 'Last sync:')}{' '}
                              {new Date(syncStatus.config.lastSyncedAt).toLocaleString(
                                isEn ? 'en-US' : 'pt-BR',
                                { dateStyle: 'short', timeStyle: 'short' }
                              )}
                            </span>
                          </>
                        )}
                        {syncStatus.config.lastSyncedDevice && (
                          <>
                            <span className="text-[#475569]">·</span>
                            <span>{syncStatus.config.lastSyncedDevice}</span>
                          </>
                        )}
                      </div>
                      <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-[#CBD5E1]">
                        <input
                          type="checkbox"
                          checked={syncStatus.config.autoSync}
                          onChange={(e) => onToggleAutoSync?.(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-[var(--nexus-border-strong)] accent-[var(--nexus-accent)]"
                        />
                        {tr(
                          'Sincronizar automaticamente ao abrir, editar e voltar para o app',
                          'Auto-sync on open, edit, and window focus'
                        )}
                      </label>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[#64748B]">
                      {tr(
                        'Recomendado para Windows + Linux: Syncthing (gratuito, privado e sem limite de tamanho para PDFs). Nenhuma pasta selecionada ainda.',
                        'Recommended for Windows + Linux: Syncthing (free, private, with no file size limits for PDFs). No folder selected yet.'
                      )}
                    </p>
                  )
                ) : (
                  <p className="mt-2 text-xs text-[#64748B]">
                    {tr(
                      'A sincronização automática por pasta está disponível no aplicativo desktop (.exe e .AppImage). No navegador, use os botões Salvar no computador e Importar acima.',
                      'Automatic folder sync is available in the desktop app (.exe and .AppImage). In the browser, use Save to computer and Import above.'
                    )}
                  </p>
                )}
              </div>
            </div>

            {desktopInfo && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={onChooseSyncFolder}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)] disabled:opacity-50"
                >
                  <FolderSync className="h-3.5 w-3.5" aria-hidden="true" />
                  {syncStatus?.config.folderPath
                    ? tr('Trocar pasta', 'Change folder')
                    : tr('Escolher pasta', 'Choose folder')}
                </button>

                {syncStatus?.config.folderPath && (
                  <>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={onSyncNow}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 text-sky-400 ${syncBusy ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      {tr('Sincronizar agora', 'Sync now')}
                    </button>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={onPushSync}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] disabled:opacity-50"
                      title={tr('Sobrescrever o arquivo da pasta com os dados deste computador', 'Overwrite the folder file with data from this computer')}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      {tr('Enviar', 'Push')}
                    </button>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={onPullSync}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] disabled:opacity-50"
                      title={tr('Carregar os dados do arquivo da pasta para este computador', 'Load data from the folder file onto this computer')}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {tr('Baixar', 'Pull')}
                    </button>
                    <button
                      type="button"
                      onClick={onRevealSyncFolder}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
                      aria-label={tr('Abrir pasta sincronizada', 'Open synced folder')}
                      title={tr('Abrir pasta sincronizada', 'Open synced folder')}
                    >
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={onClearSyncFolder}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#94A3B8] hover:text-rose-300 disabled:opacity-50"
                      aria-label={tr('Desconectar pasta sincronizada', 'Disconnect synced folder')}
                      title={tr('Desconectar pasta sincronizada', 'Disconnect synced folder')}
                    >
                      <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Armazenamento local IndexedDB */}
        <section className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <HardDrive className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-[#E6EDF7]">
                  {desktopInfo
                    ? tr('Banco local no aplicativo desktop', 'Local database in desktop app')
                    : tr('Banco local no computador (IndexedDB)', 'Local database on computer (IndexedDB)')}
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {tr(
                    'Gravação incremental indexada — apenas o registro alterado é salvo, permitindo milhares de perguntas e anexos grandes sem o limite de 5 MB.',
                    'Indexed incremental writes — only changed records are saved, allowing thousands of questions and large attachments beyond the 5 MB limit.'
                  )}
                </p>
                {desktopInfo?.dataPath && (
                  <p className="mt-1.5 break-all font-mono text-[11px] text-[#7DD3FC]">
                    {tr('Pasta local:', 'Local folder:')} {desktopInfo.dataPath}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#CBD5E1] tabular-nums">
                  <span>{formatBytes(storageHealth?.usageBytes)} {tr('usados', 'used')}</span>
                  <span className="text-[#475569]">·</span>
                  <span>
                    {storageHealth?.quotaBytes
                      ? `${formatBytes(storageHealth.quotaBytes)} ${tr('disponíveis', 'available')}`
                      : tr('Cota dinâmica do disco', 'Dynamic disk quota')}
                  </span>
                  <span className="text-[#475569]">·</span>
                  <span>
                    {galaxies.length}{' '}
                    {isEn
                      ? galaxies.length === 1
                        ? 'galaxy'
                        : 'galaxies'
                      : galaxies.length === 1
                        ? 'galáxia'
                        : 'galáxias'}
                  </span>
                  <span className="text-[#475569]">·</span>
                  <span>{nodes.length} {tr('tópicos', 'topics')}</span>
                  <span className="text-[#475569]">·</span>
                  <span>{questionCount} {tr('perguntas', 'questions')}</span>
                  <span className="text-[#475569]">·</span>
                  <span>{reviewHistory.length} {tr('revisões', 'reviews')}</span>
                  {attachmentCount > 0 && (
                    <>
                      <span className="text-[#475569]">·</span>
                      <span>
                        {attachmentCount}{' '}
                        {isEn
                          ? attachmentCount === 1
                            ? 'attachment'
                            : 'attachments'
                          : attachmentCount === 1
                            ? 'anexo'
                            : 'anexos'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {desktopInfo && onRevealDataFolder && (
                <button
                  type="button"
                  onClick={onRevealDataFolder}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  {tr('Abrir pasta de dados', 'Open data folder')}
                </button>
              )}
              {storageHealth?.isPersisted ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {tr('Armazenamento protegido', 'Storage protected')}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onRequestPersist}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#E6EDF7] hover:bg-[var(--nexus-elevated)]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  {tr('Proteger contra limpeza', 'Protect from clearing')}
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
