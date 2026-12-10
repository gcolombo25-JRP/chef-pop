/**
 * 시드 기반 난수 생성기 (Mulberry32)
 * 추후 단톡방 공정 대결 등에서 동일 시드 재현 가능
 */
export function createSeededRNG(initialSeed: number): () => number {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeededStreams {
  board: () => number;
  ballQueue: () => number;
  recipes: () => number;
  items: () => number;
  gimmicks: () => number;
  fx: () => number;
}

/**
 * 게임 내 서브시스템별 독립 시드 스트림을 생성해 한 영역의 진행 차가 다른 스트림을 오염시키지 않게 분리
 */
export function createSeededStreams(initialSeed: number): SeededStreams {
  const base = initialSeed >>> 0;
  return {
    board: createSeededRNG((base ^ 0x9e3779b9) >>> 0),
    ballQueue: createSeededRNG((base ^ 0x85ebca6b) >>> 0),
    recipes: createSeededRNG((base ^ 0xc2b2ae35) >>> 0),
    items: createSeededRNG((base ^ 0x27d4eb2f) >>> 0),
    gimmicks: createSeededRNG((base ^ 0x165667b1) >>> 0),
    fx: createSeededRNG((base ^ 0xd3a2646c) >>> 0),
  };
}
