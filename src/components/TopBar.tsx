import { Plus, Settings } from 'lucide-react';
import type { ActiveScreen } from '../types/nexus';
import { useI18n } from '../i18n';

interface TopBarProps {
  activeScreen: ActiveScreen;
  dueCount: number;
  onNavigate: (screen: ActiveScreen) => void;
  onCreateNode: () => void;
}

export function TopBar({ activeScreen, dueCount, onNavigate, onCreateNode }: TopBarProps) {
  const { tr } = useI18n();
  const navItems: Array<{ id: ActiveScreen; label: string }> = [
    { id: 'universe', label: tr('Universo', 'Universe') },
    {
      id: 'review',
      label:
        dueCount > 0
          ? tr(`Revisão (${dueCount})`, `Review (${dueCount})`)
          : tr('Revisão', 'Review'),
    },
    { id: 'calendar', label: tr('Calendário', 'Calendar') },
    { id: 'diagnostics', label: tr('Diagnóstico', 'Diagnostics') },
    { id: 'library', label: tr('Biblioteca', 'Library') },
  ];

  const isSettings = activeScreen === 'settings';

  return (
    <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--nexus-border)] bg-[var(--nexus-bg)]/95 px-4 backdrop-blur-sm sm:gap-8 sm:px-6">
      <button
        type="button"
        onClick={() => onNavigate('universe')}
        className="whitespace-nowrap shrink-0 text-base font-bold tracking-[0.14em] text-[#E6EDF7] transition-colors hover:text-[var(--nexus-accent-hover)]"
      >
        NEXUS
      </button>

      <nav aria-label={tr('Navegação principal', 'Main navigation')} className="flex items-center gap-4 sm:gap-7">
        {navItems.map((item) => {
          const isActive = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                isActive ? 'text-[#E6EDF7]' : 'text-[#94A3B8] hover:text-[#E6EDF7]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 -bottom-[15px] left-0 h-[2px] bg-[var(--nexus-accent)] animate-tab-in"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label={tr('Configurações', 'Settings')}
          title={tr('Configurações e aparência', 'Settings and appearance')}
          aria-current={isSettings ? 'page' : undefined}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
            isSettings
              ? 'border-[var(--nexus-accent)] bg-[var(--nexus-elevated)] text-[var(--nexus-accent)]'
              : 'border-[var(--nexus-border)] bg-[var(--nexus-panel)] text-[#94A3B8] hover:border-[var(--nexus-border-strong)] hover:text-[#E6EDF7]'
          }`}
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onCreateNode}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--nexus-accent)] px-3 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] whitespace-nowrap transition-colors hover:bg-[var(--nexus-accent-hover)] sm:px-4"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{tr('Novo conhecimento', 'New knowledge')}</span>
          <span className="sm:hidden">{tr('Novo', 'New')}</span>
        </button>
      </div>
    </header>
  );
}
