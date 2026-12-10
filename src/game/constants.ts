import type { ItemDef } from './types';

export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 600;
export const BUBBLE_RADIUS = 25; // 8 columns = 16 * R = 400
export const ROW_HEIGHT = BUBBLE_RADIUS * Math.sqrt(3);

export const LAUNCHER_X = CANVAS_WIDTH / 2;

// 왼쪽 스왑(대기) 볼 + 골프공 자동 배출기 스타일 아이템 슬롯 배치
export const SWAP_PREVIEW_X = 40;
export const ITEM_SLOT_0_X = 94;
export const ITEM_SLOT_1_X = 136;
export const ITEM_SLOT_RADIUS = 19;

// 하단 냄비 (Simmering Pot) 배치
export const POT_X = CANVAS_WIDTH - 72; // 328
export const POT_WIDTH = 104;
export const POT_HEIGHT = 50;
export const POT_GRAVITY = 1400;

export const MAX_GRID_ROWS = 16;
export const ALL_CLEAR_RESPAWN_ROWS = 4;

export const GAME_DURATION_SEC = 90;
export const URGENT_TIME_SEC = 20;
export const CRITICAL_TIME_SEC = 10;
export const HINT_SCORE_MULTIPLIER = 0.6;
export const RECIPE_COMPLETE_BONUS_RATE = 0.5;
export const TARGET_MOCK_SCORE = 15000;
export const FEVER_DURATION_SEC = 8.0;
export const FEVER_COMBO_TRIGGER = 4;
export const PROJECTILE_SPEED = 980;
export const PROJECTILE_SUBSTEPS = 4;
export const MASS_DROP_BONUS_THRESHOLD = 8;
export const MASS_DROP_TIME_BONUS_SEC = 3;

export const BEST_SCORE_STORAGE_KEY = 'snappop_best';

export const ITEM_TYPES: readonly ItemDef[] = [
  { type: 'bomb', icon: '💣', label: '폭탄' },
  { type: 'rainbow', icon: '🌈', label: '무지개' },
  { type: 'laser', icon: '⚡', label: '레이저' },
];
