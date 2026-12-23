import { Plus } from 'lucide-react';
import type { ActiveScreen } from '../types/nexus';

interface TopBarProps {
  activeScreen: ActiveScreen;
  dueCount: number;
  onNavigate: (screen: ActiveScreen) => void;
  onCreateNode: () => void;
}

export function TopBar({ activeScreen, dueCount, onNavigate, onCreateNode }: TopBarProps) {
  const navItems: Array<{ id: ActiveScreen; label: string }> = [
    { id: 'universe', label: 'Universo' },
    { id: 'review', label: dueCount > 0 ? `Revisão (${dueCount})` : 'Revisão' },
    { id: 'diagnostics', label: 'Diagnóstico' },
  ];

  return (
    <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#1F2A3D] bg-[#07090E]/95 px-4 backdrop-blur-sm sm:gap-8 sm:px-6">
      <button
        type="button"
        onClick={() => onNavigate('universe')}
        className="whitespace-nowrap shrink-0 text-base font-bold tracking-[0.14em] text-[#E6EDF7] transition-colors hover:text-sky-300"
      >
        NEXUS
      </button>

      <nav aria-label="Navegação principal" className="flex items-center gap-4 sm:gap-7">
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
                  className="absolute right-0 -bottom-[15px] left-0 h-[2px] bg-sky-400"
                />
              )}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={onCreateNode}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-400 px-3 py-2 text-xs font-semibold text-[#06131F] whitespace-nowrap transition-colors hover:bg-sky-300 sm:px-4"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Novo conhecimento</span>
        <span className="sm:hidden">Novo</span>
      </button>
    </header>
  );
}
