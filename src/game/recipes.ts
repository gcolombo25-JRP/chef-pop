import type { RecipeDef } from './types';

/**
 * 한식 / 전골 레시피 목록 (총 16종)
 * colorId:
 *   0=고추, 1=두부, 2=오이, 3=배추,
 *   4=가지, 5=당근, 6=새우, 7=버섯
 */
export const RECIPES: readonly RecipeDef[] = [
  // === 1단계: 2재료 빠른 완성 (+1,500점) ===
  {
    id: 'spicy-tofu-pot',
    name: '얼큰 두부전골',
    icon: '🍲',
    tier: 1,
    bonusScore: 1500,
    requirements: [
      { colorId: 0, count: 1 }, // 고추
      { colorId: 1, count: 1 }, // 두부
    ],
  },
  {
    id: 'cabbage-tofu-pot',
    name: '배추 된장전골',
    icon: '🥬',
    tier: 1,
    bonusScore: 1500,
    requirements: [
      { colorId: 3, count: 1 }, // 배추
      { colorId: 1, count: 1 }, // 두부
    ],
  },
  {
    id: 'spicy-cucumber',
    name: '매콤 오이무침',
    icon: '🥒',
    tier: 1,
    bonusScore: 1500,
    requirements: [
      { colorId: 2, count: 1 }, // 오이
      { colorId: 0, count: 1 }, // 고추
    ],
  },
  {
    id: 'spicy-eggplant',
    name: '매콤 가지볶음',
    icon: '🍆',
    tier: 1,
    bonusScore: 1500,
    requirements: [
      { colorId: 4, count: 1 }, // 가지
      { colorId: 0, count: 1 }, // 고추
    ],
  },
  {
    id: 'spicy-shrimp',
    name: '매콤 새우볶음',
    icon: '🍤',
    tier: 1,
    bonusScore: 1500,
    requirements: [
      { colorId: 6, count: 1 }, // 새우
      { colorId: 0, count: 1 }, // 고추
    ],
  },
  {
    id: 'mushroom-tofu-pot',
    name: '버섯 두부전골',
    icon: '🍄',
    tier: 1,
    bonusScore: 1500,
    requirements: [
      { colorId: 7, count: 1 }, // 버섯
      { colorId: 1, count: 1 }, // 두부
    ],
  },
  {
    id: 'cucumber-carrot-salad',
    name: '오이 당근생채',
    icon: '🥕',
    tier: 1,
    bonusScore: 1500,
    requirements: [
      { colorId: 2, count: 1 }, // 오이
      { colorId: 5, count: 1 }, // 당근
    ],
  },

  // === 2단계: 3재료 푸짐한 특선 (+2,200 ~ 2,500점) ===
  {
    id: 'kimchi-tofu-pot',
    name: '김치 두부전골',
    icon: '🥘',
    tier: 2,
    bonusScore: 2200,
    requirements: [
      { colorId: 3, count: 1 }, // 배추
      { colorId: 0, count: 1 }, // 고추
      { colorId: 1, count: 1 }, // 두부
    ],
  },
  {
    id: 'seafood-shrimp-pot',
    name: '해물 새우전골',
    icon: '🦐',
    tier: 2,
    bonusScore: 2300,
    requirements: [
      { colorId: 6, count: 1 }, // 새우
      { colorId: 1, count: 1 }, // 두부
      { colorId: 3, count: 1 }, // 배추
    ],
  },
  {
    id: 'spicy-mushroom-pot',
    name: '얼큰 버섯전골',
    icon: '🫕',
    tier: 2,
    bonusScore: 2300,
    requirements: [
      { colorId: 7, count: 1 }, // 버섯
      { colorId: 0, count: 1 }, // 고추
      { colorId: 3, count: 1 }, // 배추
    ],
  },
  {
    id: 'tricolor-japchae',
    name: '삼색 채소잡채',
    icon: '🥗',
    tier: 2,
    bonusScore: 2200,
    requirements: [
      { colorId: 5, count: 1 }, // 당근
      { colorId: 7, count: 1 }, // 버섯
      { colorId: 2, count: 1 }, // 오이
    ],
  },
  {
    id: 'eggplant-tofu-braise',
    name: '가지 두부조림',
    icon: '🍛',
    tier: 2,
    bonusScore: 2400,
    requirements: [
      { colorId: 4, count: 1 }, // 가지
      { colorId: 1, count: 1 }, // 두부
      { colorId: 0, count: 1 }, // 고추
    ],
  },
  {
    id: 'shrimp-eggplant-stir',
    name: '새우 가지볶음',
    icon: '🍳',
    tier: 2,
    bonusScore: 2500,
    requirements: [
      { colorId: 6, count: 1 }, // 새우
      { colorId: 4, count: 1 }, // 가지
      { colorId: 5, count: 1 }, // 당근
    ],
  },

  // === 3단계: 4재료 궁중 대잔치 (+3,000 ~ 3,500점) ===
  {
    id: 'royal-hotpot',
    name: '궁중 모둠전골',
    icon: '👑',
    tier: 3,
    bonusScore: 3000,
    requirements: [
      { colorId: 3, count: 1 }, // 배추
      { colorId: 0, count: 1 }, // 고추
      { colorId: 1, count: 1 }, // 두부
      { colorId: 7, count: 1 }, // 버섯
    ],
  },
  {
    id: 'deluxe-seafood-pot',
    name: '특선 해물모둠전골',
    icon: '🦞',
    tier: 3,
    bonusScore: 3200,
    requirements: [
      { colorId: 6, count: 1 }, // 새우
      { colorId: 7, count: 1 }, // 버섯
      { colorId: 1, count: 1 }, // 두부
      { colorId: 5, count: 1 }, // 당근
    ],
  },
  {
    id: 'chef-special-feast',
    name: '셰프 스페셜 만찬',
    icon: '🏆',
    tier: 3,
    bonusScore: 3500,
    requirements: [
      { colorId: 6, count: 1 }, // 새우
      { colorId: 3, count: 1 }, // 배추
      { colorId: 4, count: 1 }, // 가지
      { colorId: 2, count: 1 }, // 오이
    ],
  },
];

export function pickNextRecipe(
  completedCount: number,
  lastRecipeId: string | null,
  rng: () => number,
  presentColors?: ReadonlySet<number>,
): RecipeDef {
  const maxTier = completedCount < 2 ? 1 : completedCount < 4 ? 2 : 3;
  const tierPool = RECIPES.filter((r) => {
    if (r.id === lastRecipeId) return false;
    if (completedCount < 2) return r.tier === 1;
    if (completedCount === 2) return r.tier === 2;
    return r.tier <= maxTier;
  });

  const basePool = tierPool.length > 0 ? tierPool : RECIPES;

  // 현재 보드에 모든 재료가 올라와 있는 레시피를 우선 선택
  if (presentColors && presentColors.size > 0) {
    const playable = basePool.filter((r) =>
      r.requirements.every((req) => presentColors.has(req.colorId)),
    );
    if (playable.length > 0) {
      return playable[Math.floor(rng() * playable.length)];
    }
  }

  return basePool[Math.floor(rng() * basePool.length)];
}
