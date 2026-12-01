import type { ColorDef, ItemDef } from './types';

export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 600;
export const BUBBLE_RADIUS = 25; // 8 columns = 16 * R = 400
export const ROW_HEIGHT = BUBBLE_RADIUS * Math.sqrt(3);

export const LAUNCHER_X = CANVAS_WIDTH / 2;
export const LAUNCHER_Y = CANVAS_HEIGHT - 46;
export const DEADLINE_Y = LAUNCHER_Y - 46;

// 왼쪽 스왑(대기) 볼 + 골프공 자동 배출기 스타일 아이템 슬롯 배치
export const SWAP_PREVIEW_X = 40;
export const SWAP_PREVIEW_Y = LAUNCHER_Y + 4;
export const ITEM_SLOT_0_X = 94;
export const ITEM_SLOT_1_X = 136;
export const ITEM_SLOT_RADIUS = 19;

// 하단 냄비 (Simmering Pot) 배치
export const POT_X = CANVAS_WIDTH - 72; // 328
export const POT_Y = CANVAS_HEIGHT - 34; // 566
export const POT_WIDTH = 104;
export const POT_HEIGHT = 50;
export const POT_RIM_Y = POT_Y - 22; // 544
export const POT_GRAVITY = 1400;

export const MAX_GRID_ROWS = 16;
export const INITIAL_ROWS = 5;
export const ALL_CLEAR_RESPAWN_ROWS = 4;

export const GAME_DURATION_SEC = 90;
export const URGENT_TIME_SEC = 20;
export const CRITICAL_TIME_SEC = 10;
export const HINT_MISS_STREAK_TRIGGER = 3;
export const HINT_DROUGHT_SEC_TRIGGER = 7.5;
export const HINT_SCORE_MULTIPLIER = 0.6;
export const RECIPE_COMPLETE_BONUS_RATE = 0.5;
export const TARGET_MOCK_SCORE = 15000;
export const GAUGE_MAX = 15;
export const FEVER_DURATION_SEC = 8.0;
export const FEVER_COMBO_TRIGGER = 4;
export const SHOTS_PER_CEILING_DROP = 6;
export const CEILING_DROP_STEP = 22;
export const PROJECTILE_SPEED = 980;
export const PROJECTILE_SUBSTEPS = 4;
export const MASS_DROP_BONUS_THRESHOLD = 8;
export const MASS_DROP_TIME_BONUS_SEC = 3;

export const BEST_SCORE_STORAGE_KEY = 'snappop_best';

export const COLORS: readonly ColorDef[] = [
  { id: 0, fill: '#ff3b5c', glow: '#ff8ca0', ingredient: 'chili', name: '고추' },
  { id: 1, fill: '#38e8ff', glow: '#a8f6ff', ingredient: 'tofu', name: '두부' },
  { id: 2, fill: '#00e676', glow: '#8cffc7', ingredient: 'cucumber', name: '오이' },
  { id: 3, fill: '#ffd43b', glow: '#ffec85', ingredient: 'cabbage', name: '배추' },
  { id: 4, fill: '#b537ff', glow: '#dda0ff', ingredient: 'eggplant', name: '가지' },
  { id: 5, fill: '#ff7b1c', glow: '#ffb978', ingredient: 'carrot', name: '당근' },
  { id: 6, fill: '#ff66c4', glow: '#ffb8e4', ingredient: 'shrimp', name: '새우' },
  { id: 7, fill: '#d6934c', glow: '#f3cb99', ingredient: 'mushroom', name: '버섯' },
];

export const ITEM_TYPES: readonly ItemDef[] = [
  { type: 'bomb', icon: '💣', label: '폭탄' },
  { type: 'rainbow', icon: '🌈', label: '무지개' },
  { type: 'laser', icon: '⚡', label: '레이저' },
];
