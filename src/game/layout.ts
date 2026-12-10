import {
  ITEM_SLOT_0_X,
  ITEM_SLOT_1_X,
  ITEM_SLOT_RADIUS,
  LAUNCHER_X,
  POT_X,
  SWAP_PREVIEW_X,
} from './constants';

export const MIN_CANVAS_HEIGHT = 520;
export const MAX_CANVAS_HEIGHT = 860;
/** 대결 모드에서 기기 화면비와 무관하게 동일한 데드라인·반사 거리를 보장하는 기준 높이 */
export const BATTLE_CANVAS_HEIGHT = 640;

export function clampViewportHeight(height: number): number {
  return Math.max(MIN_CANVAS_HEIGHT, Math.min(MAX_CANVAS_HEIGHT, Math.round(height)));
}

export interface BoardLayout {
  canvasHeight: number;
  launcherX: number;
  launcherY: number;
  deadlineY: number;
  swapPreviewX: number;
  swapPreviewY: number;
  itemSlot0X: number;
  itemSlot1X: number;
  itemSlotY: number;
  itemSlotRadius: number;
  fusionSlotX: number;
  fusionSlotY: number;
  potX: number;
  potY: number;
  potRimY: number;
}

export function computeBoardLayout(canvasHeight: number): BoardLayout {
  const H = clampViewportHeight(canvasHeight);
  const launcherY = H - 46;
  const swapPreviewY = launcherY + 6; // H - 40
  const potY = H - 34;

  return {
    canvasHeight: H,
    launcherX: LAUNCHER_X,
    launcherY,
    deadlineY: launcherY - 46, // H - 92
    swapPreviewX: SWAP_PREVIEW_X,
    swapPreviewY,
    itemSlot0X: ITEM_SLOT_0_X,
    itemSlot1X: ITEM_SLOT_1_X,
    itemSlotY: swapPreviewY,
    itemSlotRadius: ITEM_SLOT_RADIUS,
    fusionSlotX: Math.round((ITEM_SLOT_0_X + ITEM_SLOT_1_X) / 2),
    fusionSlotY: H - 66,
    potX: POT_X,
    potY,
    potRimY: potY - 22, // H - 56
  };
}
