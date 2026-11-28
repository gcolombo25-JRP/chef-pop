import { BATTLE_SUB_MODES, DIFFICULTIES, THEMES } from './themes';
import type {
  BattleDurationMinutes,
  BattleMaxAttempts,
  BattleRules,
  BattleScoringMode,
  BattleSubMode,
  DifficultyId,
  GameConfig,
  PlayMode,
  ThemeId,
} from './types';

export interface ParsedInvite {
  config: GameConfig;
  isInvited: boolean;
}

export const DEFAULT_BATTLE_RULES: BattleRules = {
  maxAttempts: 3,
  scoringMode: 'best',
  durationMinutes: 1440,
  stopOnTarget: false,
};

export const BATTLE_ATTEMPT_OPTIONS: readonly { value: BattleMaxAttempts; label: string }[] = [
  { value: 1, label: '1회 단판' },
  { value: 3, label: '3회 도전' },
  { value: 0, label: '무제한' },
];

export const BATTLE_SCORING_OPTIONS: readonly { value: BattleScoringMode; label: string }[] = [
  { value: 'best', label: '최고점' },
  { value: 'avg', label: '평균점' },
  { value: 'last', label: '마지막 점수' },
];

export const BATTLE_DURATION_OPTIONS: readonly { value: BattleDurationMinutes; label: string }[] = [
  { value: 10, label: '10분' },
  { value: 60, label: '1시간' },
  { value: 1440, label: '24시간' },
  { value: 4320, label: '72시간' },
];

export function formatAttemptsLabel(maxAttempts: BattleMaxAttempts): string {
  if (maxAttempts === 1) return '1회 단판';
  if (maxAttempts === 3) return '최대 3회';
  return '무제한';
}

export function formatScoringLabel(scoringMode: BattleScoringMode): string {
  if (scoringMode === 'avg') return '평균점';
  if (scoringMode === 'last') return '마지막 점수';
  return '최고점';
}

export function formatDurationLabel(durationMinutes: BattleDurationMinutes): string {
  if (durationMinutes === 10) return '10분 마감';
  if (durationMinutes === 60) return '1시간 마감';
  if (durationMinutes === 4320) return '72시간 마감';
  return '24시간 마감';
}

export function formatRulesSummary(rules: BattleRules): string {
  const base = `${formatAttemptsLabel(rules.maxAttempts)} · ${formatScoringLabel(rules.scoringMode)} · ${formatDurationLabel(rules.durationMinutes)}`;
  if (rules.stopOnTarget && rules.targetScore) {
    return `${base} · 🎯${rules.targetScore.toLocaleString()}점 도달 시 종료`;
  }
  return base;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'CP';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

const VALID_THEMES: readonly ThemeId[] = ['banchan', 'tanghulu', 'cocktail'];
const VALID_DIFFS: readonly DifficultyId[] = ['mild', 'spicy', 'buldak', 'hell'];
const VALID_MODES: readonly PlayMode[] = ['solo', 'battle'];
const VALID_SUBS: readonly BattleSubMode[] = ['1v1', '2v2', '3v3', 'coop'];
const VALID_ATTEMPTS: readonly BattleMaxAttempts[] = [0, 1, 3];
const VALID_SCORINGS: readonly BattleScoringMode[] = ['best', 'avg', 'last'];
const VALID_DURATIONS: readonly BattleDurationMinutes[] = [10, 60, 1440, 4320];

export function parseInviteFromUrl(): ParsedInvite {
  const defaultConfig: GameConfig = {
    themeId: 'banchan',
    difficultyId: 'spicy',
    playMode: 'solo',
    battleSubMode: '1v1',
    battleRules: { ...DEFAULT_BATTLE_RULES },
    team: 'red',
  };

  if (typeof window === 'undefined') {
    return { config: defaultConfig, isInvited: false };
  }

  const params = new URLSearchParams(window.location.search);
  const themeParam = params.get('theme') as ThemeId | null;
  const diffParam = params.get('diff') as DifficultyId | null;
  const modeParam = params.get('mode') as PlayMode | null;
  const subParam = params.get('sub') as BattleSubMode | null;
  const seedParam = params.get('seed');
  const roomParam = params.get('room')?.trim().toUpperCase() || undefined;
  const targetParam = params.get('target');
  const attParam = params.get('att');
  const scoreParam = params.get('score') as BattleScoringMode | null;
  const durParam = params.get('dur');
  const stopParam = params.get('stop');

  const parsedSeed = seedParam ? Number.parseInt(seedParam, 10) : NaN;
  const parsedTarget = targetParam ? Number.parseInt(targetParam, 10) : NaN;
  const parsedAtt = attParam !== null ? Number.parseInt(attParam, 10) : NaN;
  const parsedDur = durParam !== null ? Number.parseInt(durParam, 10) : NaN;
  const validAtt = VALID_ATTEMPTS.find((v) => v === parsedAtt) ?? DEFAULT_BATTLE_RULES.maxAttempts;
  const validDur = VALID_DURATIONS.find((v) => v === parsedDur) ?? DEFAULT_BATTLE_RULES.durationMinutes;
  const stopOnTarget = stopParam === '1';

  const hasInviteParams = Boolean(roomParam || seedParam || themeParam || modeParam);

  return {
    isInvited: hasInviteParams && (Boolean(roomParam) || Number.isFinite(parsedSeed)),
    config: {
      themeId: themeParam && VALID_THEMES.includes(themeParam) ? themeParam : defaultConfig.themeId,
      difficultyId:
        diffParam && VALID_DIFFS.includes(diffParam) ? diffParam : defaultConfig.difficultyId,
      playMode:
        roomParam || (modeParam && VALID_MODES.includes(modeParam))
          ? roomParam
            ? 'battle'
            : (modeParam as PlayMode)
          : defaultConfig.playMode,
      battleSubMode:
        subParam && VALID_SUBS.includes(subParam) ? subParam : defaultConfig.battleSubMode,
      battleRules: {
        maxAttempts: validAtt,
        scoringMode:
          scoreParam && VALID_SCORINGS.includes(scoreParam)
            ? scoreParam
            : DEFAULT_BATTLE_RULES.scoringMode,
        durationMinutes: validDur,
        stopOnTarget,
        targetScore:
          Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : undefined,
      },
      team: 'red',
      roomCode: roomParam && /^[A-Z0-9_-]{4,24}$/.test(roomParam) ? roomParam : undefined,
      seed: Number.isFinite(parsedSeed) && parsedSeed > 0 ? parsedSeed : undefined,
      challengeTarget:
        Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : undefined,
      stopOnTarget,
    },
  };
}

export function buildInviteUrl(
  config: GameConfig,
  seed: number,
  targetScore?: number,
  roomCode?: string,
): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({
    theme: config.themeId,
    diff: config.difficultyId,
    mode: config.playMode,
    sub: config.battleSubMode,
    seed: String(seed),
  });
  const effectiveRoom = roomCode ?? config.roomCode;
  if (effectiveRoom) {
    params.set('room', effectiveRoom);
  }
  if (config.playMode === 'battle') {
    params.set('att', String(config.battleRules.maxAttempts));
    params.set('score', config.battleRules.scoringMode);
    params.set('dur', String(config.battleRules.durationMinutes));
    if (config.battleRules.stopOnTarget) {
      params.set('stop', '1');
    }
  }
  const effectiveTarget = targetScore ?? config.battleRules.targetScore;
  if (effectiveTarget && effectiveTarget > 0) {
    params.set('target', String(effectiveTarget));
  }
  return `${base}?${params.toString()}`;
}

export async function shareKakaoInvite(
  config: GameConfig,
  seed: number,
  score?: number,
): Promise<'shared' | 'copied' | 'failed'> {
  const theme = THEMES[config.themeId];
  const diff = DIFFICULTIES[config.difficultyId];
  const sub = BATTLE_SUB_MODES.find((s) => s.id === config.battleSubMode);
  const modeLabel =
    config.playMode === 'battle'
      ? `🏆 대결 게임 (${sub?.icon ?? ''} ${sub?.label ?? config.battleSubMode})`
      : '🧘 혼자 연습';

  const url = buildInviteUrl(config, seed, score, config.roomCode);
  const rulesLine = formatRulesSummary(config.battleRules);
  const title = `스냅팝 90 - ${theme.icon} ${theme.label} 대결 초청장`;
  const text = score
    ? `[스냅팝 90 도전장]\n${theme.icon} ${theme.label} · ${diff.icon} ${diff.label} · ${modeLabel}\n⚖️ 공정 룰: ${rulesLine}\n내 기록 ${score.toLocaleString()}점에 도전해 봐! (시드 #${seed})`
    : `[스냅팝 90 채팅방 초청장]\n${theme.icon} ${theme.label} · ${diff.icon} ${diff.label} · ${modeLabel}\n⚖️ 공정 룰: ${rulesLine}\n같은 보드에서 90초 요리 대결하자! (시드 #${seed})`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'failed';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}
