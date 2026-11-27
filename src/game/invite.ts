import { BATTLE_SUB_MODES, DIFFICULTIES, THEMES } from './themes';
import type { BattleSubMode, DifficultyId, GameConfig, PlayMode, ThemeId } from './types';

export interface ParsedInvite {
  config: GameConfig;
  isInvited: boolean;
}

const VALID_THEMES: readonly ThemeId[] = ['banchan', 'tanghulu', 'cocktail'];
const VALID_DIFFS: readonly DifficultyId[] = ['mild', 'spicy', 'buldak', 'hell'];
const VALID_MODES: readonly PlayMode[] = ['solo', 'battle'];
const VALID_SUBS: readonly BattleSubMode[] = ['1v1', '2v2', '3v3', 'coop'];

export function parseInviteFromUrl(): ParsedInvite {
  const defaultConfig: GameConfig = {
    themeId: 'banchan',
    difficultyId: 'spicy',
    playMode: 'solo',
    battleSubMode: '1v1',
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
  const targetParam = params.get('target');

  const hasInviteParams = Boolean(seedParam || themeParam || modeParam);
  const parsedSeed = seedParam ? Number.parseInt(seedParam, 10) : NaN;
  const parsedTarget = targetParam ? Number.parseInt(targetParam, 10) : NaN;

  return {
    isInvited: hasInviteParams && Number.isFinite(parsedSeed),
    config: {
      themeId: themeParam && VALID_THEMES.includes(themeParam) ? themeParam : defaultConfig.themeId,
      difficultyId:
        diffParam && VALID_DIFFS.includes(diffParam) ? diffParam : defaultConfig.difficultyId,
      playMode: modeParam && VALID_MODES.includes(modeParam) ? modeParam : defaultConfig.playMode,
      battleSubMode:
        subParam && VALID_SUBS.includes(subParam) ? subParam : defaultConfig.battleSubMode,
      seed: Number.isFinite(parsedSeed) && parsedSeed > 0 ? parsedSeed : undefined,
      challengeTarget:
        Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : undefined,
    },
  };
}

export function buildInviteUrl(config: GameConfig, seed: number, targetScore?: number): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({
    theme: config.themeId,
    diff: config.difficultyId,
    mode: config.playMode,
    sub: config.battleSubMode,
    seed: String(seed),
  });
  if (targetScore && targetScore > 0) {
    params.set('target', String(targetScore));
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

  const url = buildInviteUrl(config, seed, score);
  const title = `스냅팝 90 - ${theme.icon} ${theme.label} 대결 초청장`;
  const text = score
    ? `[스냅팝 90 도전장]\n${theme.icon} ${theme.label} · ${diff.icon} ${diff.label} · ${modeLabel}\n내 기록 ${score.toLocaleString()}점에 도전해 봐! (동일 보드 시드 #${seed})`
    : `[스냅팝 90 카톡 초청장]\n${theme.icon} ${theme.label} · ${diff.icon} ${diff.label} · ${modeLabel}\n같은 보드에서 90초 요리 대결하자! (시드 #${seed})`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'failed';
      }
      // fallback to clipboard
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
