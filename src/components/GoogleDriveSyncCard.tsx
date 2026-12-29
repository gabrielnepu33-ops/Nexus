import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Clock,
  Download,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { GoogleDriveUser } from '../engine/googleAuth';
import {
  clampDriveIntervalMinutes,
  DRIVE_FOLDER_NAME,
  DRIVE_INTERVAL_PRESETS,
  DRIVE_SYNC_FILE_NAME,
  type DriveFileMetadata,
  type DriveSyncMode,
  type DriveSyncPreferences,
} from '../engine/googleDriveSync';
import { formatBytes } from '../engine/dbUtils';
import { useI18n } from '../i18n';

export interface GoogleDriveSyncProps {
  user: GoogleDriveUser | null;
  hasToken: boolean;
  needsReauth: boolean;
  prefs: DriveSyncPreferences;
  remoteMeta: DriveFileMetadata | null;
  busy: boolean;
  busyLabel?: string | null;
  error: string | null;
  nextSyncAt: number | null;
  hasLocalDirtyChanges: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshMeta: () => void;
  onSyncNow: () => void;
  onPush: () => void;
  onPull: () => void;
  onDeleteBackup: () => void;
  onUpdatePrefs: (patch: Partial<Pick<DriveSyncPreferences, 'mode' | 'intervalMinutes'>>) => void;
  onClearError: () => void;
}

type ConfirmAction = 'overwrite_remote' | 'replace_local' | 'delete_remote' | null;

function GoogleLogoSvg() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function formatPresetLabel(minutes: number, isEn: boolean): string {
  if (minutes >= 60 && minutes % 60 === 0) {
    const h = minutes / 60;
    return isEn ? `${h}h` : `${h} h`;
  }
  return `${minutes} min`;
}

export function GoogleDriveSyncCard({
  user,
  hasToken,
  needsReauth,
  prefs,
  remoteMeta,
  busy,
  busyLabel,
  error,
  nextSyncAt,
  hasLocalDirtyChanges,
  onSignIn,
  onSignOut,
  onRefreshMeta,
  onSyncNow,
  onPush,
  onPull,
  onDeleteBackup,
  onUpdatePrefs,
  onClearError,
}: GoogleDriveSyncProps) {
  const { isEn, tr } = useI18n();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [customMinutes, setCustomMinutes] = useState<string>(String(prefs.intervalMinutes));
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setCustomMinutes(String(prefs.intervalMinutes));
  }, [prefs.intervalMinutes]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!confirmAction) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmAction(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmAction]);

  const applyCustomInterval = () => {
    const clamped = clampDriveIntervalMinutes(customMinutes);
    setCustomMinutes(String(clamped));
    if (clamped !== prefs.intervalMinutes) {
      onUpdatePrefs({ intervalMinutes: clamped });
    }
  };

  const handlePushClick = () => {
    if (remoteMeta) {
      setConfirmAction('overwrite_remote');
    } else {
      onPush();
    }
  };

  const handleConfirm = () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'overwrite_remote') onPush();
    else if (action === 'replace_local') onPull();
    else if (action === 'delete_remote') onDeleteBackup();
  };

  const formatTimestamp = (iso: string | null) => {
    if (!iso) return '—';
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return '—';
    return new Date(ms).toLocaleString(isEn ? 'en-US' : 'pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  };

  const isConnected = Boolean(user && hasToken && !needsReauth);

  const modes: Array<{ id: DriveSyncMode; label: string; desc: string }> = [
    {
      id: 'manual',
      label: tr('Manual', 'Manual'),
      desc: tr('Sincronize apenas quando clicar.', 'Sync only when you click.'),
    },
    {
      id: 'interval',
      label: tr('Por tempo', 'Scheduled'),
      desc: tr('Envia e verifica no intervalo escolhido.', 'Uploads and checks on your chosen interval.'),
    },
    {
      id: 'on_edit',
      label: tr('Ao editar', 'On edit'),
      desc: tr('Sincroniza 15s após qualquer alteração.', 'Syncs 15s after any change.'),
    },
  ];

  const confirmCopy: Record<
    Exclude<ConfirmAction, null>,
    { title: string; body: string; confirmLabel: string; danger?: boolean }
  > = {
    overwrite_remote: {
      title: tr('Sobrescrever backup no Google Drive?', 'Overwrite Google Drive backup?'),
      body: tr(
        `O arquivo ${DRIVE_SYNC_FILE_NAME} existente na pasta "${DRIVE_FOLDER_NAME}" será substituído pelos dados e visual atuais deste dispositivo (incluindo PDFs, imagens, perguntas e posição dos astros).`,
        `The existing ${DRIVE_SYNC_FILE_NAME} file in "${DRIVE_FOLDER_NAME}" will be replaced with the current data and visual settings from this device (including PDFs, images, questions, and node positions).`
      ),
      confirmLabel: tr('Sim, sobrescrever no Drive', 'Yes, overwrite on Drive'),
    },
    replace_local: {
      title: tr('Substituir dados locais pelo Google Drive?', 'Replace local data with Google Drive?'),
      body: tr(
        'Todo o universo atual neste dispositivo (astros, conexões, notas, PDFs, imagens, perguntas, histórico e aparência) será substituído pela cópia salva no Google Drive.',
        'Your entire current universe on this device (nodes, connections, notes, PDFs, images, questions, history, and appearance) will be replaced by the copy saved on Google Drive.'
      ),
      confirmLabel: tr('Sim, baixar e substituir', 'Yes, download and replace'),
      danger: true,
    },
    delete_remote: {
      title: tr('Excluir backup do Google Drive?', 'Delete backup from Google Drive?'),
      body: tr(
        `O arquivo ${DRIVE_SYNC_FILE_NAME} será removido permanentemente do seu Google Drive. Seus dados locais neste dispositivo permanecerão intactos.`,
        `The file ${DRIVE_SYNC_FILE_NAME} will be permanently deleted from your Google Drive. Your local data on this device will remain intact.`
      ),
      confirmLabel: tr('Excluir backup', 'Delete backup'),
      danger: true,
    },
  };

  return (
    <section className="rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          {isConnected ? (
            <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" aria-hidden="true" />
          ) : (
            <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-[#64748B]" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#E6EDF7]">
              {tr('Sincronização com Google Drive', 'Google Drive sync')}
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {tr(
                `Salva na pasta "${DRIVE_FOLDER_NAME}" do seu Drive: galáxias, disposição dos astros, conexões, notas, PDFs, imagens, perguntas, histórico de revisão e todo o visual (tema, cores, skins, fonte e plano de fundo).`,
                `Saves to the "${DRIVE_FOLDER_NAME}" folder in your Drive: galaxies, node positions, connections, notes, PDFs, images, questions, review history, and all visuals (theme, colors, skins, font, and background).`
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {!user ? (
            <button
              type="button"
              disabled={busy}
              onClick={onSignIn}
              className="inline-flex h-10 items-center gap-2.5 rounded-md border border-[#747775]/40 bg-white px-4 text-xs font-medium text-[#1F1F1F] shadow-sm transition hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              <GoogleLogoSvg />
              <span>{tr('Entrar com o Google', 'Sign in with Google')}</span>
            </button>
          ) : needsReauth || !hasToken ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onSignIn}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-[#747775]/40 bg-white px-3.5 text-xs font-medium text-[#1F1F1F] shadow-sm transition hover:bg-[#F8FAFC] disabled:opacity-60"
              >
                <GoogleLogoSvg />
                <span>{tr('Reconectar Google Drive', 'Reconnect Google Drive')}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 text-xs font-medium text-[#94A3B8] hover:text-[#E6EDF7] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Sair', 'Sign out')}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)] px-2.5 py-1.5">
                {user.photoURL && !avatarFailed ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    onError={() => setAvatarFailed(true)}
                    className="h-6 w-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/20 text-[11px] font-semibold text-sky-300">
                    {(user.displayName || user.email || 'G').charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 leading-tight">
                  <div className="max-w-[160px] truncate text-xs font-medium text-[#E6EDF7]">
                    {user.displayName || user.email}
                  </div>
                  {user.displayName && user.email && (
                    <div className="max-w-[160px] truncate text-[10px] text-[#64748B]">
                      {user.email}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onSignOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 text-xs font-medium text-[#94A3B8] hover:text-[#E6EDF7] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Sair', 'Sign out')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Aviso de sessão expirada (401 / reload da página) */}
      {user && (needsReauth || !hasToken) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>
              {tr(
                'Por segurança, o token de acesso do Google Drive fica apenas em memória. Clique em "Reconectar Google Drive" para continuar sincronizando.',
                'For security, the Google Drive access token is kept in memory only. Click "Reconnect Google Drive" to continue syncing.'
              )}
            </span>
          </div>
        </div>
      )}

      {/* Banner de erro com retry */}
      {error && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          <div className="flex min-w-0 items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <span className="break-words">{error}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {isConnected && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onClearError();
                  onRefreshMeta();
                }}
                className="rounded-md border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/30 disabled:opacity-50"
              >
                {tr('Tentar novamente', 'Retry')}
              </button>
            )}
            <button
              type="button"
              onClick={onClearError}
              aria-label={tr('Fechar erro', 'Dismiss error')}
              className="rounded-md p-1 text-rose-200/80 hover:text-rose-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Detalhes e controles quando conectado */}
      {isConnected && (
        <div className="mt-5 space-y-5 border-t border-[var(--nexus-border)] pt-5">
          {/* Status do arquivo no Drive */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)] px-4 py-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <span className="font-mono text-[#7DD3FC]">
                  {DRIVE_FOLDER_NAME}/{DRIVE_SYNC_FILE_NAME}
                </span>
                {remoteMeta ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatBytes(remoteMeta.sizeBytes)}
                  </span>
                ) : (
                  <span className="text-[#64748B]">
                    {tr('Nenhum backup encontrado ainda', 'No backup found yet')}
                  </span>
                )}
                {hasLocalDirtyChanges && (
                  <span className="text-amber-300">
                    {tr('· Alterações locais pendentes', '· Pending local changes')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                <span>
                  {tr('Última sincronização:', 'Last sync:')} {formatTimestamp(prefs.lastSyncedAt)}
                </span>
                {remoteMeta?.modifiedTime && (
                  <>
                    <span className="text-[#475569]">·</span>
                    <span>
                      {tr('No Drive:', 'On Drive:')}{' '}
                      {formatTimestamp(remoteMeta.updatedAtProp || remoteMeta.modifiedTime)}
                    </span>
                  </>
                )}
                {(remoteMeta?.deviceNameProp || prefs.lastSyncedDevice) && (
                  <>
                    <span className="text-[#475569]">·</span>
                    <span>{remoteMeta?.deviceNameProp || prefs.lastSyncedDevice}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onSyncNow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {busy && busyLabel ? busyLabel : tr('Sincronizar agora', 'Sync now')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handlePushClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] disabled:opacity-50"
                title={tr(
                  'Enviar todo o conhecimento e visual deste dispositivo para o Drive',
                  'Upload all knowledge and visuals from this device to Drive'
                )}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Enviar para o Drive', 'Upload to Drive')}
              </button>
              <button
                type="button"
                disabled={busy || !remoteMeta}
                onClick={() => setConfirmAction('replace_local')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)] disabled:opacity-50"
                title={tr(
                  'Baixar a cópia do Google Drive e substituir os dados locais',
                  'Download the Google Drive copy and replace local data'
                )}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Baixar do Drive', 'Download from Drive')}
              </button>
              {remoteMeta && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmAction('delete_remote')}
                  aria-label={tr('Excluir backup do Google Drive', 'Delete backup from Google Drive')}
                  title={tr('Excluir backup do Google Drive', 'Delete backup from Google Drive')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] p-2 text-[#94A3B8] hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Frequência escolhida pelo usuário */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E6EDF7]">
                <Clock className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                {tr('Frequência de sincronização automática', 'Automatic sync schedule')}
              </div>
              {prefs.mode === 'interval' && nextSyncAt && (
                <span className="font-mono text-[11px] text-[#7DD3FC] tabular-nums">
                  {tr('Próxima verificação:', 'Next check:')}{' '}
                  {new Date(nextSyncAt).toLocaleTimeString(isEn ? 'en-US' : 'pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {modes.map((m) => {
                const active = prefs.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ mode: m.id })}
                    className={`rounded-lg border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-sky-400/70 bg-sky-400/10 text-[#E6EDF7]'
                        : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:border-[var(--nexus-border-strong)] hover:text-[#CBD5E1]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{m.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#94A3B8]">{m.desc}</div>
                  </button>
                );
              })}
            </div>

            {prefs.mode === 'interval' && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--nexus-border)] bg-[var(--nexus-bg)] px-3.5 py-3">
                <span className="mr-1 text-xs text-[#94A3B8]">
                  {tr('Sincronizar a cada:', 'Sync every:')}
                </span>
                {DRIVE_INTERVAL_PRESETS.map((preset) => {
                  const selected = prefs.intervalMinutes === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onUpdatePrefs({ intervalMinutes: preset })}
                      className={`rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition ${
                        selected
                          ? 'border-sky-400 bg-sky-400/15 text-sky-200'
                          : 'border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]'
                      }`}
                    >
                      {formatPresetLabel(preset, isEn)}
                    </button>
                  );
                })}
                <div className="flex items-center gap-1.5 sm:ml-2">
                  <label htmlFor="gdrive-interval-input" className="text-xs text-[#94A3B8]">
                    {tr('Personalizado:', 'Custom:')}
                  </label>
                  <input
                    id="gdrive-interval-input"
                    type="number"
                    min={1}
                    max={1440}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    onBlur={applyCustomInterval}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        applyCustomInterval();
                        (e.currentTarget as HTMLInputElement).blur();
                      }
                    }}
                    className="w-20 rounded-md border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] px-2 py-1 font-mono text-xs text-[#E6EDF7] tabular-nums focus:border-sky-400 focus:outline-none"
                  />
                  <span className="text-xs text-[#64748B]">{tr('min', 'min')}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Aviso quando desconectado */}
      {!user && (
        <p className="mt-3 text-[11px] text-[#64748B]">
          {tr(
            'Acesso restrito apenas aos arquivos criados pelo próprio NEXUS (permissão drive.file). Seus dados continuam salvos localmente mesmo sem conectar.',
            'Access is restricted solely to files created by NEXUS itself (drive.file permission). Your data stays saved locally even without connecting.'
          )}
        </p>
      )}

      {/* Modal customizado de confirmação */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gdrive-confirm-title"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-surface)] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  confirmCopy[confirmAction].danger ? 'text-rose-400' : 'text-amber-300'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h3
                  id="gdrive-confirm-title"
                  className="text-sm font-semibold text-[#E6EDF7]"
                >
                  {confirmCopy[confirmAction].title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                  {confirmCopy[confirmAction].body}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
              >
                {tr('Cancelar', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  confirmCopy[confirmAction].danger
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : 'bg-[var(--nexus-accent)] text-[var(--nexus-accent-ink)] hover:bg-[var(--nexus-accent-hover)]'
                }`}
              >
                {confirmCopy[confirmAction].confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
