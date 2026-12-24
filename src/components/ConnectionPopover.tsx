import { useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import type { ConnectionType, KnowledgeConnection, KnowledgeNode } from '../types/nexus';

interface ConnectionPopoverProps {
  connection: KnowledgeConnection;
  sourceNode: KnowledgeNode;
  targetNode: KnowledgeNode;
  onUpdate: (connectionId: string, patch: { label?: string; connectionType?: ConnectionType }) => void;
  onDelete: (connectionId: string) => void;
  onClose: () => void;
}

const CONNECTION_TYPE_OPTIONS: Array<{ value: ConnectionType; label: string }> = [
  { value: 'related', label: 'Relacionado' },
  { value: 'prerequisite', label: 'Pré-requisito' },
  { value: 'application', label: 'Aplicação' },
  { value: 'contrast', label: 'Contraste' },
];

export function ConnectionPopover({
  connection,
  sourceNode,
  targetNode,
  onUpdate,
  onDelete,
  onClose,
}: ConnectionPopoverProps) {
  const [labelDraft, setLabelDraft] = useState(connection.label ?? '');
  const [typeDraft, setTypeDraft] = useState<ConnectionType>(connection.connectionType);

  useEffect(() => {
    setLabelDraft(connection.label ?? '');
    setTypeDraft(connection.connectionType);
  }, [connection.id, connection.label, connection.connectionType]);

  const crossGalaxy = sourceNode.galaxyId !== targetNode.galaxyId;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate(connection.id, {
      label: labelDraft.trim() || undefined,
      connectionType: typeDraft,
    });
  };

  return (
    <div
      role="dialog"
      aria-label={`Editar conexão entre ${sourceNode.name} e ${targetNode.name}`}
      className="animate-popover-in fixed top-17 left-1/2 z-30 w-[min(94vw,580px)] -translate-x-1/2 rounded-xl border border-[var(--nexus-border-strong)] bg-[var(--nexus-panel)]/96 p-3 shadow-2xl backdrop-blur-md"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <span
            aria-hidden="true"
            className={`inline-block w-5 shrink-0 ${
              crossGalaxy
                ? 'border-t-2 border-dashed border-sky-300/80'
                : 'border-t-2 border-solid border-sky-400'
            }`}
          />
          <span className="truncate font-semibold text-[#E6EDF7]">
            {sourceNode.name} ↔ {targetNode.name}
          </span>
          <span className="shrink-0 text-[10.5px] text-[#94A3B8]">
            {crossGalaxy ? 'Entre galáxias' : 'Mesma galáxia'}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar edição da linha"
          className="rounded-md p-1 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
        <input
          type="text"
          value={labelDraft}
          onChange={(e) => setLabelDraft(e.target.value)}
          placeholder="Nome da linha (opcional)..."
          aria-label="Nome da conexão"
          className="min-w-[150px] flex-1 rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2.5 py-1.5 text-xs text-[#E6EDF7] placeholder:text-[#64748B]"
        />

        <select
          aria-label="Tipo de relação da linha"
          value={typeDraft}
          onChange={(e) => setTypeDraft(e.target.value as ConnectionType)}
          className="rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-2 py-1.5 text-xs text-[#E6EDF7]"
        >
          {CONNECTION_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-lg bg-sky-400 px-2.5 py-1.5 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
        >
          <Check className="h-3.5 w-3.5" />
          Salvar
        </button>

        <button
          type="button"
          onClick={() => onDelete(connection.id)}
          aria-label="Remover linha de conexão"
          title="Remover esta linha"
          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remover
        </button>
      </form>
    </div>
  );
}
