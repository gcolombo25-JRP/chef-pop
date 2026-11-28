import { buildInviteUrl, DEFAULT_BATTLE_RULES, formatRulesSummary } from './invite';
import { BATTLE_SUB_MODES, DIFFICULTIES, THEMES } from './themes';
import type {
  BattleRules,
  BattleSubMode,
  DifficultyId,
  GameStats,
  PlayMode,
  ThemeId,
} from './types';

export type KakaoCardKind = 'invite' | 'challenge' | 'brag';

export interface KakaoCardData {
  kind: KakaoCardKind;
  themeId: ThemeId;
  difficultyId: DifficultyId;
  playMode: PlayMode;
  battleSubMode: BattleSubMode;
  battleRules?: BattleRules;
  roomCode?: string;
  seed: number;
  score?: number;
  bestScore?: number;
  stats?: GameStats;
}

export function getChefRank(score: number): { badge: string; title: string; color: string } {
  if (score >= 30000) return { badge: '👑', title: '미슐랭 3스타 셰프', color: '#ffd43b' };
  if (score >= 18000) return { badge: '🥇', title: '마스터 셰프', color: '#00e5ff' };
  if (score >= 9000) return { badge: '🥈', title: '수석 셰프', color: '#ff85c0' };
  return { badge: '🥉', title: '열정 셰프', color: '#a8ffd0' };
}

export function getCardMeta(data: KakaoCardData): {
  headerTag: string;
  headline: string;
  subline: string;
  rulesLine: string;
  accentFrom: string;
  accentTo: string;
  shareText: string;
  shareUrl: string;
} {
  const theme = THEMES[data.themeId];
  const diff = DIFFICULTIES[data.difficultyId];
  const sub = BATTLE_SUB_MODES.find((s) => s.id === data.battleSubMode);
  const rules = data.battleRules ?? DEFAULT_BATTLE_RULES;
  const rulesLine = formatRulesSummary(rules);
  const modeText =
    data.playMode === 'battle' ? `${sub?.icon ?? '⚔️'} ${sub?.label ?? '대전'}` : '🧘 혼자 연습';

  const shareUrl = buildInviteUrl(
    {
      themeId: data.themeId,
      difficultyId: data.difficultyId,
      playMode: data.kind === 'brag' ? data.playMode : 'battle',
      battleSubMode: data.battleSubMode,
      battleRules: rules,
      roomCode: data.roomCode,
      seed: data.seed,
    },
    data.seed,
    data.kind === 'challenge' ? data.score : undefined,
    data.roomCode,
  );

  if (data.kind === 'invite') {
    return {
      headerTag: '📩 카톡 대결 초청장',
      headline: `${theme.icon} ${theme.label} 한 판 붙자!`,
      subline: `${diff.icon} ${diff.label} · ${modeText} · 시드 #${data.seed}`,
      rulesLine,
      accentFrom: '#fee500',
      accentTo: '#ff922b',
      shareText:
        `[📩 스냅팝 90 카톡 초청장]\n` +
        `🍳 테마: ${theme.icon} ${theme.label} | 식성: ${diff.icon} ${diff.label}\n` +
        `🏆 방식: ${modeText}${data.roomCode ? ` (방 #${data.roomCode})` : ''}\n` +
        `⚖️ 공정 룰: ${rulesLine}\n` +
        `90초 요리 대결 수락할래? 👇\n${shareUrl}`,
      shareUrl,
    };
  }

  if (data.kind === 'challenge') {
    const pts = (data.score ?? 0).toLocaleString();
    return {
      headerTag: '⚔️ 카톡 90초 도전장',
      headline: `내 기록 ${pts}점 깨볼래?!`,
      subline: `${theme.icon} ${theme.label} · ${diff.icon} ${diff.label} · 시드 #${data.seed}`,
      rulesLine,
      accentFrom: '#ff3b5c',
      accentTo: '#ff8a00',
      shareText:
        `[⚔️ 스냅팝 90 카톡 도전장]\n` +
        `🔥 내 기록: ${pts}점 (${theme.icon} ${theme.label} · ${diff.icon} ${diff.label})\n` +
        `🍲 완성 요리 ${data.stats?.recipesCompleted ?? 0}개 · 최대 ${data.stats?.maxCombo ?? 0}콤보!\n` +
        `⚖️ 공정 룰: ${rulesLine}\n` +
        `똑같은 보드에서 이 점수 넘겨봐! 👇\n${shareUrl}`,
      shareUrl,
    };
  }

  const pts = (data.score ?? 0).toLocaleString();
  const rank = getChefRank(data.score ?? 0);
  return {
    headerTag: '👑 카톡 실력 자랑 카드',
    headline: `${rank.badge} ${rank.title}`,
    subline: `${theme.icon} ${theme.label} · ${diff.icon} ${diff.label} · ${pts}점 달성!`,
    rulesLine,
    accentFrom: '#00e5ff',
    accentTo: '#b537ff',
    shareText:
      `[👑 스냅팝 90 실력 자랑]\n` +
      `${rank.badge} 등급: ${rank.title}\n` +
      `🏆 최종 점수: ${pts}점 (${theme.icon} ${theme.label} · ${diff.icon} ${diff.label})\n` +
      `🍲 완성 요리 ${data.stats?.recipesCompleted ?? 0}개 | 최대 ${data.stats?.maxCombo ?? 0}콤보!\n` +
      `나랑 같이 요리 한 판! 👇\n${shareUrl}`,
    shareUrl,
  };
}

/**
 * 카카오톡 이미지 공유/저장용 고해상도 720×900 카드 PNG 생성
 */
export async function renderKakaoCardBlob(data: KakaoCardData): Promise<Blob | null> {
  const W = 720;
  const H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const theme = THEMES[data.themeId];
  const diff = DIFFICULTIES[data.difficultyId];
  const meta = getCardMeta(data);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#161f42');
  bg.addColorStop(0.55, '#0c1126');
  bg.addColorStop(1, '#080a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const topBar = ctx.createLinearGradient(0, 0, W, 0);
  topBar.addColorStop(0, meta.accentFrom);
  topBar.addColorStop(1, meta.accentTo);
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, W, 16);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(24, 34, W - 48, H - 68, 34);
  ctx.stroke();

  ctx.fillStyle = '#fee500';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 175, 68, 350, 56, 28);
  ctx.fill();

  ctx.fillStyle = '#191919';
  ctx.font = '900 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.headerTag, W / 2, 97);

  ctx.fillStyle = '#80f3ff';
  ctx.font = '900 32px sans-serif';
  ctx.fillText('스냅팝 90 · 셰프 에디션', W / 2, 166);

  ctx.font = '88px sans-serif';
  ctx.fillText(
    data.kind === 'invite'
      ? theme.vesselIcon
      : data.kind === 'challenge'
        ? '⚔️'
        : getChefRank(data.score ?? 0).badge,
    W / 2,
    256,
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(meta.headline, W / 2, 346);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 23px sans-serif';
  ctx.fillText(meta.subline, W / 2, 396);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.strokeStyle = 'rgba(255, 212, 59, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(64, 444, W - 128, 260, 26);
  ctx.fill();
  ctx.stroke();

  if (data.kind === 'invite') {
    ctx.fillStyle = '#ffd43b';
    ctx.font = '900 32px sans-serif';
    ctx.fillText(
      data.roomCode ? `공정 대결방  #${data.roomCode}` : `공정 대결 시드  #${data.seed}`,
      W / 2,
      504,
    );

    ctx.fillStyle = '#a8ffd0';
    ctx.font = '800 26px sans-serif';
    ctx.fillText(`⚖️ ${meta.rulesLine}`, W / 2, 566);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 24px sans-serif';
    ctx.fillText(`테마: ${theme.icon} ${theme.label}   |   식성: ${diff.icon} ${diff.label}`, W / 2, 626);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 21px sans-serif';
    ctx.fillText('동일 보드 · 새로고침 리셋 차단 · 공정 순위 집계', W / 2, 672);
  } else {
    const pts = (data.score ?? 0).toLocaleString();
    ctx.fillStyle = '#ffd43b';
    ctx.font = '900 72px sans-serif';
    ctx.fillText(`${pts}점`, W / 2, 524);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 26px sans-serif';
    ctx.fillText(
      `${theme.vesselIcon} 완성 요리 ${data.stats?.recipesCompleted ?? 0}개   ·   🔥 최대 ${data.stats?.maxCombo ?? 0} 콤보`,
      W / 2,
      602,
    );
    ctx.fillStyle = '#a8ffd0';
    ctx.font = '700 22px sans-serif';
    ctx.fillText(
      data.kind === 'challenge'
        ? `⚖️ ${meta.rulesLine}`
        : `터뜨린 재료 ${data.stats?.popped ?? 0}개  |  낙하 보너스 ${data.stats?.dropped ?? 0}개`,
      W / 2,
      656,
    );
  }

  ctx.fillStyle = topBar;
  ctx.beginPath();
  ctx.roundRect(84, 742, W - 168, 72, 20);
  ctx.fill();

  ctx.fillStyle = data.kind === 'invite' ? '#191919' : '#ffffff';
  ctx.font = '900 28px sans-serif';
  ctx.fillText(
    data.kind === 'invite'
      ? '👇 링크 눌러서 90초 요리 대결 시작!'
      : data.kind === 'challenge'
        ? '🔥 이 기록에 바로 도전하기!'
        : '✨ 나도 스냅팝 90 도전하기!',
    W / 2,
    779,
  );

  ctx.fillStyle = '#64748b';
  ctx.font = '700 20px sans-serif';
  ctx.fillText('gcolombo25-jrp.github.io/chef-pop', W / 2, 846);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareKakaoCard(
  data: KakaoCardData,
): Promise<'shared-image' | 'shared-text' | 'copied' | 'failed'> {
  const meta = getCardMeta(data);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = await renderKakaoCardBlob(data);
      if (blob && typeof File !== 'undefined') {
        const file = new File([blob], `snappop90-${data.kind}.png`, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: meta.headerTag,
            text: meta.shareText,
            files: [file],
          });
          return 'shared-image';
        }
      }
      await navigator.share({
        title: meta.headerTag,
        text: meta.shareText,
        url: meta.shareUrl,
      });
      return 'shared-text';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'failed';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(meta.shareText);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}

export async function downloadKakaoCardImage(data: KakaoCardData): Promise<boolean> {
  const blob = await renderKakaoCardBlob(data);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `snappop90-${data.kind}-${data.roomCode ?? data.seed}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
