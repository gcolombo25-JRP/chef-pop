import { BUBBLE_RADIUS, MAX_GRID_ROWS, ROW_HEIGHT } from './constants';
import type { CellCoord, Grid, Point } from './types';

const EVEN_ROW_OFFSETS: readonly CellCoord[] = [
  [0, -1],
  [0, 1],
  [-1, -1],
  [-1, 0],
  [1, -1],
  [1, 0],
];

const ODD_ROW_OFFSETS: readonly CellCoord[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [-1, 1],
  [1, 0],
  [1, 1],
];

export function colsInRow(r: number): number {
  return r % 2 === 0 ? 8 : 7;
}

export function gridToPixel(r: number, c: number, ceilingY: number): Point {
  const offsetX = r % 2 === 1 ? BUBBLE_RADIUS : 0;
  const x = BUBBLE_RADIUS + c * (BUBBLE_RADIUS * 2) + offsetX;
  const y = ceilingY + BUBBLE_RADIUS + r * ROW_HEIGHT;
  return { x, y };
}

export function getNeighbors(r: number, c: number): CellCoord[] {
  const offsets = r % 2 === 0 ? EVEN_ROW_OFFSETS : ODD_ROW_OFFSETS;
  const list: CellCoord[] = [];
  for (const [dr, dc] of offsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < MAX_GRID_ROWS && nc >= 0 && nc < colsInRow(nr)) {
      list.push([nr, nc]);
    }
  }
  return list;
}

export function ensureRow(grid: Grid, r: number): void {
  while (grid.length <= r) {
    const idx = grid.length;
    grid.push(new Array(colsInRow(idx)).fill(null));
  }
}

export function pickActiveColor(grid: Grid, rng: () => number, activeColorCount = 8): number {
  const present = new Set<number>();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      if (cell) present.add(cell.color);
    }
  }
  const pool =
    present.size > 0
      ? Array.from(present)
      : Array.from({ length: activeColorCount }, (_, idx) => idx);
  return pool[Math.floor(rng() * pool.length)];
}

export function findBestSnapCell(
  grid: Grid,
  px: number,
  py: number,
  ceilingY: number,
): CellCoord | null {
  let best: CellCoord | null = null;
  let bestDist = Infinity;
  const maxRow = Math.min(MAX_GRID_ROWS, grid.length + 1);

  for (let r = 0; r < maxRow; r++) {
    const cols = colsInRow(r);
    for (let c = 0; c < cols; c++) {
      if (grid[r]?.[c]) continue;
      let hasAnchor = r === 0;
      if (!hasAnchor) {
        for (const [nr, nc] of getNeighbors(r, c)) {
          if (grid[nr]?.[nc]) {
            hasAnchor = true;
            break;
          }
        }
      }
      if (!hasAnchor) continue;

      const { x, y } = gridToPixel(r, c, ceilingY);
      const dist = Math.hypot(px - x, py - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = [r, c];
      }
    }
  }
  if (!best || bestDist > BUBBLE_RADIUS * 3.2) {
    return null;
  }
  return best;
}

export function getSameColorCluster(
  grid: Grid,
  startR: number,
  startC: number,
  targetColor: number,
): CellCoord[] {
  const visited = new Set<string>([`${startR},${startC}`]);
  const queue: CellCoord[] = [[startR, startC]];
  const cluster: CellCoord[] = [[startR, startC]];

  let head = 0;
  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (const [nr, nc] of getNeighbors(r, c)) {
      const key = `${nr},${nc}`;
      if (!visited.has(key) && grid[nr]?.[nc]?.color === targetColor) {
        visited.add(key);
        queue.push([nr, nc]);
        cluster.push([nr, nc]);
      }
    }
  }
  return cluster;
}

export function findConnectedToCeiling(grid: Grid): Set<string> {
  const visited = new Set<string>();
  const queue: CellCoord[] = [];

  if (grid.length > 0) {
    for (let c = 0; c < colsInRow(0); c++) {
      if (grid[0][c]) {
        const key = `0,${c}`;
        visited.add(key);
        queue.push([0, c]);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (const [nr, nc] of getNeighbors(r, c)) {
      const key = `${nr},${nc}`;
      if (!visited.has(key) && grid[nr]?.[nc]) {
        visited.add(key);
        queue.push([nr, nc]);
      }
    }
  }

  return visited;
}

/**
 * 그리드 내에서 같은 색(또는 무지개 탄환 시 모든 색)으로 minSize개 이상 연결된 클러스터 셀 키 집합을 반환한다.
 */
export function findMatchingClustersOfAtLeast(
  grid: Grid,
  targetColor: number | null,
  minSize = 2,
): Set<string> {
  const checked = new Set<string>();
  const highlighted = new Set<string>();

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      if (!cell) continue;
      if (targetColor !== null && cell.color !== targetColor) continue;

      const key = `${r},${c}`;
      if (checked.has(key)) continue;

      const cluster = getSameColorCluster(grid, r, c, cell.color);
      for (const [cr, cc] of cluster) {
        checked.add(`${cr},${cc}`);
      }

      if (cluster.length >= minSize) {
        for (const [cr, cc] of cluster) {
          highlighted.add(`${cr},${cc}`);
        }
      }
    }
  }

  return highlighted;
}
