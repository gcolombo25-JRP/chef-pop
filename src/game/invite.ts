import {
  DEFAULT_FUN_FEATURES,
  decodeFunFeaturesBitmask,
  encodeFunFeaturesBitmask,
} from './funFeatures';
import { DIFFICULTIES, THEMES } from './themes';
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
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 8; i++) {
      out += chars[bytes[i] % chars.length];
    }
    return out;
  }
  for (let i = 0; i < 8; i++) {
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
  const fxParam = params.get('fx');

  const parsePositiveInt = (raw: string | null, maxVal: number): number => {
    if (!raw) return NaN;
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return NaN;
    const val = Number(trimmed);
    return Number.isSafeInteger(val) && val >= 1 && val <= maxVal ? val : NaN;
  };

  const validRoom = roomParam && /^[A-Z0-9_-]{4,24}$/.test(roomParam) ? roomParam : undefined;
  const parsedSeed = parsePositiveInt(seedParam, 2147483647);
  const parsedTarget = parsePositiveInt(targetParam, 5000000);
  const parsedAtt = attParam !== null ? Number.parseInt(attParam, 10) : NaN;
  const parsedDur = durParam !== null ? Number.parseInt(durParam, 10) : NaN;
  const validAtt = VALID_ATTEMPTS.find((v) => v === parsedAtt) ?? DEFAULT_BATTLE_RULES.maxAttempts;
  const validDur = VALID_DURATIONS.find((v) => v === parsedDur) ?? DEFAULT_BATTLE_RULES.durationMinutes;
  const stopOnTarget = stopParam === '1';
  const parsedFxMask = fxParam && /^\d+$/.test(fxParam.trim()) ? Number(fxParam.trim()) : 0;
  const funFeatures =
    parsedFxMask > 0 ? decodeFunFeaturesBitmask(parsedFxMask) : { ...DEFAULT_FUN_FEATURES };

  return {
    isInvited: Boolean(validRoom || Number.isFinite(parsedSeed)),
    config: {
      themeId: themeParam && VALID_THEMES.includes(themeParam) ? themeParam : defaultConfig.themeId,
      difficultyId:
        diffParam && VALID_DIFFS.includes(diffParam) ? diffParam : defaultConfig.difficultyId,
      playMode: validRoom
        ? 'battle'
        : modeParam && VALID_MODES.includes(modeParam)
          ? modeParam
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
        targetScore: Number.isFinite(parsedTarget) ? parsedTarget : undefined,
      },
      team: 'red',
      roomCode: validRoom,
      seed: Number.isFinite(parsedSeed) ? parsedSeed : undefined,
      challengeTarget: Number.isFinite(parsedTarget) ? parsedTarget : undefined,
      stopOnTarget,
      funFeatures,
    },
  };
}

export function buildInviteUrl(
  config: GameConfig,
  seed: number,
  targetScore?: number,
  roomCode?: string,
): string {
  const base =
    typeof window === 'undefined'
      ? 'https://snappop90.pages.dev/'
      : `${window.location.origin}${window.location.pathname}`;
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
  const fxMask = encodeFunFeaturesBitmask(config.funFeatures);
  if (fxMask > 0) {
    params.set('fx', String(fxMask));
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

  const url = buildInviteUrl(config, seed, score, config.roomCode);
  const title = `🍳 스냅팝 90 — ${theme.label} 90초 대결`;
  const text = score
    ? `${theme.icon} ${theme.label}(${diff.label}) 90초에 ${score.toLocaleString()}점 찍었어! 이 점수 깰 수 있음? 👇`
    : `${theme.icon} ${theme.label}(${diff.label}) 90초 요리 대결 한 판 붙자! 같은 보드로 공정 승부 👇`;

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
