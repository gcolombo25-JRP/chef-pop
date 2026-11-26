export type GameState = 'idle' | 'playing' | 'ended';

export type ItemType = 'bomb' | 'rainbow' | 'laser';

export type IngredientKind =
  | 'chili'
  | 'tofu'
  | 'cucumber'
  | 'cabbage'
  | 'eggplant'
  | 'carrot'
  | 'shrimp'
  | 'mushroom';

export interface ColorDef {
  id: number;
  fill: string;
  glow: string;
  ingredient: IngredientKind;
  name: string;
}

export interface RecipeRequirement {
  colorId: number;
  count: number;
}

export interface RecipeDef {
  id: string;
  name: string;
  icon: string;
  tier: 1 | 2 | 3;
  bonusScore: number;
  requirements: readonly RecipeRequirement[];
}

export interface RecipeProgressItem {
  colorId: number;
  name: string;
  fill: string;
  current: number;
  required: number;
}

export interface RecipeSnapshot {
  id: string;
  name: string;
  icon: string;
  bonusScore: number;
  items: readonly RecipeProgressItem[];
  completedCount: number;
  justCompletedName: string | null;
}

export interface ItemDef {
  type: ItemType;
  icon: string;
  label: string;
}

export interface GridCell {
  color: number;
}

export type Grid = (GridCell | null)[][];

export type CellCoord = [row: number, col: number];

export interface Ball {
  color: number;
  itemType: ItemType | null;
}

export interface Point {
  x: number;
  y: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  itemType: ItemType | null;
  trail: Point[];
  hintKeys: ReadonlySet<string>;
}

export type FallingKind = 'ingredient' | 'dish';

export interface FallingBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  kind: FallingKind;
  countsForRecipe: boolean;
  rotation: number;
  vRot: number;
  elapsed: number;
  flightDuration: number;
  splashed: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

export interface SteamPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface ScorePopup {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export interface GameStats {
  popped: number;
  dropped: number;
  maxCombo: number;
  recipesCompleted: number;
}

export interface EndSummary {
  reason: string;
  finalScore: number;
  bestScore: number;
  isNewRecord: boolean;
  stats: GameStats;
}

export interface HudSnapshot {
  state: GameState;
  score: number;
  bestScore: number;
  targetScore: number;
  combo: number;
  timeLeftSec: number;
  isUrgent: boolean;
  isCritical: boolean;
  isFever: boolean;
  hintActive: boolean;
  gaugePct: number;
  items: [ItemDef | null, ItemDef | null];
  recipe: RecipeSnapshot | null;
  endSummary: EndSummary | null;
}

export interface RenderScene {
  grid: Grid;
  ceilingY: number;
  fallingBalls: readonly FallingBall[];
  particles: readonly Particle[];
  steamPuffs: readonly SteamPuff[];
  popups: readonly ScorePopup[];
  currentBall: Ball | null;
  nextBall: Ball | null;
  projectile: Projectile | null;
  aimAngle: number;
  isAiming: boolean;
  feverActive: boolean;
  shakeTime: number;
  potBounce: number;
  potCount: number;
  elapsedTime: number;
  highlightedCells: ReadonlySet<string>;
  loadPulse: number;
  hintActive: boolean;
  timeLeft: number;
  urgentPulse: number;
  isPlaying: boolean;
}
