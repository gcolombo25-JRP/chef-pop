export type GameState = 'idle' | 'playing' | 'ended';

export type ItemType = 'bomb' | 'rainbow' | 'laser';

export type ThemeId = 'banchan' | 'tanghulu' | 'cocktail';

export type DifficultyId = 'mild' | 'spicy' | 'buldak' | 'hell';

export type PlayMode = 'solo' | 'battle';

export type BattleSubMode = '1v1' | '2v2' | '3v3' | 'coop';

export type BattleMaxAttempts = 1 | 3 | 0; // 0 = 무제한

export type BattleScoringMode = 'best' | 'avg' | 'last';

export type BattleDurationMinutes = 10 | 60 | 1440 | 4320;

export type BattleTeam = 'red' | 'blue';

export type FunFeatureId =
  | 'bankShot'
  | 'lastOrder'
  | 'goldenOrder'
  | 'themeGimmick'
  | 'vipOrder'
  | 'itemFusion'
  | 'hourglass'
  | 'ghostPace';

export type FunFeatures = Record<FunFeatureId, boolean>;

export type FusionType = 'cross_beam' | 'recipe_bomb' | 'recipe_laser';

export interface ChefTitle {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  color: string;
}

export interface BattleRules {
  maxAttempts: BattleMaxAttempts;
  scoringMode: BattleScoringMode;
  durationMinutes: BattleDurationMinutes;
  stopOnTarget: boolean;
  targetScore?: number;
}

export type IngredientKind =
  // 밥반찬 (8)
  | 'chili'
  | 'tofu'
  | 'cucumber'
  | 'cabbage'
  | 'eggplant'
  | 'carrot'
  | 'shrimp'
  | 'mushroom'
  // 탕후루 (8)
  | 'strawberry'
  | 'blueberry'
  | 'shinemuscat'
  | 'tangerine'
  | 'grape'
  | 'pineapple'
  | 'cherry'
  | 'peanut'
  // 칵테일 (8)
  | 'tequila'
  | 'vodka'
  | 'gin'
  | 'whisky'
  | 'brandy'
  | 'rum'
  | 'berrysyrup'
  | 'tonic';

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

export interface ThemeDef {
  id: ThemeId;
  label: string;
  icon: string;
  subtitle: string;
  vesselLabel: string;
  vesselIcon: string;
  completeVerb: string;
  colors: readonly ColorDef[];
  recipes: readonly RecipeDef[];
}

export interface DifficultyDef {
  id: DifficultyId;
  label: string;
  icon: string;
  description: string;
  activeIngredients: number;
  shotsPerCeilingDrop: number;
  ceilingDropStep: number;
  allowHint: boolean;
  hintMissTrigger: number;
  hintDroughtSec: number;
  scoreMultiplier: number;
  aimMaxLength: number;
  aimMaxBounces: number;
  initialRows: number;
  clusterRate: number;
  gaugeMax: number;
}

export interface GameConfig {
  themeId: ThemeId;
  difficultyId: DifficultyId;
  playMode: PlayMode;
  battleSubMode: BattleSubMode;
  battleRules: BattleRules;
  team?: BattleTeam;
  roomCode?: string;
  seed?: number;
  challengeTarget?: number;
  stopOnTarget?: boolean;
  funFeatures?: FunFeatures;
  isDemo?: boolean;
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
  isVip?: boolean;
  vipTimeLeftSec?: number;
  goldenNextColorId?: number | null;
}

export interface ItemDef {
  type: ItemType;
  icon: string;
  label: string;
}

export interface GridCell {
  color: number;
  special?: 'hourglass';
}

export type Grid = (GridCell | null)[][];

export type CellCoord = [row: number, col: number];

export interface Ball {
  color: number;
  itemType: ItemType | null;
  fusionType?: FusionType | null;
  sugarCoated?: boolean;
  shakerSplash?: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export type EndReasonCode = 'time_up' | 'deadline' | 'target_reached' | 'game_over';

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  itemType: ItemType | null;
  fusionType?: FusionType | null;
  sugarCoated?: boolean;
  shakerSplash?: boolean;
  trail: Point[];
  hintKeys: ReadonlySet<string>;
  bounces: number;
  hitCount: number;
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

export interface ShockwaveRing {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface ServingTray {
  x: number;
  y: number;
  startY: number;
  name: string;
  icon: string;
  ingredientColors: readonly number[];
  rewardPoints: number;
  elapsed: number;
  duration: number;
}

export interface GameStats {
  popped: number;
  dropped: number;
  maxCombo: number;
  recipesCompleted: number;
  bankShots: number;
  feverCount: number;
  perfectOrders: number;
  oneShotDishes: number;
  vipCompleted: number;
  fusionsUsed: number;
  hourglassDrops: number;
  clutchSaves: number;
  lastOrderScore: number;
}

export interface ScoreBreakdown {
  pop: number;
  combo: number;
  drop: number;
  recipe: number;
  bonus: number;
}

export interface EndSummary {
  reason: string;
  endReasonCode: EndReasonCode;
  finalScore: number;
  bestScore: number;
  isNewRecord: boolean;
  stats: GameStats;
  scoreBreakdown: ScoreBreakdown;
  themeId: ThemeId;
  difficultyId: DifficultyId;
  playMode: PlayMode;
  battleSubMode: BattleSubMode;
  seed: number;
  playedSeconds: number;
  completedRecipeIds: readonly string[];
  scoreSplits: readonly number[];
  chefTitle: ChefTitle;
  isDemo: boolean;
  funFeatures: FunFeatures;
}

export interface HudSnapshot {
  state: GameState;
  isPaused: boolean;
  themeId: ThemeId;
  difficultyId: DifficultyId;
  playMode: PlayMode;
  battleSubMode: BattleSubMode;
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
  isDemo: boolean;
  demoSpeed: 1 | 2;
  isLastOrder: boolean;
  canFuseItems: boolean;
  activeGimmickBadge: string | null;
  funFeatures: FunFeatures;
}

export interface RenderScene {
  themeId: ThemeId;
  canvasHeight: number;
  grid: Grid;
  ceilingY: number;
  fallingBalls: readonly FallingBall[];
  particles: readonly Particle[];
  shockwaves: readonly ShockwaveRing[];
  steamPuffs: readonly SteamPuff[];
  popups: readonly ScorePopup[];
  servingTrays: readonly ServingTray[];
  currentBall: Ball | null;
  nextBall: Ball | null;
  items: readonly [ItemDef | null, ItemDef | null];
  projectile: Projectile | null;
  aimAngle: number;
  aimMaxLength: number;
  aimMaxBounces: number;
  isAiming: boolean;
  feverActive: boolean;
  shakeTime: number;
  potBounce: number;
  potCount: number;
  elapsedTime: number;
  highlightedCells: ReadonlySet<string>;
  recipeNeededColors: ReadonlySet<number>;
  loadPulse: number;
  hintActive: boolean;
  timeLeft: number;
  urgentPulse: number;
  isPlaying: boolean;
  isLastOrder: boolean;
  canFuseItems: boolean;
  isDemo: boolean;
  sugarCoatedActive: boolean;
  shakerSplashActive: boolean;
}
