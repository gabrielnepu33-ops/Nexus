export type NodeType =
  | 'system'
  | 'planet'
  | 'moon'
  | 'star'
  | 'white_dwarf'
  | 'neutron_star'
  | 'black_hole';

export type ConnectionType = 'related' | 'prerequisite' | 'application' | 'contrast';

export type QuestionType = 'open' | 'multiple_choice' | 'true_false' | 'fill_blank';

export type QuestionCategory = 'conceptual' | 'exercise';

/**
 * 1 = Novamente (Again), 2 = Difícil (Hard), 3 = Bom (Good), 4 = Fácil (Easy)
 */
export type ReviewRating = 1 | 2 | 3 | 4;

export type MasteryStatus = 'unstudied' | 'learning' | 'critical' | 'unstable' | 'mastered';

export type ActiveScreen = 'universe' | 'review' | 'calendar' | 'diagnostics' | 'library' | 'settings';

export type PanelTab = 'overview' | 'notes' | 'questions' | 'stats';

export interface Galaxy {
  id: string;
  name: string;
  description: string;
  color: string;
  centerX: number;
  centerY: number;
  createdAt: string;
}

export interface KnowledgeNode {
  id: string;
  galaxyId: string;
  parentId: string | null;
  name: string;
  description: string;
  nodeType: NodeType;
  skinId?: string; // Skin individual opcional; quando ausente, usa a skin global do tipo
  category: string;
  tags: string[];
  positionX: number;
  positionY: number;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeConnection {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  connectionType: ConnectionType;
  label?: string;
}

export interface NoteLink {
  id: string;
  title: string;
  url: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  kind: 'image' | 'file';
  addedAt: string;
}

export interface NoteEntry {
  id: string;
  nodeId: string;
  content: string;
  links: NoteLink[];
  attachments: NoteAttachment[];
  libraryRefs?: string[]; // IDs de arquivos da Biblioteca ou de outros astros referenciados aqui
  updatedAt: string;
}

export interface Question {
  id: string;
  nodeId: string;
  questionText: string;
  answerText: string;
  questionType: QuestionType;
  category?: QuestionCategory;
  options?: string[]; // Para múltipla escolha
  correctOptionIndex?: number; // Índice da alternativa correta
  correctBoolean?: boolean; // Para verdadeiro ou falso
  blankAnswer?: string; // Para preenchimento de lacunas
  hint?: string;
  images?: NoteAttachment[]; // Imagens anexadas à pergunta (Blobs no IndexedDB)
  difficulty: number; // 1 (fácil) a 5 (muito difícil)
  createdAt: string;
}

export interface ReviewHistoryItem {
  id: string;
  questionId: string;
  nodeId: string;
  rating: ReviewRating;
  wasCorrect: boolean;
  responseTimeMs: number;
  reviewedAt: string;
}

export interface LearningState {
  questionId: string;
  stability: number; // Em dias
  difficulty: number; // Escala FSRS [1, 10]
  dueDate: string; // ISO string
  intervalDays: number;
  repetitions: number;
  lapses: number;
  lastReviewedAt: string | null;
}

export interface NodeInfluenceItem {
  nodeId: string;
  name: string;
  nodeType: NodeType;
  score: number | null; // null quando não estudado
  weightPct: number; // 0..100 (peso na nota final deste astro)
  contribution: number; // pontos percentuais contribuídos na nota final (0..100)
  status: MasteryStatus;
  color: string;
  isSelf?: boolean; // verdadeiro para a própria nota direta do astro
  isIncluded: boolean; // false quando não estudado (peso 0%)
}

export interface NodeMastery {
  nodeId: string;
  score: number | null; // null quando não estudado
  directScore?: number | null; // Nota apenas das próprias revisões do nó
  childrenScore?: number | null; // Média dos filhos diretos avaliados na mesma galáxia
  influences?: NodeInfluenceItem[]; // Quanto a própria nota e cada filho direto influenciam este astro
  status: MasteryStatus;
  color: string;
  directReviewCount: number;
  totalReviews: number;
  accuracy: number | null; // 0..100
  confidence: number; // 0..100
  questionCount: number;
  dueCount: number;
  lastReviewedAt: string | null;
  nextDueAt: string | null;
  attentionAlert: boolean; // Verdadeiro quando algum subtópico está crítico
  criticalChildCount: number;
  updatedAt: string;
}

export interface CameraState {
  x: number; // Posição mundo no centro da tela
  y: number;
  zoom: number;
}

export interface UniverseData {
  version: number;
  galaxies: Galaxy[];
  nodes: KnowledgeNode[];
  connections: KnowledgeConnection[];
  notes: Record<string, NoteEntry>;
  questions: Question[];
  reviewHistory: ReviewHistoryItem[];
  learningStates: Record<string, LearningState>;
  libraryFiles?: NoteAttachment[]; // Arquivos avulsos ou promovidos à Biblioteca (Blobs no IndexedDB)
  camera?: CameraState;
}
