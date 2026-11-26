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
