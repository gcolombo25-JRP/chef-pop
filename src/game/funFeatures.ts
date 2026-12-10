import type {
  ChefTitle,
  EndReasonCode,
  FunFeatureId,
  FunFeatures,
  GameStats,
  ScoreBreakdown,
} from './types';

export const FUN_FEATURES_STORAGE_KEY = 'chef_pop_fun_features';

export const DEFAULT_FUN_FEATURES: FunFeatures = {
  bankShot: false,
  lastOrder: false,
  goldenOrder: false,
  themeGimmick: false,
  vipOrder: false,
  itemFusion: false,
  hourglass: false,
  ghostPace: false,
};

export interface FunFeatureMeta {
  id: FunFeatureId;
  icon: string;
  label: string;
  shortDesc: string;
  bit: number;
}

export const FUN_FEATURE_LIST: readonly FunFeatureMeta[] = [
  {
    id: 'bankShot',
    icon: '🎱',
    label: '뱅크샷·기사회생',
    shortDesc: '벽 반사 명중 ×1.5 · 위기 탈출 +500 · 타격감',
    bit: 1 << 0,
  },
  {
    id: 'lastOrder',
    icon: '🔔',
    label: '라스트 오더 15초',
    shortDesc: '막판 15초 탄속 1.25배 · 팝/콤보 1.5배',
    bit: 1 << 1,
  },
  {
    id: 'goldenOrder',
    icon: '✨',
    label: '황금 순서·원샷',
    shortDesc: '순서대로 완성 +30% · 동시 투입 +600',
    bit: 1 << 2,
  },
  {
    id: 'themeGimmick',
    icon: '🔥',
    label: '테마 고유 기믹',
    shortDesc: '전골 천장상승 / 탕후루 2매치 / 칵테일 스플래시',
    bit: 1 << 3,
  },
  {
    id: 'vipOrder',
    icon: '👑',
    label: 'VIP 급행 주문',
    shortDesc: '3요리마다 15초 특별주문 (보상 2배 +3초)',
    bit: 1 << 4,
  },
  {
    id: 'itemFusion',
    icon: '🧪',
    label: '아이템 합체 퓨전',
    shortDesc: '슬롯 2개 결합 → 메가 퓨전 탄환',
    bit: 1 << 5,
  },
  {
    id: 'hourglass',
    icon: '⏱️',
    label: '모래시계 버블',
    shortDesc: '윗줄 끊어 낙하 시 +3초 · +400점',
    bit: 1 << 6,
  },
  {
    id: 'ghostPace',
    icon: '🏃',
    label: '고스트 페이스',
    shortDesc: '대결 중 15초 구간별 실시간 격차 비교',
    bit: 1 << 7,
  },
];

export function createAllFunFeatures(enabled: boolean): FunFeatures {
  return {
    bankShot: enabled,
    lastOrder: enabled,
    goldenOrder: enabled,
    themeGimmick: enabled,
    vipOrder: enabled,
    itemFusion: enabled,
    hourglass: enabled,
    ghostPace: enabled,
  };
}

export function countActiveFunFeatures(features?: Partial<FunFeatures> | null): number {
  if (!features) return 0;
  let count = 0;
  for (const item of FUN_FEATURE_LIST) {
    if (features[item.id]) count++;
  }
  return count;
}

export function encodeFunFeaturesBitmask(features?: Partial<FunFeatures> | null): number {
  if (!features) return 0;
  let mask = 0;
  for (const item of FUN_FEATURE_LIST) {
    if (features[item.id]) mask |= item.bit;
  }
  return mask;
}

export function decodeFunFeaturesBitmask(mask: number): FunFeatures {
  const out: FunFeatures = { ...DEFAULT_FUN_FEATURES };
  if (!Number.isFinite(mask) || mask <= 0) return out;
  for (const item of FUN_FEATURE_LIST) {
    if ((mask & item.bit) !== 0) {
      out[item.id] = true;
    }
  }
  return out;
}

export function loadSavedFunFeatures(): FunFeatures {
  try {
    const raw = window.localStorage.getItem(FUN_FEATURES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FUN_FEATURES };
    const parsed = JSON.parse(raw) as Partial<Record<FunFeatureId, unknown>>;
    const out: FunFeatures = { ...DEFAULT_FUN_FEATURES };
    for (const item of FUN_FEATURE_LIST) {
      out[item.id] = Boolean(parsed?.[item.id]);
    }
    return out;
  } catch {
    return { ...DEFAULT_FUN_FEATURES };
  }
}

export function saveFunFeatures(features: FunFeatures): void {
  try {
    window.localStorage.setItem(FUN_FEATURES_STORAGE_KEY, JSON.stringify(features));
  } catch {
    // ignore storage errors
  }
}

export function evaluateChefTitle(input: {
  finalScore: number;
  stats: GameStats;
  scoreBreakdown: ScoreBreakdown;
  endReasonCode: EndReasonCode;
}): ChefTitle {
  const { finalScore, stats, scoreBreakdown } = input;
  const safeTotal = Math.max(1, finalScore);
  const candidates: { weight: number; title: ChefTitle }[] = [];

  if (stats.bankShots >= 4) {
    candidates.push({
      weight: stats.bankShots / 26,
      title: {
        id: 'bankshot_master',
        badge: '🎱',
        title: '당구장 주방장',
        subtitle: `벽 반사 뱅크샷 ${stats.bankShots}회 적중!`,
        color: '#5cecff',
      },
    });
  }
  if (stats.fusionsUsed >= 2) {
    candidates.push({
      weight: stats.fusionsUsed / 7.5,
      title: {
        id: 'fusion_alchemist',
        badge: '🧪',
        title: '연금술 셰프',
        subtitle: `메가 아이템 합체 ${stats.fusionsUsed}회 성공!`,
        color: '#e599f7',
      },
    });
  }
  if (stats.vipCompleted >= 2) {
    candidates.push({
      weight: stats.vipCompleted / 3.0,
      title: {
        id: 'vip_chef',
        badge: '👑',
        title: 'VIP 전담 셰프',
        subtitle: `VIP 급행 주문 ${stats.vipCompleted}건 완수!`,
        color: '#ffd43b',
      },
    });
  }
  if (stats.perfectOrders >= 3) {
    candidates.push({
      weight: stats.perfectOrders / 4.8,
      title: {
        id: 'golden_order',
        badge: '✨',
        title: '황금비율 장인',
        subtitle: `레시피 순서 완벽 적중 ${stats.perfectOrders}회!`,
        color: '#ffe066',
      },
    });
  }
  if (stats.lastOrderScore >= Math.max(4000, Math.round(finalScore * 0.28))) {
    candidates.push({
      weight: (stats.lastOrderScore / safeTotal) * 3.4,
      title: {
        id: 'last_order_king',
        badge: '⚡',
        title: '막판 역전왕',
        subtitle: `마지막 15초 ${stats.lastOrderScore.toLocaleString()}점 폭풍 질주!`,
        color: '#ff66c4',
      },
    });
  }
  if (stats.clutchSaves >= 1) {
    candidates.push({
      weight: stats.clutchSaves * 1.4,
      title: {
        id: 'clutch_chef',
        badge: '🛡️',
        title: '강심장 주방장',
        subtitle: `데드라인 직전 기사회생 ${stats.clutchSaves}회!`,
        color: '#74c0fc',
      },
    });
  }
  if (stats.hourglassDrops >= 2) {
    candidates.push({
      weight: stats.hourglassDrops / 2.0,
      title: {
        id: 'time_master',
        badge: '⏱️',
        title: '시간 지배자',
        subtitle: `모래시계 낙하로 시간 연장 ${stats.hourglassDrops}회!`,
        color: '#63e6be',
      },
    });
  }
  if (stats.feverCount >= 2) {
    candidates.push({
      weight: stats.feverCount / 3.8,
      title: {
        id: 'fire_show',
        badge: '🔥',
        title: '불쇼 장인',
        subtitle: `피버 타임 ${stats.feverCount}회 폭발!`,
        color: '#ff922b',
      },
    });
  }
  if (stats.dropped >= 14 && scoreBreakdown.drop >= finalScore * 0.34) {
    candidates.push({
      weight: (scoreBreakdown.drop / safeTotal) * 3.2,
      title: {
        id: 'waterfall_chef',
        badge: '🌊',
        title: '폭포수 셰프',
        subtitle: `대량 낙하 투입 ${stats.dropped}개 달성!`,
        color: '#38e8ff',
      },
    });
  }
  if (stats.recipesCompleted >= 7) {
    candidates.push({
      weight: stats.recipesCompleted / 12.5,
      title: {
        id: 'michelin_3star',
        badge: '👨‍🍳',
        title: '미슐랭 3스타',
        subtitle: `레시피 ${stats.recipesCompleted}요리 코스 완주!`,
        color: '#ffd43b',
      },
    });
  }
  if (stats.maxCombo >= 7) {
    candidates.push({
      weight: stats.maxCombo / 11.5,
      title: {
        id: 'combo_bomber',
        badge: '💥',
        title: '콤보 폭격기',
        subtitle: `최대 ${stats.maxCombo}연속 콤보 달성!`,
        color: '#ff8787',
      },
    });
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.weight - a.weight);
    return candidates[0].title;
  }

  if (finalScore >= 28000) {
    return {
      id: 'legend_master',
      badge: '👑',
      title: '전설의 요리 장인',
      subtitle: `${finalScore.toLocaleString()}점 압도적 마스터!`,
      color: '#ffd43b',
    };
  }
  if (finalScore >= 16000) {
    return {
      id: 'master_chef',
      badge: '🥇',
      title: '마스터 셰프',
      subtitle: `안정적인 고득점 주방 운영!`,
      color: '#00e5ff',
    };
  }
  if (finalScore >= 8000) {
    return {
      id: 'sous_chef',
      badge: '🥈',
      title: '수석 셰프',
      subtitle: `깔끔한 손놀림의 베테랑!`,
      color: '#ff85c0',
    };
  }
  return {
    id: 'passion_chef',
    badge: '🍳',
    title: '열정 셰프',
    subtitle: `다음 판엔 더 화려한 콤보에 도전해 보세요!`,
    color: '#a8ffd0',
  };
}
