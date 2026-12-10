import { SoundManager, type AudioPrefs } from './audio';
import type { BgmMode } from './bgm';
import {
  ALL_CLEAR_RESPAWN_ROWS,
  BEST_SCORE_STORAGE_KEY,
  BUBBLE_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CRITICAL_TIME_SEC,
  FEVER_COMBO_TRIGGER,
  FEVER_DURATION_SEC,
  GAME_DURATION_SEC,
  HINT_SCORE_MULTIPLIER,
  ITEM_TYPES,
  LAUNCHER_X,
  MASS_DROP_BONUS_THRESHOLD,
  MASS_DROP_TIME_BONUS_SEC,
  POT_GRAVITY,
  POT_WIDTH,
  POT_X,
  PROJECTILE_SPEED,
  PROJECTILE_SUBSTEPS,
  RECIPE_COMPLETE_BONUS_RATE,
  SWAP_PREVIEW_X,
  TARGET_MOCK_SCORE,
  URGENT_TIME_SEC,
} from './constants';
import { chooseDemoAction } from './demoBot';
import {
  DEFAULT_FUN_FEATURES,
  evaluateChefTitle,
} from './funFeatures';
import {
  colsInRow,
  ensureRow,
  findBestSnapCell,
  findConnectedToCeiling,
  findMatchingClustersOfAtLeast,
  getNeighbors,
  getSameColorCluster,
  gridToPixel,
  pickActiveColor,
} from './grid';
import { clampViewportHeight, computeBoardLayout, type BoardLayout } from './layout';
import { drawGame } from './renderer';
import { createSeededStreams, type SeededStreams } from './rng';
import { DIFFICULTIES, THEMES, pickNextRecipeForTheme } from './themes';
import type {
  Ball,
  BattleSubMode,
  CellCoord,
  ColorDef,
  DifficultyDef,
  DifficultyId,
  EndReasonCode,
  EndSummary,
  FallingBall,
  FallingKind,
  FunFeatures,
  FusionType,
  GameConfig,
  GameState,
  GameStats,
  Grid,
  HudSnapshot,
  ItemDef,
  ItemType,
  Particle,
  PlayMode,
  Point,
  Projectile,
  RecipeDef,
  RecipeSnapshot,
  RenderScene,
  ScoreBreakdown,
  ScorePopup,
  ServingTray,
  ShockwaveRing,
  SteamPuff,
  ThemeDef,
  ThemeId,
} from './types';

export interface EngineCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onToast: (message: string) => void;
}

const SINK_DURATION_SEC = 0.14;

function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(value: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(value));
  } catch {
    // ignore storage errors
  }
}

export class ChefPopEngine {
  private readonly sfx = new SoundManager();
  private callbacks: EngineCallbacks;

  private themeId: ThemeId = 'banchan';
  private difficultyId: DifficultyId = 'spicy';
  private playMode: PlayMode = 'solo';
  private battleSubMode: BattleSubMode = '1v1';
  private currentSeed = Date.now();
  private targetScore = TARGET_MOCK_SCORE;
  private stopOnTarget = false;
  private canvasHeight = CANVAS_HEIGHT;
  private layout: BoardLayout = computeBoardLayout(CANVAS_HEIGHT);

  private streams: SeededStreams = createSeededStreams(Date.now());
  private state: GameState = 'idle';
  private paused = false;
  private grid: Grid = [];
  private ceilingY = 0;
  private shotCount = 0;
  private score = 0;
  private bestScore = loadBestScore();
  private passedTarget = false;

  private timeLeft = GAME_DURATION_SEC;
  private combo = 0;
  private feverTimer = 0;
  private gauge = 0;
  private items: [ItemDef | null, ItemDef | null] = [null, null];

  private currentBall: Ball | null = null;
  private nextBall: Ball | null = null;
  private projectile: Projectile | null = null;

  private aimAngle = -Math.PI / 2;
  private isAiming = false;
  private shakeTime = 0;

  private fallingBalls: FallingBall[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private steamPuffs: SteamPuff[] = [];
  private popups: ScorePopup[] = [];
  private servingTrays: ServingTray[] = [];
  private stats: GameStats = {
    popped: 0,
    dropped: 0,
    maxCombo: 0,
    recipesCompleted: 0,
    bankShots: 0,
    feverCount: 0,
    perfectOrders: 0,
    oneShotDishes: 0,
    vipCompleted: 0,
    fusionsUsed: 0,
    hourglassDrops: 0,
    clutchSaves: 0,
    lastOrderScore: 0,
  };
  private scoreBreakdown: ScoreBreakdown = { pop: 0, combo: 0, drop: 0, recipe: 0, bonus: 0 };
  private completedRecipeIds: string[] = [];
  private playedElapsedSec = 0;
  private scoreSplits: number[] = [];
  private nextSplitSec = 15;
  private endSummary: EndSummary | null = null;

  private funFeatures: FunFeatures = { ...DEFAULT_FUN_FEATURES };
  private isDemo = false;
  private demoSpeed: 1 | 2 = 1;
  private demoTimer = 0;
  private demoPendingAngle: number | null = null;
  private hitStopTimer = 0;
  private warnedLastOrder = false;
  private recipeOrderIndex = 0;
  private recipeOrderBroken = false;
  private shotRecipeCredits = 0;
  private vipActive = false;
  private vipTimeLeft = 0;
  private vipBonusTimeGranted = 0;
  private hourglassBonusTimeGranted = 0;
  private lastSwapAt = -10;
  private rapidSwapCount = 0;
  private shakerCooldown = false;
  private crossBeamBombed = false;
  private shotDroppedCount = 0;

  private currentRecipe: RecipeDef | null = null;
  private recipeProgress: Map<number, number> = new Map();
  private recipeNeededColors: Set<number> = new Set();
  private justCompletedName: string | null = null;
  private recipeFlashTimer = 0;

  private potBounce = 0;
  private potCount = 0;
  private steamCooldown = 0;
  private elapsedTime = 0;
  private lastUrgentTickSec = URGENT_TIME_SEC + 1;
  private warned20s = false;
  private warned10s = false;
  private urgentPulse = 0;
  private lastBgmMode: BgmMode = 'normal';

  private hintActive = false;
  private missStreak = 0;
  private noScoreTimer = 0;
  private highlightedCells: Set<string> = new Set();
  private loadPulse = 0;

  private lastHudKey = '';
  private lastItemsKey = '';
  private cachedItemsTuple: [ItemDef | null, ItemDef | null] = [null, null];
  private lastRecipeSnapKey = '';
  private cachedRecipeSnapshot: RecipeSnapshot | null = null;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
  }

  private getTheme(): ThemeDef {
    return THEMES[this.themeId];
  }

  private getDifficulty(): DifficultyDef {
    return DIFFICULTIES[this.difficultyId];
  }

  private getColorDef(colorId: number): ColorDef {
    const colors = this.getTheme().colors;
    return colors[colorId] ?? colors[0];
  }

  private get launcherY(): number {
    return this.layout.launcherY;
  }

  private get deadlineY(): number {
    return this.layout.deadlineY;
  }

  private get swapPreviewY(): number {
    return this.layout.swapPreviewY;
  }

  private get potRimY(): number {
    return this.layout.potRimY;
  }

  private isPlaying(): boolean {
    return this.state === 'playing';
  }

  private isLastOrderActive(): boolean {
    return this.funFeatures.lastOrder && this.timeLeft <= 15 && this.state === 'playing';
  }

  private canFuseItems(): boolean {
    return (
      this.funFeatures.itemFusion &&
      this.state === 'playing' &&
      !this.paused &&
      !this.projectile &&
      Boolean(
        this.items[0] &&
          this.items[1] &&
          this.currentBall &&
          !this.currentBall.itemType &&
          !this.currentBall.fusionType,
      )
    );
  }

  private getActiveGimmickBadge(): string | null {
    if (!this.funFeatures.themeGimmick || this.state !== 'playing') return null;
    if (this.themeId === 'banchan') return '🍲 강불: 요리완성 시 천장↑';
    if (this.themeId === 'tanghulu') {
      return this.currentBall?.sugarCoated ? '🍡 설탕코팅 ON (2개 팝!)' : `🍡 3콤보 시 2매치 (${Math.min(3, this.combo)}/3)`;
    }
    return this.currentBall?.shakerSplash ? '🍸 스플래시 장전!' : '🍸 연속교체×2 스플래시';
  }

  public getState(): GameState {
    return this.state;
  }

  public getEndSummary(): EndSummary | null {
    return this.endSummary;
  }

  public setDemoSpeed(speed: 1 | 2): void {
    this.demoSpeed = speed;
    this.emitHudIfChanged(true);
  }

  public setViewportHeight(height: number): void {
    const clamped = clampViewportHeight(height);
    if (clamped !== this.canvasHeight) {
      this.canvasHeight = clamped;
      this.layout = computeBoardLayout(clamped);
    }
  }

  public getViewportHeight(): number {
    return this.canvasHeight;
  }

  public setCallbacks(callbacks: EngineCallbacks): void {
    this.callbacks = callbacks;
  }

  public getAudioPrefs(): AudioPrefs {
    return this.sfx.getPrefs();
  }

  public setBgmMuted(muted: boolean): void {
    this.sfx.init();
    this.sfx.setBgmMuted(muted);
  }

  public setSfxMuted(muted: boolean): void {
    this.sfx.init();
    this.sfx.setSfxMuted(muted);
  }

  public dispose(): void {
    this.sfx.dispose();
  }

  public returnToLobby(): void {
    this.state = 'idle';
    this.paused = false;
    this.feverTimer = 0;
    this.isAiming = false;
    this.projectile = null;
    this.hintActive = false;
    this.highlightedCells = new Set();
    this.urgentPulse = 0;
    this.sfx.stopBgm();
    this.sfx.cancelSpeech();
    this.emitHudIfChanged(true);
  }

  public pauseGame(): void {
    if (this.state !== 'playing' || this.paused) return;
    this.paused = true;
    this.isAiming = false;
    this.sfx.stopBgm();
    this.sfx.cancelSpeech();
    this.emitHudIfChanged(true);
  }

  public resumeGame(): void {
    if (this.state !== 'playing' || !this.paused) return;
    this.paused = false;
    this.lastBgmMode = 'normal';
    this.sfx.init();
    this.sfx.startBgm();
    const urgency =
      this.timeLeft <= URGENT_TIME_SEC
        ? Math.min(1, (URGENT_TIME_SEC - this.timeLeft) / URGENT_TIME_SEC)
        : 0;
    const mode: BgmMode =
      this.feverTimer > 0
        ? 'fever'
        : this.timeLeft <= CRITICAL_TIME_SEC
          ? 'critical'
          : this.timeLeft <= URGENT_TIME_SEC
            ? 'urgent'
            : 'normal';
    if (mode !== 'normal' || urgency > 0) {
      this.lastBgmMode = mode;
      this.sfx.setBgmMode(mode, urgency);
    }
    this.emitHudIfChanged(true);
  }

  private refreshRecipeNeededColors(): void {
    const next = new Set<number>();
    if (this.currentRecipe) {
      for (const req of this.currentRecipe.requirements) {
        if ((this.recipeProgress.get(req.colorId) ?? 0) < req.count) {
          next.add(req.colorId);
        }
      }
    }
    this.recipeNeededColors = next;
  }

  private getStableItemsTuple(): [ItemDef | null, ItemDef | null] {
    const itemsKey = `${this.items[0]?.type ?? '-'}|${this.items[1]?.type ?? '-'}`;
    if (itemsKey !== this.lastItemsKey) {
      this.lastItemsKey = itemsKey;
      this.cachedItemsTuple = [this.items[0], this.items[1]];
    }
    return this.cachedItemsTuple;
  }

  private getStableRecipeSnapshot(): RecipeSnapshot | null {
    if (!this.currentRecipe) {
      this.lastRecipeSnapKey = '-';
      this.cachedRecipeSnapshot = null;
      return null;
    }
    const progressPart = this.currentRecipe.requirements
      .map((req) => Math.min(req.count, this.recipeProgress.get(req.colorId) ?? 0))
      .join(',');
    const flashName = this.recipeFlashTimer > 0 ? this.justCompletedName : null;
    const vipSec = this.vipActive ? Math.max(0, Math.ceil(this.vipTimeLeft)) : 0;
    const goldenNext = this.getGoldenNextColorId();
    const recipeSnapKey = `${this.themeId}:${this.currentRecipe.id}:${this.stats.recipesCompleted}:${flashName ?? ''}:${progressPart}:${this.vipActive ? 1 : 0}:${vipSec}:${goldenNext ?? '-'}`;
    if (recipeSnapKey !== this.lastRecipeSnapKey || !this.cachedRecipeSnapshot) {
      this.lastRecipeSnapKey = recipeSnapKey;
      this.cachedRecipeSnapshot = this.buildRecipeSnapshot();
    }
    return this.cachedRecipeSnapshot;
  }

  private getGoldenNextColorId(): number | null {
    if (!this.funFeatures.goldenOrder || !this.currentRecipe || this.recipeOrderBroken) {
      return null;
    }
    const reqs = this.currentRecipe.requirements;
    for (let i = this.recipeOrderIndex; i < reqs.length; i++) {
      const req = reqs[i];
      if ((this.recipeProgress.get(req.colorId) ?? 0) < req.count) {
        return req.colorId;
      }
    }
    return null;
  }

  private buildRecipeSnapshot(): RecipeSnapshot | null {
    if (!this.currentRecipe) return null;
    return {
      id: this.currentRecipe.id,
      name: this.currentRecipe.name,
      icon: this.currentRecipe.icon,
      bonusScore: this.currentRecipe.bonusScore,
      completedCount: this.stats.recipesCompleted,
      justCompletedName: this.recipeFlashTimer > 0 ? this.justCompletedName : null,
      isVip: this.vipActive,
      vipTimeLeftSec: this.vipActive ? Math.max(0, Math.ceil(this.vipTimeLeft)) : undefined,
      goldenNextColorId: this.getGoldenNextColorId(),
      items: this.currentRecipe.requirements.map((req) => {
        const col = this.getColorDef(req.colorId);
        return {
          colorId: req.colorId,
          name: col.name,
          fill: col.fill,
          current: Math.min(req.count, this.recipeProgress.get(req.colorId) ?? 0),
          required: req.count,
        };
      }),
    };
  }

  public getHudSnapshot(): HudSnapshot {
    const timeLeftSec = Math.max(0, Math.ceil(this.timeLeft));
    return {
      state: this.state,
      isPaused: this.paused,
      themeId: this.themeId,
      difficultyId: this.difficultyId,
      playMode: this.playMode,
      battleSubMode: this.battleSubMode,
      score: this.score,
      bestScore: this.bestScore,
      targetScore: this.targetScore,
      combo: this.combo,
      timeLeftSec,
      isUrgent: timeLeftSec <= URGENT_TIME_SEC && this.state === 'playing',
      isCritical: timeLeftSec <= CRITICAL_TIME_SEC && this.state === 'playing',
      isFever: this.feverTimer > 0 && this.state === 'playing',
      hintActive: this.hintActive && this.state === 'playing',
      gaugePct: Math.min(100, Math.round((this.gauge / this.getDifficulty().gaugeMax) * 100)),
      items: this.getStableItemsTuple(),
      recipe: this.getStableRecipeSnapshot(),
      endSummary: this.endSummary,
      isDemo: this.isDemo,
      demoSpeed: this.demoSpeed,
      isLastOrder: this.isLastOrderActive(),
      canFuseItems: this.canFuseItems(),
      activeGimmickBadge: this.getActiveGimmickBadge(),
      funFeatures: { ...this.funFeatures },
    };
  }

  private emitHudIfChanged(force = false): void {
    const snap = this.getHudSnapshot();
    const recipeKey = snap.recipe
      ? `${snap.recipe.id}:${snap.recipe.completedCount}:${snap.recipe.justCompletedName ?? ''}:${snap.recipe.isVip ? 1 : 0}:${snap.recipe.vipTimeLeftSec ?? 0}:${snap.recipe.goldenNextColorId ?? '-'}:${snap.recipe.items.map((it) => it.current).join(',')}`
      : '-';
    const key = [
      snap.state,
      snap.isPaused ? 1 : 0,
      snap.themeId,
      snap.difficultyId,
      snap.playMode,
      snap.battleSubMode,
      snap.score,
      snap.bestScore,
      snap.targetScore,
      snap.combo,
      snap.timeLeftSec,
      snap.isUrgent ? 1 : 0,
      snap.isCritical ? 1 : 0,
      snap.isFever ? 1 : 0,
      snap.hintActive ? 1 : 0,
      snap.gaugePct,
      snap.items[0]?.type ?? '-',
      snap.items[1]?.type ?? '-',
      recipeKey,
      snap.endSummary ? snap.endSummary.reason : '-',
      snap.isDemo ? 1 : 0,
      snap.demoSpeed,
      snap.isLastOrder ? 1 : 0,
      snap.canFuseItems ? 1 : 0,
      snap.activeGimmickBadge ?? '-',
    ].join('|');

    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.callbacks.onHudChange(snap);
    }
  }

  private activateHint(): void {
    if (!this.getDifficulty().allowHint || this.hintActive || this.state !== 'playing') return;
    this.hintActive = true;
    this.refreshHighlightedCells(true);
    this.callbacks.onToast('💡 조준 힌트 발동! 반짝이는 볼 명중 시 점수 60%');
    this.emitHudIfChanged();
  }

  private clearHintAfterScore(): void {
    this.missStreak = 0;
    this.noScoreTimer = 0;
    if (this.hintActive) {
      this.hintActive = false;
      this.highlightedCells = new Set();
    }
  }

  private refreshHighlightedCells(triggerPulse = false): void {
    if (!this.hintActive || this.state !== 'playing' || this.projectile || !this.currentBall) {
      this.highlightedCells = new Set();
      return;
    }

    const itemType = this.currentBall.itemType;
    if (itemType === 'bomb' || itemType === 'laser') {
      this.highlightedCells = new Set();
      return;
    }

    const targetColor = itemType === 'rainbow' ? null : this.currentBall.color;
    this.highlightedCells = findMatchingClustersOfAtLeast(this.grid, targetColor, 2);

    if (triggerPulse && this.highlightedCells.size > 0) {
      this.loadPulse = 1.0;
    }
  }

  private getPresentColors(): Set<number> {
    const present = new Set<number>();
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[r].length; c++) {
        const cell = this.grid[r][c];
        if (cell) present.add(cell.color);
      }
    }
    return present;
  }

  private fillRowsClustered(rowCount: number, clusterRate = 0.36): void {
    const activeCount = this.getDifficulty().activeIngredients;
    this.grid = [];
    for (let r = 0; r < rowCount; r++) {
      ensureRow(this.grid, r);
      for (let c = 0; c < colsInRow(r); c++) {
        const neighborColors: number[] = [];
        if (c > 0 && this.grid[r][c - 1]) {
          neighborColors.push(this.grid[r][c - 1]!.color);
        }
        if (r > 0) {
          for (const [nr, nc] of getNeighbors(r, c)) {
            if (nr < r && this.grid[nr]?.[nc]) {
              neighborColors.push(this.grid[nr][nc]!.color);
            }
          }
        }

        let color: number;
        if (neighborColors.length > 0 && this.streams.board() < clusterRate) {
          color = neighborColors[Math.floor(this.streams.board() * neighborColors.length)];
        } else {
          color = Math.floor(this.streams.board() * activeCount);
        }
        this.grid[r][c] = { color };
      }
    }
  }

  public startGame(config?: Partial<GameConfig>): void {
    if (config?.themeId) this.themeId = config.themeId;
    if (config?.difficultyId) this.difficultyId = config.difficultyId;
    if (config?.playMode) this.playMode = config.playMode;
    if (config?.battleSubMode) this.battleSubMode = config.battleSubMode;
    this.targetScore = config?.challengeTarget ?? TARGET_MOCK_SCORE;
    this.stopOnTarget = Boolean(config?.stopOnTarget);
    this.currentSeed = config?.seed ?? Math.floor(100000 + Math.random() * 899999);

    this.funFeatures = config?.funFeatures
      ? { ...DEFAULT_FUN_FEATURES, ...config.funFeatures }
      : { ...DEFAULT_FUN_FEATURES };
    this.isDemo = Boolean(config?.isDemo);
    this.demoSpeed = 1;
    this.demoTimer = 0.25;
    this.demoPendingAngle = null;
    this.hitStopTimer = 0;
    this.warnedLastOrder = false;
    this.recipeOrderIndex = 0;
    this.recipeOrderBroken = false;
    this.shotRecipeCredits = 0;
    this.vipActive = false;
    this.vipTimeLeft = 0;
    this.vipBonusTimeGranted = 0;
    this.hourglassBonusTimeGranted = 0;
    this.lastSwapAt = -10;
    this.rapidSwapCount = 0;
    this.shakerCooldown = false;
    this.crossBeamBombed = false;
    this.shotDroppedCount = 0;

    this.sfx.init();
    this.streams = createSeededStreams(this.currentSeed);
    const diff = this.getDifficulty();
    this.fillRowsClustered(diff.initialRows, diff.clusterRate);
    this.seedHourglassBubbles();

    this.ceilingY = 0;
    this.shotCount = 0;
    this.score = 0;
    this.passedTarget = this.score > this.targetScore;
    this.timeLeft = GAME_DURATION_SEC;
    this.combo = 0;
    this.feverTimer = 0;
    this.gauge = 0;
    this.items = [null, null];
    this.fallingBalls = [];
    this.particles = [];
    this.shockwaves = [];
    this.steamPuffs = [];
    this.popups = [];
    this.servingTrays = [];
    this.projectile = null;
    this.isAiming = false;
    this.aimAngle = -Math.PI / 2;
    this.shakeTime = 0;
    this.potBounce = 0;
    this.potCount = 0;
    this.steamCooldown = 0;
    this.lastUrgentTickSec = URGENT_TIME_SEC + 1;
    this.warned20s = false;
    this.warned10s = false;
    this.urgentPulse = 0;
    this.lastBgmMode = 'normal';
    this.hintActive = false;
    this.missStreak = 0;
    this.noScoreTimer = 0;
    this.highlightedCells = new Set();
    this.recipeNeededColors = new Set();
    this.loadPulse = 0;
    this.stats = {
      popped: 0,
      dropped: 0,
      maxCombo: 0,
      recipesCompleted: 0,
      bankShots: 0,
      feverCount: 0,
      perfectOrders: 0,
      oneShotDishes: 0,
      vipCompleted: 0,
      fusionsUsed: 0,
      hourglassDrops: 0,
      clutchSaves: 0,
      lastOrderScore: 0,
    };
    this.scoreBreakdown = { pop: 0, combo: 0, drop: 0, recipe: 0, bonus: 0 };
    this.completedRecipeIds = [];
    this.playedElapsedSec = 0;
    this.scoreSplits = [];
    this.nextSplitSec = 15;
    this.endSummary = null;

    this.currentRecipe = pickNextRecipeForTheme(
      this.themeId,
      this.difficultyId,
      0,
      null,
      this.streams.recipes,
      this.getPresentColors(),
    );
    this.recipeProgress = new Map();
    this.refreshRecipeNeededColors();
    this.justCompletedName = null;
    this.recipeFlashTimer = 0;

    const activeCount = this.getDifficulty().activeIngredients;
    this.currentBall = {
      color: pickActiveColor(this.grid, this.streams.ballQueue, activeCount),
      itemType: null,
    };
    this.nextBall = {
      color: pickActiveColor(this.grid, this.streams.ballQueue, activeCount),
      itemType: null,
    };
    this.syncBallGimmickState();
    this.paused = false;
    this.state = 'playing';

    this.sfx.startBgm();
    this.emitHudIfChanged(true);
  }

  private endGame(reason: string, code: EndReasonCode): void {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    this.paused = false;
    this.projectile = null;
    this.feverTimer = 0;
    this.isAiming = false;
    this.hintActive = false;
    this.highlightedCells = new Set();
    this.recipeNeededColors = new Set();
    this.loadPulse = 0;
    this.urgentPulse = 0;
    this.sfx.stopBgm();
    this.sfx.cancelSpeech();

    const isNewRecord = !this.isDemo && this.score > this.bestScore;
    if (isNewRecord) {
      this.bestScore = this.score;
      saveBestScore(this.bestScore);
    }

    this.sfx.gameOver(isNewRecord);

    const finalSplits = [...this.scoreSplits];
    while (finalSplits.length < 6) {
      finalSplits.push(this.score);
    }

    const chefTitle = evaluateChefTitle({
      finalScore: this.score,
      stats: this.stats,
      scoreBreakdown: this.scoreBreakdown,
      endReasonCode: code,
    });

    this.endSummary = {
      reason,
      endReasonCode: code,
      finalScore: this.score,
      bestScore: this.bestScore,
      isNewRecord,
      stats: { ...this.stats },
      scoreBreakdown: { ...this.scoreBreakdown },
      themeId: this.themeId,
      difficultyId: this.difficultyId,
      playMode: this.playMode,
      battleSubMode: this.battleSubMode,
      seed: this.currentSeed,
      playedSeconds: Math.max(1, Math.round(this.playedElapsedSec)),
      completedRecipeIds: [...this.completedRecipeIds],
      scoreSplits: finalSplits.slice(0, 6),
      chefTitle,
      isDemo: this.isDemo,
      funFeatures: { ...this.funFeatures },
    };

    this.emitHudIfChanged(true);
  }

  private seedHourglassBubbles(): void {
    if (!this.funFeatures.hourglass) return;
    let existing = 0;
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[r].length; c++) {
        if (this.grid[r][c]?.special === 'hourglass') existing++;
      }
    }
    const candidateRows = [1, 2].filter((r) => r < this.grid.length);
    for (const r of candidateRows) {
      if (existing >= 2) break;
      const cols = colsInRow(r);
      const c = Math.floor(this.streams.gimmicks() * cols);
      const cell = this.grid[r]?.[c];
      if (cell && cell.special !== 'hourglass') {
        cell.special = 'hourglass';
        existing++;
      }
    }
  }

  private syncBallGimmickState(): void {
    if (!this.currentBall || this.currentBall.itemType || this.currentBall.fusionType) return;
    if (
      this.funFeatures.themeGimmick &&
      this.themeId === 'tanghulu' &&
      this.combo > 0 &&
      this.combo % 3 === 0
    ) {
      this.currentBall.sugarCoated = true;
    }
  }

  private performSwap(): void {
    if (!this.currentBall || !this.nextBall || this.currentBall.itemType || this.currentBall.fusionType) {
      return;
    }
    const tmp = this.currentBall;
    this.currentBall = this.nextBall;
    this.nextBall = tmp;
    if (this.funFeatures.themeGimmick && this.themeId === 'cocktail') {
      if (this.elapsedTime - this.lastSwapAt <= 2.2) {
        this.rapidSwapCount++;
      } else {
        this.rapidSwapCount = 1;
      }
      this.lastSwapAt = this.elapsedTime;
      if (this.rapidSwapCount >= 2 && !this.shakerCooldown) {
        this.currentBall.shakerSplash = true;
        this.shakerCooldown = true;
        this.callbacks.onToast('🍸 셰이킹 스플래시 장전!');
      }
    }
    this.syncBallGimmickState();
    this.refreshHighlightedCells(true);
    this.sfx.swap();
    this.emitHudIfChanged(true);
  }

  public fuseItems(): void {
    if (!this.canFuseItems()) return;
    const a = this.items[0]!.type;
    const b = this.items[1]!.type;
    let fusionType: FusionType = 'cross_beam';
    let label = '⚔️ 메가 십자 빔';
    const pair = new Set([a, b]);
    if (pair.has('bomb') && pair.has('laser')) {
      fusionType = 'cross_beam';
      label = '⚔️ 십자 메가 빔';
    } else if (pair.has('rainbow') && pair.has('bomb')) {
      fusionType = 'recipe_bomb';
      label = '🌟 레시피 퓨전 폭탄';
    } else if (pair.has('rainbow') && pair.has('laser')) {
      fusionType = 'recipe_laser';
      label = '🌈⚡ 레시피 관통 빔';
    } else if (a === 'bomb') {
      fusionType = 'recipe_bomb';
      label = '💣💣 메가 폭탄';
    } else if (a === 'rainbow') {
      fusionType = 'recipe_laser';
      label = '🌈🌈 프리즘 빔';
    }

    this.sfx.init();
    this.isAiming = false;
    this.items = [null, null];
    this.currentBall!.fusionType = fusionType;
    this.currentBall!.sugarCoated = false;
    this.currentBall!.shakerSplash = false;
    this.stats.fusionsUsed++;
    // 퓨전 소비 시 게이지 25% 환급 + 퓨전 발동 보너스
    this.gauge += this.getDifficulty().gaugeMax * 0.25;
    this.addScore(500, LAUNCHER_X, this.launcherY - 40, '🧪 퓨전!', 1, 'bonus');
    if (!this.isPlaying()) return;
    this.refreshHighlightedCells(true);
    this.sfx.itemEquip('laser');
    this.sfx.speakIngredient('퓨전 합체!', true, true);
    this.callbacks.onToast(`🧪 ${label} 합체 완료!`);
    this.emitHudIfChanged(true);
  }

  public useItemSlot(idx: 0 | 1): void {
    if (this.state !== 'playing' || this.paused || this.projectile) return;
    const item = this.items[idx];
    if (!item || !this.currentBall || this.currentBall.itemType || this.currentBall.fusionType) return;
    this.sfx.init();
    this.isAiming = false;
    this.items[idx] = null;
    this.currentBall.itemType = item.type;
    this.currentBall.sugarCoated = false;
    this.currentBall.shakerSplash = false;
    this.refreshHighlightedCells(true);
    this.sfx.itemEquip(item.type);
    this.sfx.speakIngredient(item.label, true, true);
    this.popups.push({
      x: LAUNCHER_X,
      y: this.launcherY - 56,
      text: `${item.icon} ${item.label} 장착!`,
      life: 1.0,
      color: '#5cecff',
    });
    this.grantPendingItems();
    this.emitHudIfChanged(true);
  }

  public handlePointerDown(pos: Point): void {
    if (this.state !== 'playing' || this.paused || this.projectile || this.isDemo) return;
    this.sfx.init();

    if (
      this.canFuseItems() &&
      Math.hypot(pos.x - this.layout.fusionSlotX, pos.y - this.layout.fusionSlotY) <= 28
    ) {
      this.fuseItems();
      return;
    }

    // 골프공 자동 배출기(아이템 그릇) 캡슐 + 하단 라벨 전체 영역을 넉넉히 인식
    const inDispenserBox =
      pos.x >= this.layout.itemSlot0X - 28 &&
      pos.x <= this.layout.itemSlot1X + 28 &&
      pos.y >= this.swapPreviewY - 30 &&
      pos.y <= this.swapPreviewY + 38;
    if (inDispenserBox) {
      const dist0 = Math.abs(pos.x - this.layout.itemSlot0X);
      const dist1 = Math.abs(pos.x - this.layout.itemSlot1X);
      const primary: 0 | 1 = dist0 <= dist1 ? 0 : 1;
      const secondary: 0 | 1 = primary === 0 ? 1 : 0;
      if (this.items[primary]) {
        this.useItemSlot(primary);
      } else if (this.items[secondary]) {
        this.useItemSlot(secondary);
      }
      // 배출기 영역 터치 시 빈 슬롯이더라도 오발사 방지
      return;
    }

    // 오직 왼쪽 스왑(교체) 버튼 영역을 직접 탭했을 때만 교체 (발사대 터치 시 오스왑 원천 차단!)
    const distSwapPreview = Math.hypot(pos.x - SWAP_PREVIEW_X, pos.y - this.swapPreviewY);
    if (distSwapPreview < 32) {
      this.performSwap();
      return;
    }

    // 하단 좌우 컨트롤(교체/그릇/냄비) 주변 오터치로 재료가 발사되는 현상 방지
    if (pos.y > this.launcherY - 26 && Math.abs(pos.x - LAUNCHER_X) > 42) {
      return;
    }

    this.updateAim(pos);
  }

  public handlePointerMove(pos: Point): void {
    if (this.isDemo) return;
    if (this.isAiming) {
      this.updateAim(pos);
    }
  }

  public handlePointerHover(pos: Point): void {
    if (this.state !== 'playing' || this.paused || this.projectile || this.isAiming || this.isDemo) return;
    if (pos.y >= this.launcherY - 26) {
      this.aimAngle = -Math.PI / 2;
      return;
    }
    this.aimAngle = this.computeAimAngle(pos);
  }

  public handlePointerLeave(): void {
    if (!this.isAiming && !this.isDemo) {
      this.aimAngle = -Math.PI / 2;
    }
  }

  public handlePointerUp(): void {
    if (this.isDemo) return;
    if (this.isAiming) {
      this.fireBubble();
    }
  }

  public cancelAim(): void {
    this.isAiming = false;
    this.aimAngle = -Math.PI / 2;
  }

  private computeAimAngle(pos: Point): number {
    const dx = pos.x - LAUNCHER_X;
    const dy = pos.y - this.launcherY;

    // 발사대(현재 볼) 위를 직접 가리키면 디폴트 정면(-90°) 유지
    if (Math.hypot(dx, dy) < 34) {
      return -Math.PI / 2;
    }

    // 좌/우 벽 가장자리를 명시적으로 조준했을 때만 급격한 벽 반사 각도 허용
    const isExplicitWallAim = pos.x <= 56 || pos.x >= CANVAS_WIDTH - 56;
    const minMargin = isExplicitWallAim ? 0.21 : 0.52;
    const minA = -Math.PI + minMargin;
    const maxA = -minMargin;

    let angle = Math.atan2(dy, dx);
    if (angle > 0) {
      angle = dx >= 0 ? maxA : minA;
    } else {
      angle = Math.max(minA, Math.min(maxA, angle));
    }
    return angle;
  }

  private updateAim(pos: Point): void {
    const dy = pos.y - this.launcherY;

    if (dy > 25) {
      this.isAiming = false;
      this.aimAngle = -Math.PI / 2;
      return;
    }

    this.isAiming = true;
    // 발사대 하단 경계 이내에서는 조준선을 정 중앙(-90°)에 유지
    if (pos.y >= this.launcherY - 26) {
      this.aimAngle = -Math.PI / 2;
      return;
    }

    this.aimAngle = this.computeAimAngle(pos);
  }

  private fireBubble(): void {
    if (!this.isAiming || this.state !== 'playing' || this.projectile || !this.currentBall) {
      return;
    }

    this.isAiming = false;
    this.shotRecipeCredits = 0;
    this.crossBeamBombed = false;
    this.shotDroppedCount = 0;
    const speed = this.isLastOrderActive() ? PROJECTILE_SPEED * 1.25 : PROJECTILE_SPEED;
    const shotHintKeys = this.hintActive ? new Set(this.highlightedCells) : new Set<string>();
    this.projectile = {
      x: LAUNCHER_X,
      y: this.launcherY,
      vx: Math.cos(this.aimAngle) * speed,
      vy: Math.sin(this.aimAngle) * speed,
      color: this.currentBall.color,
      itemType: this.currentBall.itemType,
      fusionType: this.currentBall.fusionType,
      sugarCoated: this.currentBall.sugarCoated,
      shakerSplash: this.currentBall.shakerSplash,
      trail: [],
      hintKeys: shotHintKeys,
      bounces: 0,
      hitCount: 0,
    };
    this.sfx.shoot();
    this.aimAngle = -Math.PI / 2;

    const activeCount = this.getDifficulty().activeIngredients;
    this.currentBall = this.nextBall;
    this.nextBall = {
      color: pickActiveColor(this.grid, this.streams.ballQueue, activeCount),
      itemType: null,
    };
    this.syncBallGimmickState();
    this.refreshHighlightedCells(false);
  }

  private addScore(
    pts: number,
    x: number,
    y: number,
    label = '',
    scoreScale = 1,
    category: keyof ScoreBreakdown = 'pop',
  ): void {
    if (this.state !== 'playing') return;
    const feverMult = this.feverTimer > 0 ? 2 : 1;
    const diffMult = this.getDifficulty().scoreMultiplier;
    const lastOrderMult =
      this.isLastOrderActive() && (category === 'pop' || category === 'combo') ? 1.5 : 1;
    const finalPts = Math.round(pts * feverMult * diffMult * scoreScale * lastOrderMult);
    this.score += finalPts;
    this.scoreBreakdown[category] += finalPts;
    if (this.isLastOrderActive()) {
      this.stats.lastOrderScore += finalPts;
    }
    this.popups.push({
      x,
      y,
      text: `${label ? `${label} ` : ''}+${finalPts.toLocaleString()}`,
      life: 1.0,
      color: scoreScale < 1 ? '#74c0fc' : this.feverTimer > 0 ? '#ff2e93' : '#ffd700',
    });

    if (!this.passedTarget && this.score > this.targetScore) {
      this.passedTarget = true;
      this.callbacks.onToast(`👑 목표 ${this.targetScore.toLocaleString()}점 추월 완료!`);
    }

    if (this.stopOnTarget && this.targetScore > 0 && this.score >= this.targetScore) {
      this.endGame('🎯 목표 점수 도달!', 'target_reached');
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    maxLife = 0.36,
    lineWidth = 4,
  ): void {
    this.shockwaves.push({
      x,
      y,
      maxRadius,
      color,
      life: maxLife,
      maxLife,
      lineWidth,
    });
  }

  private spawnParticles(x: number, y: number, colorHex: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 200;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2.5 + Math.random() * 3.5,
        color: colorHex,
        life: 1.0,
      });
    }
  }

  private spawnPotSplash(x: number, y: number, accentHex: string, count = 7): void {
    const splashMain =
      this.themeId === 'cocktail'
        ? '#80f3ff'
        : this.themeId === 'tanghulu'
          ? '#ff85c0'
          : '#ffb74d';
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * (0.2 + Math.random() * 0.6);
      const speed = 75 + Math.random() * 125;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 2.2 + Math.random() * 2.8,
        color: i % 2 === 0 ? splashMain : accentHex,
        life: 0.85,
      });
    }
  }

  private spawnSteamPuff(x = POT_X + (Math.random() - 0.5) * (POT_WIDTH * 0.55), boost = false): void {
    const maxLife = boost ? 0.9 + Math.random() * 0.45 : 1.15 + Math.random() * 0.55;
    this.steamPuffs.push({
      x,
      y: this.potRimY - 2,
      vx: (Math.random() - 0.5) * 18,
      vy: -(boost ? 38 + Math.random() * 28 : 22 + Math.random() * 18),
      r: boost ? 7 + Math.random() * 5 : 5 + Math.random() * 4,
      life: maxLife,
      maxLife,
    });
  }

  private spawnFallingToPot(
    x: number,
    y: number,
    color: number,
    kind: FallingKind,
    countsForRecipe = false,
  ): void {
    // 대결 공정성을 위해 냄비 착지 위치·비행시간을 비결정적 Math.random()이 아닌 결정적 값으로 계산
    const laneOffset = ((color % 5) - 2) * (POT_WIDTH * 0.09);
    const targetX = POT_X + laneOffset;
    const targetY = this.potRimY + 4;
    const dist = Math.hypot(targetX - x, targetY - y);
    const flightDuration = Math.max(0.46, Math.min(0.86, 0.38 + dist / 920));

    const vx = (targetX - x) / flightDuration;
    const vy = (targetY - y - 0.5 * POT_GRAVITY * flightDuration * flightDuration) / flightDuration;
    const rotRand = this.streams.fx();

    this.fallingBalls.push({
      x,
      y,
      vx,
      vy,
      color,
      kind,
      countsForRecipe,
      rotation: (rotRand - 0.5) * 0.4,
      vRot: (rotRand > 0.5 ? 1 : -1) * (3.5 + this.streams.fx() * 3.5),
      elapsed: 0,
      flightDuration,
      splashed: false,
    });
  }

  private applyRecipeIngredient(colorId: number): void {
    if (!this.currentRecipe || this.state !== 'playing') return;

    const req = this.currentRecipe.requirements.find((r) => r.colorId === colorId);
    if (!req) return;

    const cur = this.recipeProgress.get(colorId) ?? 0;
    if (cur >= req.count) return;

    if (this.funFeatures.goldenOrder && !this.recipeOrderBroken) {
      const reqs = this.currentRecipe.requirements;
      if (reqs[this.recipeOrderIndex]?.colorId === colorId) {
        this.recipeOrderIndex++;
        while (
          this.recipeOrderIndex < reqs.length &&
          (this.recipeProgress.get(reqs[this.recipeOrderIndex].colorId) ?? 0) >=
            reqs[this.recipeOrderIndex].count
        ) {
          this.recipeOrderIndex++;
        }
      } else {
        this.recipeOrderBroken = true;
      }
    }

    this.recipeProgress.set(colorId, cur + 1);

    if (this.funFeatures.goldenOrder) {
      this.shotRecipeCredits++;
      if (this.shotRecipeCredits === 2) {
        this.stats.oneShotDishes++;
        this.addScore(600, POT_X, this.potRimY - 46, '🔥 원샷 뚝딱!', 1, 'bonus');
        if (!this.isPlaying()) return;
      }
    }

    const allDone = this.currentRecipe.requirements.every(
      (r) => (this.recipeProgress.get(r.colorId) ?? 0) >= r.count,
    );

    if (allDone) {
      const completed = this.currentRecipe;
      this.stats.recipesCompleted++;
      this.completedRecipeIds.push(completed.id);
      this.potBounce = 1.35;
      this.shakeTime = 0.14;

      const extra50Bonus = Math.round(completed.bonusScore * RECIPE_COMPLETE_BONUS_RATE);
      const goldenBonus =
        this.funFeatures.goldenOrder && !this.recipeOrderBroken && completed.requirements.length >= 2
          ? Math.round(completed.bonusScore * 0.3)
          : 0;
      if (goldenBonus > 0) {
        this.stats.perfectOrders++;
      }
      const wasVip = this.funFeatures.vipOrder && this.vipActive;
      const vipMult = wasVip ? 2 : 1;
      const totalReward = (completed.bonusScore + extra50Bonus + goldenBonus) * vipMult;
      if (wasVip) {
        this.stats.vipCompleted++;
        this.vipActive = false;
        this.vipTimeLeft = 0;
        if (this.vipBonusTimeGranted < 9) {
          this.timeLeft += 3;
          this.vipBonusTimeGranted += 3;
        }
      }
      const feverMult = this.feverTimer > 0 ? 2 : 1;
      const displayedReward = Math.round(
        totalReward * feverMult * this.getDifficulty().scoreMultiplier,
      );

      const labelParts: string[] = [`${completed.icon} ${completed.name} +50%`];
      if (goldenBonus > 0) labelParts.push('✨황금순서');
      if (wasVip) labelParts.push('👑VIP×2');

      this.addScore(
        totalReward,
        POT_X,
        this.potRimY - 28,
        labelParts.join(' '),
        1,
        'recipe',
      );
      if (!this.isPlaying()) return;

      if (this.funFeatures.themeGimmick && this.themeId === 'banchan') {
        if (this.ceilingY > 0) {
          this.ceilingY = Math.max(0, this.ceilingY - 22);
        }
        this.addScore(
          450,
          CANVAS_WIDTH / 2,
          Math.max(40, this.ceilingY + 34),
          '🍲 강불 팔팔!',
          1,
          'bonus',
        );
        if (!this.isPlaying()) return;
      }

      // 완성된 요리를 하단 트레이에 담아 화면 위로 서빙하며 떠오르게 연출
      this.servingTrays.push({
        x: CANVAS_WIDTH / 2,
        y: this.potRimY - 6,
        startY: this.potRimY - 6,
        name: completed.name,
        icon: completed.icon,
        ingredientColors: completed.requirements.map((r) => r.colorId),
        rewardPoints: displayedReward,
        elapsed: 0,
        duration: 2.4,
      });

      this.sfx.recipeComplete();
      this.sfx.speakIngredient(`짜잔! ${completed.name} 완성!`, true, true);
      const vipTimeNote = wasVip ? ' · ⏱️ +3초!' : '';
      this.callbacks.onToast(
        `${completed.icon} ${completed.name} 완성! (+${displayedReward.toLocaleString()}점${vipTimeNote})`,
      );

      this.spawnPotSplash(POT_X, this.potRimY - 4, '#ffd700', 22);
      this.spawnParticles(POT_X, this.potRimY - 10, '#fff3bf', 14);
      this.spawnParticles(POT_X, this.potRimY - 24, '#00e5ff', 10);
      this.spawnParticles(POT_X, this.potRimY - 24, '#ff66c4', 10);
      this.spawnShockwave(POT_X, this.potRimY - 12, 110, '#ffd700', 0.48, 5);
      this.spawnShockwave(POT_X, this.potRimY - 12, 72, '#ffffff', 0.34, 3);
      for (let i = 0; i < 4; i++) {
        this.spawnSteamPuff(POT_X + (Math.random() - 0.5) * 44, true);
      }

      this.justCompletedName = completed.name;
      this.recipeFlashTimer = 1.25;
      this.currentRecipe = pickNextRecipeForTheme(
        this.themeId,
        this.difficultyId,
        this.stats.recipesCompleted,
        completed.id,
        this.streams.recipes,
        this.getPresentColors(),
      );
      this.recipeProgress = new Map();
      this.recipeOrderIndex = 0;
      this.recipeOrderBroken = false;

      if (this.funFeatures.vipOrder && this.stats.recipesCompleted % 3 === 0) {
        this.vipActive = true;
        this.vipTimeLeft = 15;
        this.callbacks.onToast('👑 VIP 급행 주문! 15초 내 완성 시 보상 2배 + 3초!');
      }
    }

    this.refreshRecipeNeededColors();
    this.emitHudIfChanged();
  }

  private popCells(
    cells: CellCoord[],
    isBomb = false,
    spawnCompletedDish = true,
    gaugeScale = isBomb ? 0.5 : 1,
  ): void {
    if (cells.length === 0) return;

    let sumX = 0;
    let sumY = 0;
    let poppedCount = 0;
    let dishColor = 0;
    const bombCreditedColors = new Set<number>();

    for (const [r, c] of cells) {
      const cell = this.grid[r]?.[c];
      if (!cell) continue;
      const { x, y } = gridToPixel(r, c, this.ceilingY);
      this.spawnParticles(x, y, this.getColorDef(cell.color).glow, isBomb ? 10 : 6);
      this.spawnParticles(x, y, '#ffffff', isBomb ? 4 : 3);
      sumX += x;
      sumY += y;
      dishColor = cell.color;
      poppedCount++;

      if (isBomb) {
        const shouldCredit = !bombCreditedColors.has(cell.color);
        bombCreditedColors.add(cell.color);
        this.spawnFallingToPot(x, y, cell.color, 'ingredient', shouldCredit);
      }

      this.grid[r][c] = null;
      this.stats.popped++;
    }

    if (poppedCount > 0) {
      const cx = sumX / poppedCount;
      const cy = sumY / poppedCount;
      const ringColor = isBomb ? '#ff8a00' : this.getColorDef(dishColor).glow;
      this.spawnShockwave(cx, cy, isBomb ? 98 : 54, ringColor, isBomb ? 0.42 : 0.32, isBomb ? 5 : 3.5);
    }

    if (spawnCompletedDish && poppedCount > 0) {
      const ingredientName = this.getColorDef(dishColor).name;
      if (ingredientName) {
        this.sfx.speakIngredient(ingredientName, this.feverTimer > 0 || this.combo >= 2);
      }

      if (!isBomb) {
        const cx = sumX / poppedCount;
        const cy = sumY / poppedCount;
        const dishDrops = poppedCount >= 5 ? 2 : 1;
        for (let i = 0; i < dishDrops; i++) {
          this.spawnFallingToPot(
            cx + (i === 0 ? 0 : (this.streams.fx() - 0.5) * 26),
            cy,
            dishColor,
            'dish',
            i === 0,
          );
        }
      }
    }

    this.addGauge(poppedCount * gaugeScale);
  }

  private addGauge(amount: number): void {
    if (amount <= 0) return;
    this.gauge += amount;
    this.grantPendingItems();
  }

  private grantPendingItems(): void {
    const gaugeMax = this.getDifficulty().gaugeMax;
    while (this.gauge >= gaugeMax) {
      const emptyIdx = this.items.indexOf(null);
      if (emptyIdx === -1) {
        // 슬롯 2칸이 모두 찼으면 게이지 100%에서 대기했다가 슬롯 비우는 즉시 지급
        this.gauge = gaugeMax;
        break;
      }
      this.gauge -= gaugeMax;
      const gained = ITEM_TYPES[Math.floor(this.streams.items() * ITEM_TYPES.length)];
      this.items[emptyIdx] = gained;
      this.sfx.itemGain(gained.type);
      this.callbacks.onToast(`🎁 ${gained.icon} ${gained.label} 충전 완료! 하단 슬롯 클릭`);
      this.popups.push({
        x: LAUNCHER_X,
        y: this.launcherY - 76,
        text: `🎁 ${gained.icon} ${gained.label} 충전!`,
        life: 1.5,
        color: '#00e5ff',
      });
    }
  }

  private dropFloatingBubbles(scoreScale = 1): void {
    const visited = findConnectedToCeiling(this.grid);

    let dropCount = 0;
    let hourglassHitCount = 0;
    let sumX = 0;
    let sumY = 0;
    let lastDroppedColor = 0;
    const dropCreditedColors = new Set<number>();

    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[r].length; c++) {
        const cell = this.grid[r][c];
        if (cell && !visited.has(`${r},${c}`)) {
          const { x, y } = gridToPixel(r, c, this.ceilingY);
          const shouldCredit = !dropCreditedColors.has(cell.color);
          dropCreditedColors.add(cell.color);
          this.spawnParticles(x, y, 'rgba(255,255,255,0.9)', 4);
          this.spawnFallingToPot(x, y, cell.color, 'ingredient', shouldCredit);
          if (cell.special === 'hourglass') {
            hourglassHitCount++;
          }
          lastDroppedColor = cell.color;
          this.grid[r][c] = null;
          dropCount++;
          sumX += x;
          sumY += y;
        }
      }
    }

    this.shotDroppedCount = dropCount;

    if (dropCount > 0) {
      this.stats.dropped += dropCount;
      this.addGauge(dropCount);
      this.sfx.drop();
      const droppedName = this.getColorDef(lastDroppedColor).name;
      if (droppedName) {
        this.sfx.speakIngredient(droppedName, this.feverTimer > 0 || dropCount >= 4);
      }
      const icon = this.getTheme().vesselIcon;
      const dropLabel = scoreScale < 1 ? `${icon} 낙하 ${dropCount}개(60%)` : `${icon} 낙하 ${dropCount}개!`;
      this.addScore(dropCount * 250, sumX / dropCount, sumY / dropCount, dropLabel, scoreScale, 'drop');
      if (!this.isPlaying()) return;
      if (this.funFeatures.bankShot && dropCount >= 8) {
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.045);
      }
      if (hourglassHitCount > 0 && this.funFeatures.hourglass) {
        this.stats.hourglassDrops += hourglassHitCount;
        let addedSec = 0;
        for (let i = 0; i < hourglassHitCount; i++) {
          if (this.hourglassBonusTimeGranted < 6) {
            this.timeLeft += 3;
            this.hourglassBonusTimeGranted += 3;
            addedSec += 3;
          }
        }
        this.addScore(
          hourglassHitCount * 400,
          sumX / dropCount,
          Math.max(40, sumY / dropCount - 28),
          addedSec > 0 ? `⏱️ +${addedSec}초!` : '⏱️ 모래시계!',
          1,
          'bonus',
        );
        if (!this.isPlaying()) return;
        this.callbacks.onToast(
          addedSec > 0
            ? `⏱️ 모래시계 낙하! +${addedSec}초 연장!`
            : `⏱️ 모래시계 낙하 보너스!`,
        );
      }
      if (dropCount >= MASS_DROP_BONUS_THRESHOLD) {
        this.timeLeft += MASS_DROP_TIME_BONUS_SEC;
        this.callbacks.onToast(`⏳ 대량 투입! +${MASS_DROP_TIME_BONUS_SEC}초 보너스!`);
      }
    }
  }

  private checkDeadlineExceeded(): boolean {
    for (let rr = 0; rr < this.grid.length; rr++) {
      for (let cc = 0; cc < this.grid[rr].length; cc++) {
        if (this.grid[rr][cc]) {
          const pos = gridToPixel(rr, cc, this.ceilingY);
          if (pos.y + BUBBLE_RADIUS >= this.deadlineY) {
            this.endGame('데드라인 도달!', 'deadline');
            return true;
          }
        }
      }
    }
    return false;
  }

  private checkAllClear(): void {
    let anyLeft = false;
    for (let rr = 0; rr < this.grid.length; rr++) {
      if (this.grid[rr].some(Boolean)) {
        anyLeft = true;
        break;
      }
    }
    if (!anyLeft) {
      this.sfx.allClear();
      this.addScore(3000, CANVAS_WIDTH / 2, this.canvasHeight / 2, '✨ ALL CLEAR!', 1, 'bonus');
      if (!this.isPlaying()) return;
      this.ceilingY = 0;
      const diff = this.getDifficulty();
      this.fillRowsClustered(ALL_CLEAR_RESPAWN_ROWS, diff.clusterRate);

      // 리스폰 보드에 현재 진행 중인 레시피의 미달 재료가 누락되지 않도록 보장
      if (this.currentRecipe) {
        const present = this.getPresentColors();
        const bottomRow = Math.max(0, this.grid.length - 1);
        const bottomCols = colsInRow(bottomRow);
        for (const req of this.currentRecipe.requirements) {
          const done = (this.recipeProgress.get(req.colorId) ?? 0) >= req.count;
          if (!done && !present.has(req.colorId)) {
            const colIdx = Math.floor(this.streams.board() * bottomCols);
            this.grid[bottomRow][colIdx] = { color: req.colorId };
            present.add(req.colorId);
          }
        }
      }
      this.seedHourglassBubbles();
    }
  }

  private hasNearDeadlineThreat(): boolean {
    for (let rr = 0; rr < this.grid.length; rr++) {
      for (let cc = 0; cc < this.grid[rr].length; cc++) {
        if (this.grid[rr][cc]) {
          const pos = gridToPixel(rr, cc, this.ceilingY);
          if (pos.y + BUBBLE_RADIUS >= this.deadlineY - 65) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private handleLanding(
    px: number,
    py: number,
    color: number,
    itemType: ItemType | null,
    hintKeys: ReadonlySet<string>,
    bounces = 0,
    fusionType: FusionType | null = null,
    sugarCoated = false,
    shakerSplash = false,
  ): void {
    const hadClutchThreat = this.funFeatures.bankShot && this.hasNearDeadlineThreat();
    const cellPos = findBestSnapCell(this.grid, px, py, this.ceilingY);
    if (!cellPos) {
      this.endGame('GAME OVER', 'game_over');
      return;
    }

    const [r, c] = cellPos;
    ensureRow(this.grid, r);
    this.grid[r][c] = { color };
    const { x, y } = gridToPixel(r, c, this.ceilingY);

    const diff = this.getDifficulty();
    let poppedAnything = false;
    let poppedCountInShot = 0;
    let hitBlinkingHint = false;
    const isBankPop = this.funFeatures.bankShot && bounces >= 1;
    const bankMult = isBankPop ? 1.5 : 1;

    if (fusionType === 'recipe_bomb' || itemType === 'bomb') {
      const isRecipeBomb = fusionType === 'recipe_bomb';
      const radius = isRecipeBomb ? BUBBLE_RADIUS * 2.85 : BUBBLE_RADIUS * 2.65;
      const toDestroy: CellCoord[] = [];
      for (let rr = 0; rr < this.grid.length; rr++) {
        for (let cc = 0; cc < this.grid[rr].length; cc++) {
          if (!this.grid[rr][cc]) continue;
          const p = gridToPixel(rr, cc, this.ceilingY);
          if (Math.hypot(p.x - x, p.y - y) <= radius) {
            toDestroy.push([rr, cc]);
          }
        }
      }
      hitBlinkingHint = toDestroy.some(([rr, cc]) => hintKeys.has(`${rr},${cc}`));
      const scoreScale = (hitBlinkingHint ? HINT_SCORE_MULTIPLIER : 1) * (isRecipeBomb ? 1.85 : 1);
      this.popCells(toDestroy, true, true);
      poppedCountInShot = toDestroy.length;
      if (isRecipeBomb && this.currentRecipe) {
        let credited = 0;
        for (const req of this.currentRecipe.requirements) {
          if (credited >= 2) break;
          if ((this.recipeProgress.get(req.colorId) ?? 0) < req.count) {
            this.spawnFallingToPot(x, y, req.colorId, 'dish', true);
            credited++;
          }
        }
      }
      this.spawnShockwave(x, y, isRecipeBomb ? 148 : 128, isRecipeBomb ? '#ffd43b' : '#ff3b5c', 0.46, 6);
      this.spawnShockwave(x, y, 88, '#ffd43b', 0.32, 4);
      this.sfx.bomb();
      this.shakeTime = 0.26;
      if (this.funFeatures.bankShot) {
        this.hitStopTimer = 0.05;
      }
      this.addScore(
        toDestroy.length * 120,
        x,
        y,
        isRecipeBomb ? '🌟 퓨전폭탄!' : hitBlinkingHint ? '💣💡60%' : '💣 BOOM!',
        scoreScale,
      );
      if (!this.isPlaying()) return;
      poppedAnything = true;
    } else if (itemType === 'rainbow') {
      let bestCluster: CellCoord[] = [[r, c]];
      for (let colId = 0; colId < diff.activeIngredients; colId++) {
        const cl = getSameColorCluster(this.grid, r, c, colId);
        if (cl.length > bestCluster.length) {
          bestCluster = cl;
        }
      }
      if (bestCluster.length >= 2) {
        hitBlinkingHint = bestCluster.some(([rr, cc]) => hintKeys.has(`${rr},${cc}`));
        const scoreScale = (hitBlinkingHint ? HINT_SCORE_MULTIPLIER : 1) * bankMult;
        this.popCells(bestCluster, false, true);
        poppedCountInShot = bestCluster.length;
        this.sfx.pop(this.combo + 1);
        this.shakeTime = 0.08;
        if (isBankPop) {
          this.stats.bankShots++;
          this.hitStopTimer = 0.045;
        }
        this.addScore(
          bestCluster.length * 100,
          x,
          y,
          isBankPop ? '🌈🎯뱅크×1.5' : hitBlinkingHint ? '🌈💡60%' : '🌈',
          scoreScale,
        );
        if (!this.isPlaying()) return;
        poppedAnything = true;
      } else {
        // 인접한 동일 색이 없어도 무지개 탄 자체 + 주변 1칸은 무조건 터뜨려 불발 방지
        const splashCells: CellCoord[] = [[r, c]];
        for (const [nr, nc] of getNeighbors(r, c)) {
          if (this.grid[nr]?.[nc]) {
            splashCells.push([nr, nc]);
          }
        }
        this.popCells(splashCells, false, true);
        poppedCountInShot = splashCells.length;
        this.sfx.pop(this.combo + 1);
        this.shakeTime = 0.08;
        this.addScore(splashCells.length * 100, x, y, '🌈', 1);
        if (!this.isPlaying()) return;
        poppedAnything = true;
      }
    } else {
      const minMatch = sugarCoated ? 2 : 3;
      const cluster = getSameColorCluster(this.grid, r, c, color);
      if (cluster.length >= minMatch) {
        let finalCells = cluster;
        if (shakerSplash) {
          const seen = new Set(cluster.map(([cr, cc]) => `${cr},${cc}`));
          const expanded: CellCoord[] = [...cluster];
          for (const [cr, cc] of cluster) {
            for (const [nr, nc] of getNeighbors(cr, cc)) {
              const nk = `${nr},${nc}`;
              if (!seen.has(nk) && this.grid[nr]?.[nc]) {
                seen.add(nk);
                expanded.push([nr, nc]);
              }
            }
          }
          finalCells = expanded;
        }
        hitBlinkingHint = finalCells.some(([rr, cc]) => hintKeys.has(`${rr},${cc}`));
        const splashMult = shakerSplash ? 1.2 : 1;
        const scoreScale = (hitBlinkingHint ? HINT_SCORE_MULTIPLIER : 1) * bankMult * splashMult;
        this.popCells(finalCells, false, true);
        poppedCountInShot = finalCells.length;
        this.sfx.pop(this.combo + 1);
        this.shakeTime = 0.06;
        if (isBankPop) {
          this.stats.bankShots++;
          this.hitStopTimer = 0.045;
        }
        const popLabel = isBankPop
          ? '🎯뱅크×1.5'
          : shakerSplash
            ? '🍸스플래시!'
            : sugarCoated
              ? '🍡설탕코팅!'
              : hitBlinkingHint
                ? '💡60%'
                : '';
        this.addScore(finalCells.length * 100, x, y, popLabel, scoreScale);
        if (!this.isPlaying()) return;
        poppedAnything = true;
      }
    }

    const shotScoreScale = hitBlinkingHint ? HINT_SCORE_MULTIPLIER : 1;
    this.shakerCooldown = false;

    if (poppedAnything) {
      this.combo++;
      if (this.combo > this.stats.maxCombo) {
        this.stats.maxCombo = this.combo;
      }
      if (this.combo >= 2) {
        this.addScore(this.combo * 50, x, y - 22, `${this.combo}콤보`, shotScoreScale, 'combo');
        if (!this.isPlaying()) return;
      }
      if (
        this.combo >= FEVER_COMBO_TRIGGER &&
        this.combo % FEVER_COMBO_TRIGGER === 0 &&
        this.feverTimer <= 0
      ) {
        this.feverTimer = FEVER_DURATION_SEC;
        this.stats.feverCount++;
        this.callbacks.onToast('🔥 피버 타임! 8초간 점수 2배!');
        this.sfx.fever();
      }
      this.dropFloatingBubbles(shotScoreScale);
      if (!this.isPlaying()) return;
      if (hadClutchThreat && poppedCountInShot + this.shotDroppedCount >= 5) {
        this.stats.clutchSaves++;
        this.hitStopTimer = 0.05;
        this.addScore(500, x, Math.max(40, y - 34), '🛡️ 기사회생!', 1, 'bonus');
        if (!this.isPlaying()) return;
        this.callbacks.onToast('🛡️ 데드라인 직전 기사회생! +500점');
      }
      this.clearHintAfterScore();
    } else {
      this.combo = 0;
      this.missStreak++;
      this.sfx.stick();
      if (!this.hintActive && diff.allowHint && this.missStreak >= diff.hintMissTrigger) {
        this.activateHint();
      }
    }

    this.syncBallGimmickState();
    this.shotCount++;
    if (this.shotCount % diff.shotsPerCeilingDrop === 0) {
      this.ceilingY += diff.ceilingDropStep;
    }

    if (this.checkDeadlineExceeded()) {
      return;
    }

    this.checkAllClear();
    if (!this.isPlaying()) return;
    this.refreshHighlightedCells(true);
    this.emitHudIfChanged();
  }

  public update(dt: number): void {
    this.elapsedTime += dt;

    if (this.potBounce > 0) {
      this.potBounce = Math.max(0, this.potBounce - dt * 4.5);
    }

    if (this.loadPulse > 0) {
      this.loadPulse = Math.max(0, this.loadPulse - dt * 2.4);
    }

    if (this.urgentPulse > 0) {
      this.urgentPulse = Math.max(0, this.urgentPulse - dt * 2.8);
    }

    if (this.recipeFlashTimer > 0) {
      this.recipeFlashTimer = Math.max(0, this.recipeFlashTimer - dt);
      if (this.recipeFlashTimer === 0) {
        this.justCompletedName = null;
      }
    }

    this.steamCooldown -= dt;
    if (this.steamCooldown <= 0) {
      this.steamCooldown = this.feverTimer > 0 ? 0.16 : 0.34;
      this.spawnSteamPuff();
    }

    for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
      const s = this.steamPuffs[i];
      s.x += s.vx * dt + Math.sin(this.elapsedTime * 3 + i) * 6 * dt;
      s.y += s.vy * dt;
      s.r += 7 * dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.steamPuffs.splice(i, 1);
      }
    }

    if (this.state !== 'playing' || this.paused) return;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      return;
    }

    this.playedElapsedSec += dt;
    while (this.nextSplitSec <= GAME_DURATION_SEC && this.playedElapsedSec >= this.nextSplitSec) {
      this.scoreSplits.push(this.score);
      this.nextSplitSec += 15;
    }

    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endGame('TIME UP!', 'time_up');
      return;
    }

    if (this.funFeatures.lastOrder && this.timeLeft <= 15 && !this.warnedLastOrder) {
      this.warnedLastOrder = true;
      this.urgentPulse = 1.0;
      this.callbacks.onToast('🔔 라스트 오더 15초! 탄속 1.25× · 점수 1.5×!');
    }

    if (this.vipActive) {
      this.vipTimeLeft -= dt;
      if (this.vipTimeLeft <= 0) {
        this.vipActive = false;
        this.vipTimeLeft = 0;
        this.callbacks.onToast('⏰ VIP 제한시간 종료 — 일반 주문으로 이어집니다.');
      }
    }

    if (this.isDemo && !this.projectile) {
      this.demoTimer -= dt;
      if (this.demoTimer <= 0) {
        if (this.demoPendingAngle !== null) {
          this.aimAngle = this.demoPendingAngle;
          this.isAiming = true;
          this.demoPendingAngle = null;
          this.fireBubble();
          this.demoTimer = 0.22;
        } else {
          const decision = chooseDemoAction({
            grid: this.grid,
            ceilingY: this.ceilingY,
            canvasHeight: this.canvasHeight,
            currentBall: this.currentBall,
            nextBall: this.nextBall,
            items: this.items,
            funFeatures: this.funFeatures,
            themeId: this.themeId,
            recipeNeededColors: this.recipeNeededColors,
            goldenNextColorId: this.getGoldenNextColorId(),
            canFuseItems: this.canFuseItems(),
            canSwap: !this.shakerCooldown,
          });
          if (decision.type === 'fuse') {
            this.fuseItems();
            this.demoTimer = 0.22;
          } else if (decision.type === 'useItem') {
            this.useItemSlot(decision.slot);
            this.demoTimer = 0.22;
          } else if (decision.type === 'swap') {
            this.performSwap();
            this.demoTimer = 0.22;
          } else {
            this.aimAngle = decision.angle;
            this.isAiming = true;
            this.demoPendingAngle = decision.angle;
            this.demoTimer = 0.28;
          }
        }
      }
    }

    const diff = this.getDifficulty();
    this.noScoreTimer += dt;
    if (
      diff.allowHint &&
      !this.hintActive &&
      !this.projectile &&
      this.noScoreTimer >= diff.hintDroughtSec
    ) {
      this.activateHint();
    }

    if (this.timeLeft <= URGENT_TIME_SEC && !this.warned20s) {
      this.warned20s = true;
      this.urgentPulse = 1.0;
      this.sfx.urgentWarning(false);
      this.callbacks.onToast('⏰ 20초 남았다! 서둘러요!');
    }
    if (this.timeLeft <= CRITICAL_TIME_SEC && !this.warned10s) {
      this.warned10s = true;
      this.urgentPulse = 1.0;
      this.sfx.urgentWarning(true);
      this.callbacks.onToast('🚨 10초! 마지막 스퍼트!');
    }

    const secLeft = Math.ceil(this.timeLeft);
    if (secLeft <= URGENT_TIME_SEC && secLeft >= 1 && secLeft < this.lastUrgentTickSec) {
      this.lastUrgentTickSec = secLeft;
      this.urgentPulse = secLeft <= CRITICAL_TIME_SEC ? 1.0 : 0.65;
      this.sfx.urgentTick(secLeft);
    }

    if (this.feverTimer > 0) {
      this.feverTimer -= dt;
      if (this.feverTimer <= 0) {
        this.feverTimer = 0;
      }
    }

    const urgency =
      this.timeLeft <= URGENT_TIME_SEC
        ? Math.min(1, (URGENT_TIME_SEC - this.timeLeft) / URGENT_TIME_SEC)
        : 0;
    const nextBgmMode: BgmMode =
      this.feverTimer > 0
        ? 'fever'
        : this.timeLeft <= CRITICAL_TIME_SEC
          ? 'critical'
          : this.timeLeft <= URGENT_TIME_SEC
            ? 'urgent'
            : 'normal';
    if (nextBgmMode !== this.lastBgmMode || urgency > 0) {
      this.lastBgmMode = nextBgmMode;
      this.sfx.setBgmMode(nextBgmMode, urgency);
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.projectile) {
      const subDt = dt / PROJECTILE_SUBSTEPS;
      for (let s = 0; s < PROJECTILE_SUBSTEPS; s++) {
        const proj = this.projectile;
        if (!proj) break;

        proj.x += proj.vx * subDt;
        proj.y += proj.vy * subDt;

        if (proj.x <= BUBBLE_RADIUS) {
          proj.x = BUBBLE_RADIUS;
          proj.vx = Math.abs(proj.vx);
          proj.bounces++;
          this.spawnParticles(proj.x, proj.y, '#74c0fc', 6);
          this.sfx.bounce();
        } else if (proj.x >= CANVAS_WIDTH - BUBBLE_RADIUS) {
          proj.x = CANVAS_WIDTH - BUBBLE_RADIUS;
          proj.vx = -Math.abs(proj.vx);
          proj.bounces++;
          this.spawnParticles(proj.x, proj.y, '#74c0fc', 6);
          this.sfx.bounce();
        }

        const isPiercing =
          proj.itemType === 'laser' ||
          proj.fusionType === 'cross_beam' ||
          proj.fusionType === 'recipe_laser';

        if (isPiercing) {
          let laserHitAny = false;
          for (let r = 0; r < this.grid.length; r++) {
            for (let c = 0; c < this.grid[r].length; c++) {
              if (!this.grid[r][c]) continue;
              const p = gridToPixel(r, c, this.ceilingY);
              if (Math.hypot(proj.x - p.x, proj.y - p.y) < BUBBLE_RADIUS * 1.8) {
                const hitColor = this.grid[r][c]!.color;
                const isHintCell = proj.hintKeys.has(`${r},${c}`);
                const isFusionLaser =
                  proj.fusionType === 'cross_beam' || proj.fusionType === 'recipe_laser';
                const scale =
                  (isHintCell ? HINT_SCORE_MULTIPLIER : 1) * (isFusionLaser ? 1.85 : 1);

                // 십자 메가 빔은 첫 충돌 시 주변 2.3R 원형 폭발 동시 발동
                if (proj.fusionType === 'cross_beam' && !this.crossBeamBombed) {
                  this.crossBeamBombed = true;
                  const blastCells: CellCoord[] = [];
                  for (let br = 0; br < this.grid.length; br++) {
                    for (let bc = 0; bc < this.grid[br].length; bc++) {
                      if (!this.grid[br][bc]) continue;
                      const bp = gridToPixel(br, bc, this.ceilingY);
                      if (Math.hypot(bp.x - p.x, bp.y - p.y) <= BUBBLE_RADIUS * 2.3) {
                        blastCells.push([br, bc]);
                      }
                    }
                  }
                  if (blastCells.length > 0) {
                    this.popCells(blastCells, true, true, 0.4);
                    this.spawnShockwave(p.x, p.y, 120, '#e599f7', 0.42, 5);
                    this.sfx.bomb();
                    proj.hitCount += blastCells.length;
                    this.addScore(blastCells.length * 140, p.x, p.y, '⚔️십자빔!', 1.8, 'pop');
                    if (!this.isPlaying()) return;
                  }
                } else {
                  this.popCells([[r, c]], false, false, 0.5);
                  this.spawnFallingToPot(p.x, p.y, hitColor, 'dish', true);
                  const laserName = this.getColorDef(hitColor).name;
                  if (laserName) {
                    this.sfx.speakIngredient(laserName, true);
                  }
                  proj.hitCount++;
                  this.addScore(
                    150,
                    p.x,
                    p.y,
                    proj.fusionType === 'recipe_laser'
                      ? '🌈⚡'
                      : isHintCell
                        ? '⚡💡60%'
                        : '⚡',
                    scale,
                    'pop',
                  );
                  if (!this.isPlaying()) return;
                }
                this.sfx.laser();
                laserHitAny = true;
              }
            }
          }
          if (laserHitAny) {
            this.clearHintAfterScore();
          }
          if (proj.y <= this.ceilingY + BUBBLE_RADIUS) {
            this.shakerCooldown = false;
            if (proj.hitCount > 0) {
              this.combo++;
              if (this.combo > this.stats.maxCombo) {
                this.stats.maxCombo = this.combo;
              }
              if (
                this.combo >= FEVER_COMBO_TRIGGER &&
                this.combo % FEVER_COMBO_TRIGGER === 0 &&
                this.feverTimer <= 0
              ) {
                this.feverTimer = FEVER_DURATION_SEC;
                this.stats.feverCount++;
                this.callbacks.onToast('🔥 피버 타임! 8초간 점수 2배!');
                this.sfx.fever();
              }
              this.dropFloatingBubbles();
              if (!this.isPlaying()) return;
            } else {
              this.combo = 0;
              this.missStreak++;
              if (!this.hintActive && diff.allowHint && this.missStreak >= diff.hintMissTrigger) {
                this.activateHint();
              }
            }
            this.syncBallGimmickState();
            this.shotCount++;
            if (this.shotCount % diff.shotsPerCeilingDrop === 0) {
              this.ceilingY += diff.ceilingDropStep;
            }
            this.projectile = null;
            if (this.checkDeadlineExceeded()) {
              return;
            }
            this.checkAllClear();
            if (!this.isPlaying()) return;
            this.refreshHighlightedCells(true);
            this.emitHudIfChanged();
            break;
          }
          continue;
        }

        if (proj.y <= this.ceilingY + BUBBLE_RADIUS) {
          this.projectile = null;
          this.handleLanding(
            proj.x,
            proj.y,
            proj.color,
            proj.itemType,
            proj.hintKeys,
            proj.bounces,
            proj.fusionType ?? null,
            Boolean(proj.sugarCoated),
            Boolean(proj.shakerSplash),
          );
          if (!this.isPlaying()) return;
          break;
        }

        let hit = false;
        for (let r = 0; r < this.grid.length; r++) {
          for (let c = 0; c < this.grid[r].length; c++) {
            if (!this.grid[r][c]) continue;
            const p = gridToPixel(r, c, this.ceilingY);
            if (Math.hypot(proj.x - p.x, proj.y - p.y) < BUBBLE_RADIUS * 1.82) {
              hit = true;
              break;
            }
          }
          if (hit) break;
        }

        if (hit) {
          this.projectile = null;
          this.handleLanding(
            proj.x,
            proj.y,
            proj.color,
            proj.itemType,
            proj.hintKeys,
            proj.bounces,
            proj.fusionType ?? null,
            Boolean(proj.sugarCoated),
            Boolean(proj.shakerSplash),
          );
          if (!this.isPlaying()) return;
          break;
        }
      }
    }

    for (let i = this.fallingBalls.length - 1; i >= 0; i--) {
      const b = this.fallingBalls[i];
      b.elapsed += dt;
      b.rotation += b.vRot * dt;

      if (!b.splashed) {
        b.vy += POT_GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.elapsed >= b.flightDuration) {
          b.splashed = true;
          b.y = this.potRimY + 4;
          this.potBounce = 1.0;
          this.potCount++;
          this.sfx.potSplash();
          const accent = b.kind === 'dish' ? '#ffd700' : this.getColorDef(b.color).glow;
          this.spawnPotSplash(b.x, this.potRimY, accent, b.kind === 'dish' ? 10 : 6);
          this.spawnSteamPuff(b.x, true);
          this.spawnSteamPuff(b.x + (Math.random() - 0.5) * 18, true);
          if (b.countsForRecipe) {
            this.applyRecipeIngredient(b.color);
            if (!this.isPlaying()) return;
          }
        }
      } else {
        b.y += 120 * dt;
        if (b.elapsed >= b.flightDuration + SINK_DURATION_SEC) {
          this.fallingBalls.splice(i, 1);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt * 2.2;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y -= 45 * dt;
      p.life -= dt * 1.2;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
      }
    }

    // 완성 요리 트레이가 하단에서 화면 위로 부드럽게 떠오르는 애니메이션
    for (let i = this.servingTrays.length - 1; i >= 0; i--) {
      const tray = this.servingTrays[i];
      tray.elapsed += dt;
      const t = Math.min(1, tray.elapsed / tray.duration);
      // 초반 살짝 머물며 등장한 뒤 부드럽게 화면 상단으로 상승
      const riseProgress = t < 0.14 ? 0 : (t - 0.14) / 0.86;
      const eased = 1 - Math.pow(1 - riseProgress, 2.2);
      tray.y = tray.startY - eased * (tray.startY - 76);
      if (tray.elapsed >= tray.duration) {
        this.servingTrays.splice(i, 1);
      }
    }

    this.emitHudIfChanged();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const scene: RenderScene = {
      themeId: this.themeId,
      canvasHeight: this.canvasHeight,
      grid: this.grid,
      ceilingY: this.ceilingY,
      fallingBalls: this.fallingBalls,
      particles: this.particles,
      shockwaves: this.shockwaves,
      steamPuffs: this.steamPuffs,
      popups: this.popups,
      servingTrays: this.servingTrays,
      currentBall: this.currentBall,
      nextBall: this.nextBall,
      items: [this.items[0], this.items[1]],
      projectile: this.projectile,
      aimAngle: this.aimAngle,
      aimMaxLength: this.getDifficulty().aimMaxLength,
      aimMaxBounces: this.getDifficulty().aimMaxBounces,
      isAiming: this.isAiming,
      feverActive: this.feverTimer > 0,
      shakeTime: this.shakeTime,
      potBounce: this.potBounce,
      potCount: this.potCount,
      elapsedTime: this.elapsedTime,
      highlightedCells: this.highlightedCells,
      recipeNeededColors: this.recipeNeededColors,
      loadPulse: this.loadPulse,
      hintActive: this.hintActive,
      timeLeft: this.timeLeft,
      urgentPulse: this.urgentPulse,
      isPlaying: this.state === 'playing',
      isLastOrder: this.isLastOrderActive(),
      canFuseItems: this.canFuseItems(),
      isDemo: this.isDemo,
      sugarCoatedActive: Boolean(this.currentBall?.sugarCoated),
      shakerSplashActive: Boolean(this.currentBall?.shakerSplash),
    };
    drawGame(ctx, scene);
  }
}
