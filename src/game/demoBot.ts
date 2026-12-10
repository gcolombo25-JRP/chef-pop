import { BUBBLE_RADIUS, CANVAS_WIDTH, LAUNCHER_X } from './constants';
import {
  colsInRow,
  findBestSnapCell,
  getNeighbors,
  getSameColorCluster,
  gridToPixel,
} from './grid';
import { computeBoardLayout } from './layout';
import type { Ball, CellCoord, FunFeatures, Grid, ItemDef, ThemeId } from './types';

export type DemoBotDecision =
  | { type: 'fuse' }
  | { type: 'useItem'; slot: 0 | 1 }
  | { type: 'swap' }
  | { type: 'shoot'; angle: number };

export interface DemoBotInput {
  grid: Grid;
  ceilingY: number;
  canvasHeight: number;
  currentBall: Ball | null;
  nextBall: Ball | null;
  items: readonly [ItemDef | null, ItemDef | null];
  funFeatures: FunFeatures;
  themeId: ThemeId;
  recipeNeededColors: ReadonlySet<number>;
  goldenNextColorId: number | null;
  canFuseItems: boolean;
  canSwap: boolean;
}

interface RayHitResult {
  x: number;
  y: number;
  bounces: number;
}

function traceShot(
  grid: Grid,
  ceilingY: number,
  launcherY: number,
  angle: number,
): RayHitResult {
  let x = LAUNCHER_X;
  let y = launcherY;
  let vx = Math.cos(angle);
  const vy = Math.sin(angle);
  let bounces = 0;
  const step = 8;

  for (let i = 0; i < 240; i++) {
    x += vx * step;
    y += vy * step;
    if (x <= BUBBLE_RADIUS) {
      x = BUBBLE_RADIUS;
      vx = Math.abs(vx);
      bounces++;
    } else if (x >= CANVAS_WIDTH - BUBBLE_RADIUS) {
      x = CANVAS_WIDTH - BUBBLE_RADIUS;
      vx = -Math.abs(vx);
      bounces++;
    }
    if (y <= ceilingY + BUBBLE_RADIUS) {
      return { x, y: ceilingY + BUBBLE_RADIUS, bounces };
    }
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (!grid[r][c]) continue;
        const p = gridToPixel(r, c, ceilingY);
        if (Math.hypot(x - p.x, y - p.y) < BUBBLE_RADIUS * 1.82) {
          return { x, y, bounces };
        }
      }
    }
  }
  return { x, y, bounces };
}

function countFloatingDropsAfterPop(
  grid: Grid,
  poppedSet: Set<string>,
): { dropCount: number; hourglassCount: number } {
  const visited = new Set<string>();
  const queue: CellCoord[] = [];
  if (grid.length > 0) {
    for (let c = 0; c < colsInRow(0); c++) {
      const k = `0,${c}`;
      if (grid[0][c] && !poppedSet.has(k)) {
        visited.add(k);
        queue.push([0, c]);
      }
    }
  }
  let head = 0;
  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (const [nr, nc] of getNeighbors(r, c)) {
      const k = `${nr},${nc}`;
      if (!visited.has(k) && !poppedSet.has(k) && grid[nr]?.[nc]) {
        visited.add(k);
        queue.push([nr, nc]);
      }
    }
  }

  let dropCount = 0;
  let hourglassCount = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      const k = `${r},${c}`;
      if (cell && !poppedSet.has(k) && !visited.has(k)) {
        dropCount++;
        if (cell.special === 'hourglass') {
          hourglassCount++;
        }
      }
    }
  }
  return { dropCount, hourglassCount };
}

function evaluateBallShot(
  input: DemoBotInput,
  ball: Ball,
  launcherY: number,
  deadlineY: number,
): { angle: number; score: number } {
  let bestAngle = -Math.PI / 2;
  let bestScore = -1e9;
  const minMatch = ball.sugarCoated ? 2 : 3;

  for (let i = 0; i <= 40; i++) {
    const angle = -2.8 + (i / 40) * (2.8 - 0.34);
    const hit = traceShot(input.grid, input.ceilingY, launcherY, angle);
    const snap = findBestSnapCell(input.grid, hit.x, hit.y, input.ceilingY);
    if (!snap) continue;

    const [sr, sc] = snap;
    const snapPx = gridToPixel(sr, sc, input.ceilingY);
    let score = 0;

    // 임시 삽입 시뮬레이션
    const cloned = input.grid.map((row) => [...row]);
    while (cloned.length <= sr) {
      cloned.push(new Array(colsInRow(cloned.length)).fill(null));
    }
    cloned[sr][sc] = { color: ball.color };

    if (ball.itemType === 'bomb' || ball.fusionType === 'recipe_bomb') {
      const radius = ball.fusionType === 'recipe_bomb' ? BUBBLE_RADIUS * 2.8 : BUBBLE_RADIUS * 2.65;
      const poppedSet = new Set<string>();
      let recipeHit = 0;
      for (let r = 0; r < cloned.length; r++) {
        for (let c = 0; c < cloned[r].length; c++) {
          const cell = cloned[r][c];
          if (!cell) continue;
          const p = gridToPixel(r, c, input.ceilingY);
          if (Math.hypot(p.x - snapPx.x, p.y - snapPx.y) <= radius) {
            poppedSet.add(`${r},${c}`);
            if (input.recipeNeededColors.has(cell.color)) recipeHit++;
          }
        }
      }
      const { dropCount, hourglassCount } = countFloatingDropsAfterPop(cloned, poppedSet);
      score = poppedSet.size * 10 + dropCount * 22 + hourglassCount * 45 + recipeHit * 14;
    } else if (ball.itemType === 'rainbow') {
      let bestLen = 0;
      for (const [nr, nc] of getNeighbors(sr, sc)) {
        const ncell = cloned[nr]?.[nc];
        if (!ncell) continue;
        const cl = getSameColorCluster(cloned, nr, nc, ncell.color);
        if (cl.length > bestLen) bestLen = cl.length;
      }
      score = 20 + bestLen * 12;
    } else {
      const cluster = getSameColorCluster(cloned, sr, sc, ball.color);
      if (cluster.length >= minMatch) {
        const poppedSet = new Set<string>(cluster.map(([r, c]) => `${r},${c}`));
        const { dropCount, hourglassCount } = countFloatingDropsAfterPop(cloned, poppedSet);
        score = cluster.length * 12 + dropCount * 24 + hourglassCount * 50;
        if (input.recipeNeededColors.has(ball.color)) score += 16;
        if (input.goldenNextColorId === ball.color) score += 15;
        if (input.funFeatures.bankShot && hit.bounces >= 1) score += 14;
      } else {
        // 불발 시 같은 색 인접 여부 & 데드라인 여유 기준 배치
        let sameNeighbor = 0;
        for (const [nr, nc] of getNeighbors(sr, sc)) {
          if (cloned[nr]?.[nc]?.color === ball.color) sameNeighbor++;
        }
        score = sameNeighbor * 4 - Math.max(0, snapPx.y - (deadlineY - 120)) * 0.25;
      }
    }

    if (snapPx.y + BUBBLE_RADIUS >= deadlineY - 10) {
      score -= 120;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }

  return { angle: bestAngle, score: bestScore };
}

export function chooseDemoAction(input: DemoBotInput): DemoBotDecision {
  const layout = computeBoardLayout(input.canvasHeight);

  if (input.canFuseItems && input.funFeatures.itemFusion) {
    return { type: 'fuse' };
  }

  // 위험 줄(8행 이상)이거나 아이템 합체 OFF일 때 슬롯 아이템 적극 활용
  let deepestRow = 0;
  for (let r = 0; r < input.grid.length; r++) {
    if (input.grid[r].some(Boolean)) deepestRow = r;
  }

  const slotToUse: 0 | 1 | null = input.items[0] ? 0 : input.items[1] ? 1 : null;
  if (
    slotToUse !== null &&
    input.currentBall &&
    !input.currentBall.itemType &&
    !input.currentBall.fusionType
  ) {
    const bothFull = Boolean(input.items[0] && input.items[1]);
    if (deepestRow >= 7 || !input.funFeatures.itemFusion || bothFull) {
      return { type: 'useItem', slot: slotToUse };
    }
  }

  if (!input.currentBall) {
    return { type: 'shoot', angle: -Math.PI / 2 };
  }

  const curEval = evaluateBallShot(
    input,
    input.currentBall,
    layout.launcherY,
    layout.deadlineY,
  );

  if (
    input.canSwap &&
    input.nextBall &&
    !input.currentBall.itemType &&
    !input.currentBall.fusionType
  ) {
    const nextEval = evaluateBallShot(
      input,
      input.nextBall,
      layout.launcherY,
      layout.deadlineY,
    );
    if (nextEval.score >= curEval.score + 6) {
      return { type: 'swap' };
    }
  }

  return { type: 'shoot', angle: curEval.angle };
}
