import type {
  BattleSubMode,
  ColorDef,
  DifficultyDef,
  DifficultyId,
  RecipeDef,
  ThemeDef,
  ThemeId,
} from './types';

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  mild: {
    id: 'mild',
    label: '순한맛',
    icon: '🐣',
    description: '재료 5종 · 긴 조준선 · 느린 하강 · 빠른 충전 (1.0배)',
    activeIngredients: 5,
    shotsPerCeilingDrop: 8,
    ceilingDropStep: 18,
    allowHint: true,
    hintMissTrigger: 2,
    hintDroughtSec: 6.0,
    scoreMultiplier: 1.0,
    aimMaxLength: 620,
    aimMaxBounces: 2,
    initialRows: 4,
    clusterRate: 0.48,
    gaugeMax: 9,
  },
  spicy: {
    id: 'spicy',
    label: '진한맛',
    icon: '🍲',
    description: '재료 6종 · 표준 조준선 · 균형 난도 (1.2배)',
    activeIngredients: 6,
    shotsPerCeilingDrop: 6,
    ceilingDropStep: 22,
    allowHint: true,
    hintMissTrigger: 3,
    hintDroughtSec: 7.5,
    scoreMultiplier: 1.2,
    aimMaxLength: 420,
    aimMaxBounces: 1,
    initialRows: 5,
    clusterRate: 0.38,
    gaugeMax: 10,
  },
  buldak: {
    id: 'buldak',
    label: '매운맛',
    icon: '🔥',
    description: '재료 7종 · 짧은 조준선 · 빠른 하강 (1.5배)',
    activeIngredients: 7,
    shotsPerCeilingDrop: 5,
    ceilingDropStep: 26,
    allowHint: true,
    hintMissTrigger: 4,
    hintDroughtSec: 9.0,
    scoreMultiplier: 1.5,
    aimMaxLength: 300,
    aimMaxBounces: 1,
    initialRows: 5,
    clusterRate: 0.3,
    gaugeMax: 11,
  },
  hell: {
    id: 'hell',
    label: '쓴 맛',
    icon: '💀',
    description: '재료 8종 · 무반사 직선 조준 · 초고속 압박 (2.0배)',
    activeIngredients: 8,
    shotsPerCeilingDrop: 4,
    ceilingDropStep: 30,
    allowHint: false,
    hintMissTrigger: 999,
    hintDroughtSec: 999,
    scoreMultiplier: 2.0,
    aimMaxLength: 200,
    aimMaxBounces: 0,
    initialRows: 6,
    clusterRate: 0.22,
    gaugeMax: 12,
  },
};

export const DIFFICULTY_LIST: readonly DifficultyDef[] = [
  DIFFICULTIES.mild,
  DIFFICULTIES.spicy,
  DIFFICULTIES.buldak,
  DIFFICULTIES.hell,
];

export const BATTLE_SUB_MODES: readonly { id: BattleSubMode; icon: string; label: string }[] = [
  { id: '1v1', icon: '👤', label: '개인전' },
  { id: '2v2', icon: '⚔️', label: '2:2 대전' },
  { id: '3v3', icon: '⚔️', label: '3:3 대전' },
  { id: 'coop', icon: '🤝', label: '협동전' },
];

// ==========================================
// 테마 1: 🍳 밥반찬 (한식 · 전골)
// ==========================================
const BANCHAN_COLORS: readonly ColorDef[] = [
  { id: 0, fill: '#ff3b5c', glow: '#ff8ca0', ingredient: 'chili', name: '고추' },
  { id: 1, fill: '#f8f9fa', glow: '#ffffff', ingredient: 'tofu', name: '두부' },
  { id: 2, fill: '#00e676', glow: '#8cffc7', ingredient: 'cucumber', name: '오이' },
  { id: 3, fill: '#ffd43b', glow: '#ffec85', ingredient: 'cabbage', name: '배추' },
  { id: 4, fill: '#b537ff', glow: '#dda0ff', ingredient: 'eggplant', name: '가지' },
  { id: 5, fill: '#ff7b1c', glow: '#ffb978', ingredient: 'carrot', name: '당근' },
  { id: 6, fill: '#ff66c4', glow: '#ffb8e4', ingredient: 'shrimp', name: '새우' },
  { id: 7, fill: '#d6934c', glow: '#f3cb99', ingredient: 'mushroom', name: '버섯' },
];

const BANCHAN_RECIPES: readonly RecipeDef[] = [
  { id: 'spicy-tofu-pot', name: '얼큰 두부전골', icon: '🍲', tier: 1, bonusScore: 1500, requirements: [{ colorId: 0, count: 1 }, { colorId: 1, count: 1 }] },
  { id: 'cabbage-tofu-pot', name: '배추 된장전골', icon: '🥬', tier: 1, bonusScore: 1500, requirements: [{ colorId: 3, count: 1 }, { colorId: 1, count: 1 }] },
  { id: 'spicy-cucumber', name: '매콤 오이무침', icon: '🥒', tier: 1, bonusScore: 1500, requirements: [{ colorId: 2, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'spicy-eggplant', name: '매콤 가지볶음', icon: '🍆', tier: 1, bonusScore: 1500, requirements: [{ colorId: 4, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'cucumber-carrot-salad', name: '오이 당근생채', icon: '🥕', tier: 1, bonusScore: 1500, requirements: [{ colorId: 2, count: 1 }, { colorId: 5, count: 1 }] },
  { id: 'spicy-shrimp', name: '매콤 새우볶음', icon: '🍤', tier: 1, bonusScore: 1500, requirements: [{ colorId: 6, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'mushroom-tofu-pot', name: '버섯 두부전골', icon: '🍄', tier: 1, bonusScore: 1500, requirements: [{ colorId: 7, count: 1 }, { colorId: 1, count: 1 }] },
  { id: 'kimchi-tofu-pot', name: '김치 두부전골', icon: '🥘', tier: 2, bonusScore: 2200, requirements: [{ colorId: 3, count: 1 }, { colorId: 0, count: 1 }, { colorId: 1, count: 1 }] },
  { id: 'five-veggie-pot', name: '오색 채소전골', icon: '🫕', tier: 2, bonusScore: 2200, requirements: [{ colorId: 3, count: 1 }, { colorId: 2, count: 1 }, { colorId: 4, count: 1 }] },
  { id: 'eggplant-tofu-braise', name: '가지 두부조림', icon: '🍛', tier: 2, bonusScore: 2400, requirements: [{ colorId: 4, count: 1 }, { colorId: 1, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'seafood-shrimp-pot', name: '해물 새우전골', icon: '🦐', tier: 2, bonusScore: 2300, requirements: [{ colorId: 6, count: 1 }, { colorId: 1, count: 1 }, { colorId: 3, count: 1 }] },
  { id: 'spicy-mushroom-pot', name: '얼큰 버섯전골', icon: '🍄', tier: 2, bonusScore: 2300, requirements: [{ colorId: 7, count: 1 }, { colorId: 0, count: 1 }, { colorId: 3, count: 1 }] },
  { id: 'tricolor-japchae', name: '삼색 채소잡채', icon: '🥗', tier: 2, bonusScore: 2200, requirements: [{ colorId: 5, count: 1 }, { colorId: 7, count: 1 }, { colorId: 2, count: 1 }] },
  { id: 'shrimp-eggplant-stir', name: '새우 가지볶음', icon: '🍳', tier: 2, bonusScore: 2500, requirements: [{ colorId: 6, count: 1 }, { colorId: 4, count: 1 }, { colorId: 5, count: 1 }] },
  { id: 'royal-hotpot', name: '궁중 모둠전골', icon: '👑', tier: 3, bonusScore: 3000, requirements: [{ colorId: 3, count: 1 }, { colorId: 0, count: 1 }, { colorId: 1, count: 1 }, { colorId: 2, count: 1 }] },
  { id: 'deluxe-seafood-pot', name: '특선 해물모둠전골', icon: '🦞', tier: 3, bonusScore: 3200, requirements: [{ colorId: 6, count: 1 }, { colorId: 7, count: 1 }, { colorId: 1, count: 1 }, { colorId: 5, count: 1 }] },
  { id: 'chef-special-feast', name: '셰프 스페셜 만찬', icon: '🏆', tier: 3, bonusScore: 3500, requirements: [{ colorId: 6, count: 1 }, { colorId: 3, count: 1 }, { colorId: 4, count: 1 }, { colorId: 2, count: 1 }] },
];

// ==========================================
// 테마 2: 🍡 탕후루 (과일 · 견과 · 라쓰 설탕코팅)
// ==========================================
const TANGHULU_COLORS: readonly ColorDef[] = [
  { id: 0, fill: '#ff3b5c', glow: '#ff94a8', ingredient: 'strawberry', name: '딸기' },
  { id: 1, fill: '#38b6ff', glow: '#9ee0ff', ingredient: 'blueberry', name: '블루베리' },
  { id: 2, fill: '#2ee86c', glow: '#a3ffbe', ingredient: 'shinemuscat', name: '샤인머스캣' },
  { id: 3, fill: '#ffd43b', glow: '#fff099', ingredient: 'tangerine', name: '귤' },
  { id: 4, fill: '#b537ff', glow: '#e0a8ff', ingredient: 'grape', name: '포도' },
  { id: 5, fill: '#00c9a7', glow: '#7efce6', ingredient: 'pineapple', name: '파인애플' },
  { id: 6, fill: '#f06595', glow: '#ffadd2', ingredient: 'cherry', name: '체리' },
  { id: 7, fill: '#d99a52', glow: '#f5cfa0', ingredient: 'peanut', name: '땅콩' },
];

const TANGHULU_RECIPES: readonly RecipeDef[] = [
  // 2색 탕후루 (+1,500)
  { id: 'th-berry-grape', name: '딸기 포도 탕후루', icon: '🍓', tier: 1, bonusScore: 1500, requirements: [{ colorId: 0, count: 1 }, { colorId: 4, count: 1 }] },
  { id: 'th-shine-tangerine', name: '샤인 귤 탕후루', icon: '🍊', tier: 1, bonusScore: 1500, requirements: [{ colorId: 2, count: 1 }, { colorId: 3, count: 1 }] },
  { id: 'th-double-berry', name: '블루베리 딸기 탕후루', icon: '🫐', tier: 1, bonusScore: 1500, requirements: [{ colorId: 1, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'th-grape-shine', name: '청포도 적포도 탕후루', icon: '🍇', tier: 1, bonusScore: 1500, requirements: [{ colorId: 4, count: 1 }, { colorId: 2, count: 1 }] },
  { id: 'th-pine-tangerine', name: '파인애플 귤 탕후루', icon: '🍍', tier: 1, bonusScore: 1500, requirements: [{ colorId: 5, count: 1 }, { colorId: 3, count: 1 }] },
  { id: 'th-cherry-berry', name: '체리 딸기 탕후루', icon: '🍒', tier: 1, bonusScore: 1500, requirements: [{ colorId: 6, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'th-peanut-candy', name: '땅콩 설탕코팅 탕후루', icon: '🥜', tier: 1, bonusScore: 1500, requirements: [{ colorId: 7, count: 1 }, { colorId: 3, count: 1 }] },
  // 3색 탕후루 (+2,200~2,500)
  { id: 'th-3color-classic', name: '3색 클래식 탕후루', icon: '🍡', tier: 2, bonusScore: 2200, requirements: [{ colorId: 0, count: 1 }, { colorId: 4, count: 1 }, { colorId: 3, count: 1 }] },
  { id: 'th-3color-shineberry', name: '3색 샤인베리 탕후루', icon: '💚', tier: 2, bonusScore: 2200, requirements: [{ colorId: 2, count: 1 }, { colorId: 1, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'th-3color-tropical', name: '3색 트로피컬 탕후루', icon: '🍍', tier: 2, bonusScore: 2300, requirements: [{ colorId: 5, count: 1 }, { colorId: 3, count: 1 }, { colorId: 2, count: 1 }] },
  { id: 'th-3color-rass', name: '3색 라쓰 실탕후루', icon: '✨', tier: 2, bonusScore: 2400, requirements: [{ colorId: 0, count: 1 }, { colorId: 4, count: 1 }, { colorId: 5, count: 1 }] },
  { id: 'th-3color-berrymix', name: '3색 베리믹스 탕후루', icon: '🍒', tier: 2, bonusScore: 2400, requirements: [{ colorId: 0, count: 1 }, { colorId: 1, count: 1 }, { colorId: 6, count: 1 }] },
  { id: 'th-3color-nutty', name: '3색 고소달콤 탕후루', icon: '🥜', tier: 2, bonusScore: 2500, requirements: [{ colorId: 7, count: 1 }, { colorId: 4, count: 1 }, { colorId: 6, count: 1 }] },
  // 4색 탕후루 (+3,000~3,500)
  { id: 'th-4color-rainbow', name: '4색 무지개 탕후루', icon: '🌈', tier: 3, bonusScore: 3000, requirements: [{ colorId: 0, count: 1 }, { colorId: 3, count: 1 }, { colorId: 2, count: 1 }, { colorId: 4, count: 1 }] },
  { id: 'th-4color-royal', name: '4색 왕실 탕후루', icon: '👑', tier: 3, bonusScore: 3200, requirements: [{ colorId: 0, count: 1 }, { colorId: 1, count: 1 }, { colorId: 2, count: 1 }, { colorId: 6, count: 1 }] },
  { id: 'th-4color-master', name: '4색 마스터 라쓰탕후루', icon: '🏆', tier: 3, bonusScore: 3500, requirements: [{ colorId: 0, count: 1 }, { colorId: 5, count: 1 }, { colorId: 6, count: 1 }, { colorId: 7, count: 1 }] },
];

// ==========================================
// 테마 3: ⚡ 칵테일 (6대 기주 + 시럽/토닉)
// ==========================================
const COCKTAIL_COLORS: readonly ColorDef[] = [
  { id: 0, fill: '#ff3b5c', glow: '#ff8fa3', ingredient: 'tequila', name: '테킬라' },
  { id: 1, fill: '#38e8ff', glow: '#b0f7ff', ingredient: 'vodka', name: '보드카' },
  { id: 2, fill: '#00e676', glow: '#8cffc7', ingredient: 'gin', name: '진' },
  { id: 3, fill: '#ffd43b', glow: '#ffec94', ingredient: 'whisky', name: '위스키' },
  { id: 4, fill: '#b537ff', glow: '#e0a8ff', ingredient: 'brandy', name: '브랜디' },
  { id: 5, fill: '#ff7b1c', glow: '#ffc085', ingredient: 'rum', name: '럼' },
  { id: 6, fill: '#ff55b8', glow: '#ffb3df', ingredient: 'berrysyrup', name: '베리시럽' },
  { id: 7, fill: '#d6934c', glow: '#f3cb99', ingredient: 'tonic', name: '진저토닉' },
];

const COCKTAIL_RECIPES: readonly RecipeDef[] = [
  // 클래식 2재료 칵테일 (+1,500)
  { id: 'ck-martini', name: '마티니', icon: '🍸', tier: 1, bonusScore: 1500, requirements: [{ colorId: 2, count: 1 }, { colorId: 1, count: 1 }] },
  { id: 'ck-margarita', name: '마가리타', icon: '🌵', tier: 1, bonusScore: 1500, requirements: [{ colorId: 0, count: 1 }, { colorId: 1, count: 1 }] },
  { id: 'ck-whisky-sour', name: '위스키 사워', icon: '🥃', tier: 1, bonusScore: 1500, requirements: [{ colorId: 3, count: 1 }, { colorId: 2, count: 1 }] },
  { id: 'ck-manhattan', name: '맨해튼', icon: '🍷', tier: 1, bonusScore: 1500, requirements: [{ colorId: 3, count: 1 }, { colorId: 4, count: 1 }] },
  { id: 'ck-negroni', name: '네그로니', icon: '🍊', tier: 1, bonusScore: 1500, requirements: [{ colorId: 2, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'ck-mojito', name: '모히토', icon: '🌿', tier: 1, bonusScore: 1500, requirements: [{ colorId: 5, count: 1 }, { colorId: 2, count: 1 }] },
  { id: 'ck-cosmopolitan', name: '코스모폴리탄', icon: '🩷', tier: 1, bonusScore: 1500, requirements: [{ colorId: 1, count: 1 }, { colorId: 6, count: 1 }] },
  { id: 'ck-gin-tonic', name: '진토닉', icon: '🥂', tier: 1, bonusScore: 1500, requirements: [{ colorId: 2, count: 1 }, { colorId: 7, count: 1 }] },
  { id: 'ck-moscow-mule', name: '모스코 뮬', icon: '🍺', tier: 1, bonusScore: 1500, requirements: [{ colorId: 1, count: 1 }, { colorId: 7, count: 1 }] },
  // 3재료 시그니처 (+2,200~2,500)
  { id: 'ck-daiquiri', name: '다이키리', icon: '🍹', tier: 2, bonusScore: 2200, requirements: [{ colorId: 5, count: 1 }, { colorId: 1, count: 1 }, { colorId: 2, count: 1 }] },
  { id: 'ck-pina-colada', name: '피냐 콜라다', icon: '🥥', tier: 2, bonusScore: 2200, requirements: [{ colorId: 5, count: 1 }, { colorId: 3, count: 1 }, { colorId: 1, count: 1 }] },
  { id: 'ck-sidecar', name: '사이드카', icon: '🏎️', tier: 2, bonusScore: 2300, requirements: [{ colorId: 4, count: 1 }, { colorId: 5, count: 1 }, { colorId: 3, count: 1 }] },
  { id: 'ck-tequila-sunrise', name: '데킬라 선라이즈', icon: '🌅', tier: 2, bonusScore: 2300, requirements: [{ colorId: 0, count: 1 }, { colorId: 5, count: 1 }, { colorId: 6, count: 1 }] },
  { id: 'ck-brandy-alexander', name: '브랜디 알렉산더', icon: '🍫', tier: 2, bonusScore: 2400, requirements: [{ colorId: 4, count: 1 }, { colorId: 6, count: 1 }, { colorId: 3, count: 1 }] },
  { id: 'ck-bloody-mary', name: '블러디 메리', icon: '🍅', tier: 2, bonusScore: 2400, requirements: [{ colorId: 1, count: 1 }, { colorId: 0, count: 1 }, { colorId: 7, count: 1 }] },
  { id: 'ck-tom-collins', name: '톰 콜린스', icon: '🍋', tier: 2, bonusScore: 2400, requirements: [{ colorId: 2, count: 1 }, { colorId: 1, count: 1 }, { colorId: 7, count: 1 }] },
  { id: 'ck-old-fashioned', name: '올드 패션드', icon: '🥃', tier: 2, bonusScore: 2500, requirements: [{ colorId: 3, count: 1 }, { colorId: 4, count: 1 }, { colorId: 7, count: 1 }] },
  // 4재료 마스터 (+3,000~3,500)
  { id: 'ck-bartender-royal', name: '바텐더 로열 믹스', icon: '👑', tier: 3, bonusScore: 3000, requirements: [{ colorId: 2, count: 1 }, { colorId: 1, count: 1 }, { colorId: 3, count: 1 }, { colorId: 0, count: 1 }] },
  { id: 'ck-neon-special', name: '네온 스페셜 칵테일', icon: '⚡', tier: 3, bonusScore: 3500, requirements: [{ colorId: 5, count: 1 }, { colorId: 2, count: 1 }, { colorId: 6, count: 1 }, { colorId: 7, count: 1 }] },
];

export const THEMES: Record<ThemeId, ThemeDef> = {
  banchan: {
    id: 'banchan',
    label: '밥반찬',
    icon: '🍳',
    subtitle: '한식·전골 재료를 냄비에 모아 푸짐한 요리를 완성하세요!',
    vesselLabel: 'POT',
    vesselIcon: '🍲',
    completeVerb: '완성!',
    colors: BANCHAN_COLORS,
    recipes: BANCHAN_RECIPES,
  },
  tanghulu: {
    id: 'tanghulu',
    label: '탕후루',
    icon: '🍡',
    subtitle: '과일·견과를 설탕 시럽 솥에 모아 3색·4색 탕후루를 완성하세요!',
    vesselLabel: 'SYRUP',
    vesselIcon: '🍡',
    completeVerb: '완성!',
    colors: TANGHULU_COLORS,
    recipes: TANGHULU_RECIPES,
  },
  cocktail: {
    id: 'cocktail',
    label: '칵테일',
    icon: '⚡',
    subtitle: '6대 기주와 믹서를 셰이커에 모아 클래식 칵테일을 완성하세요!',
    vesselLabel: 'BAR',
    vesselIcon: '🍸',
    completeVerb: '완성!',
    colors: COCKTAIL_COLORS,
    recipes: COCKTAIL_RECIPES,
  },
};

export const THEME_LIST: readonly ThemeDef[] = [
  THEMES.banchan,
  THEMES.tanghulu,
  THEMES.cocktail,
];

export const DEFAULT_EXPECTED_AVG_BY_DIFF: Record<DifficultyId, number> = {
  mild: 16000,
  spicy: 19500,
  buldak: 21500,
  hell: 24000,
};

/**
 * 1판 평균 점수의 110% 기준으로 상황(모드·식성)에 맞는 목표 점수 자동 산출
 */
export function computeAutoTargetScore(
  difficultyId: DifficultyId,
  battleSubMode: BattleSubMode,
  dbAvgScore?: number | null,
): number {
  const baseAvg =
    dbAvgScore && dbAvgScore >= 3000 ? dbAvgScore : DEFAULT_EXPECTED_AVG_BY_DIFF[difficultyId];
  const raw =
    battleSubMode === 'coop' ? baseAvg * 1.1 * 3 : baseAvg * 1.1;
  return Math.round(raw / 100) * 100;
}

export function getActiveColors(themeId: ThemeId, difficultyId: DifficultyId): readonly ColorDef[] {
  const count = DIFFICULTIES[difficultyId].activeIngredients;
  return THEMES[themeId].colors.slice(0, count);
}

export function getAvailableRecipes(
  themeId: ThemeId,
  difficultyId: DifficultyId,
): readonly RecipeDef[] {
  const maxColorId = DIFFICULTIES[difficultyId].activeIngredients - 1;
  return THEMES[themeId].recipes.filter((r) =>
    r.requirements.every((req) => req.colorId <= maxColorId),
  );
}

export function pickNextRecipeForTheme(
  themeId: ThemeId,
  difficultyId: DifficultyId,
  completedCount: number,
  lastRecipeId: string | null,
  rng: () => number,
  presentColors?: ReadonlySet<number>,
): RecipeDef {
  const available = getAvailableRecipes(themeId, difficultyId);
  const maxTier = completedCount < 2 ? 1 : completedCount < 4 ? 2 : 3;

  const tierPool = available.filter((r) => {
    if (r.id === lastRecipeId) return false;
    if (completedCount < 2) return r.tier === 1;
    if (completedCount === 2) return r.tier === 2;
    return r.tier <= maxTier;
  });

  const basePool = tierPool.length > 0 ? tierPool : available;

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
