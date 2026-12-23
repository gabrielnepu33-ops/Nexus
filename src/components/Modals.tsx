import { useState } from 'react';
import { X } from 'lucide-react';
import type { Galaxy, KnowledgeNode, NodeType } from '../types/nexus';

const GALAXY_COLORS = [
  { label: 'Azul Celeste', value: '#38BDF8' },
  { label: 'Esmeralda', value: '#34D399' },
  { label: 'Violeta', value: '#A78BFA' },
  { label: 'Âmbar', value: '#F59E0B' },
  { label: 'Coral', value: '#FB7185' },
  { label: 'Turquesa', value: '#2DD4BF' },
];

interface CreateGalaxyModalProps {
  onClose: () => void;
  onCreate: (input: { name: string; description: string; color: string }) => void;
}

export function CreateGalaxyModal({ onClose, onCreate }: CreateGalaxyModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(GALAXY_COLORS[0].value);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome da galáxia.');
      return;
    }
    onCreate({ name: trimmed, description: description.trim(), color });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-galaxy-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-galaxy-title" className="text-lg font-semibold text-[#E6EDF7]">
            Nova galáxia
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="galaxy-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Nome da área
            </label>
            <input
              id="galaxy-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex: Física, Economia, Música..."
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
            {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
          </div>

          <div>
            <label htmlFor="galaxy-desc" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Descrição
            </label>
            <textarea
              id="galaxy-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Quais temas pertencem a esta galáxia?"
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[#CBD5E1]">Cor da região</span>
            <div className="flex flex-wrap gap-2">
              {GALAXY_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  aria-label={c.label}
                  aria-pressed={color === c.value}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                    color === c.value
                      ? 'border-sky-400 bg-[var(--nexus-elevated)] text-[#E6EDF7]'
                      : 'border-[var(--nexus-border)] bg-[var(--nexus-bg)] text-[#94A3B8] hover:text-[#E6EDF7]'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.value }} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--nexus-border-strong)] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
            >
              Criar galáxia
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateNodeModalProps {
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  defaultGalaxyId?: string | null;
  defaultParentId?: string | null;
  defaultPosition?: { x: number; y: number } | null;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    description: string;
    galaxyId: string;
    parentId: string | null;
    nodeType: NodeType;
    category: string;
    tags: string[];
    positionX?: number;
    positionY?: number;
  }) => void;
}

export function CreateNodeModal({
  galaxies,
  nodes,
  defaultGalaxyId,
  defaultParentId,
  defaultPosition,
  onClose,
  onCreate,
}: CreateNodeModalProps) {
  const initialGalaxy = defaultGalaxyId || galaxies[0]?.id || '';
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [galaxyId, setGalaxyId] = useState(initialGalaxy);
  const [parentId, setParentId] = useState<string>(defaultParentId || '');
  const [nodeType, setNodeType] = useState<NodeType>(defaultParentId ? 'moon' : 'planet');
  const [category, setCategory] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [error, setError] = useState('');

  const availableParents = nodes.filter((n) => n.galaxyId === galaxyId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome do conhecimento.');
      return;
    }
    if (!galaxyId) {
      setError('Selecione uma galáxia.');
      return;
    }
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    onCreate({
      name: trimmed,
      description: description.trim(),
      galaxyId,
      parentId: parentId || null,
      nodeType,
      category: category.trim() || galaxies.find((g) => g.id === galaxyId)?.name || 'Geral',
      tags,
      positionX: defaultPosition?.x,
      positionY: defaultPosition?.y,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-node-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--nexus-border)] bg-[var(--nexus-panel)] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-node-title" className="text-lg font-semibold text-[#E6EDF7]">
            Novo conhecimento
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[var(--nexus-elevated)] hover:text-[#E6EDF7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="node-name" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Nome do tópico
            </label>
            <input
              id="node-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex: Termodinâmica, Redes CNN, Mitose..."
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
            {error && <p className="mt-1.5 text-xs text-rose-400">{error}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="node-galaxy" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Galáxia
              </label>
              <select
                id="node-galaxy"
                value={galaxyId}
                onChange={(e) => {
                  setGalaxyId(e.target.value);
                  setParentId('');
                }}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                {galaxies.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="node-type" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Nível espacial
              </label>
              <select
                id="node-type"
                value={nodeType}
                onChange={(e) => setNodeType(e.target.value as NodeType)}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                <option value="system">Sistema solar (assunto central)</option>
                <option value="planet">Planeta (tópico específico)</option>
                <option value="moon">Lua (subtópico ou conceito)</option>
                <option value="star">Estrela (conceito transversal)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="node-parent" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Dentro de (opcional)
              </label>
              <select
                id="node-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7]"
              >
                <option value="">Nenhum (raiz da galáxia)</option>
                {availableParents.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="node-category" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                Categoria
              </label>
              <input
                id="node-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex: Deep Learning"
                className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="node-desc" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Descrição breve
            </label>
            <textarea
              id="node-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo do conceito principal..."
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div>
            <label htmlFor="node-tags" className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              Tags (separadas por vírgula)
            </label>
            <input
              id="node-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Ex: matemática, prova, base"
              className="w-full rounded-lg border border-[var(--nexus-border-strong)] bg-[var(--nexus-bg)] px-3 py-2 text-sm text-[#E6EDF7] placeholder:text-[#64748B]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--nexus-border-strong)] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[var(--nexus-elevated)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-[var(--nexus-accent-ink)] hover:bg-sky-300"
            >
              Criar círculo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
