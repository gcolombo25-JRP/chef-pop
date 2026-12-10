export type RulesCardTab = 'intro' | 'basic' | 'battle';

export interface RuleSectionItem {
  icon: string;
  title: string;
  lines: readonly string[];
  accent: string;
}

export interface RulesCardSpec {
  tab: RulesCardTab;
  badge: string;
  headline: string;
  subline: string;
  accentFrom: string;
  accentTo: string;
  themeBadges?: readonly string[];
  sections: readonly RuleSectionItem[];
  footerTip: string;
  ctaLabel: string;
  shareText: string;
}

export const RULES_CARDS: Record<RulesCardTab, RulesCardSpec> = {
  intro: {
    tab: 'intro',
    badge: '✨ 설치 없이 1초 플레이 · 무료 웹게임',
    headline: '90초 요리 슈팅 「스냅팝 90」',
    subline: '심심할 때 딱 90초! 우리 채팅방 최고 셰프는 누구?',
    accentFrom: '#ff2e93',
    accentTo: '#ffd43b',
    themeBadges: ['🍳 밥반찬 17종', '🍡 탕후루 16종', '⚡ 칵테일 19종'],
    sections: [
      {
        icon: '⚡',
        title: '앱 설치 NO · 회원가입 NO!',
        accent: '#00e5ff',
        lines: [
          '채팅방에서 링크만 누르면 다운로드 없이 1초 만에 바로 플레이!',
          '닉네임만 적으면 내 기록·레시피 도감·전체 랭킹이 자동 저장돼요.',
        ],
      },
      {
        icon: '🔥',
        title: '90초 팡팡! 손맛 폭발 요리 콤보',
        accent: '#ffd43b',
        lines: [
          '드래그해서 같은 재료 3개+ 터뜨리고 제시된 요리를 완성(+50% 보너스)!',
          '4콤보 피버(점수 2배) · 폭탄/무지개/레이저 아이템으로 짜릿한 역전!',
        ],
      },
      {
        icon: '🏆',
        title: '채팅방 공정 대결 (개인전·팀전·협동전)',
        accent: '#ff85c0',
        lines: [
          '초청장 1장으로 100% 똑같은 보드에서 개인전 · 2:2 · 3:3 · 협동전 승부!',
          '10분 번개 대결부터 72시간 장기전까지 채팅방에서 편하게 겨뤄보세요.',
        ],
      },
    ],
    footerTip: '👇 아래 링크 누르고 지금 바로 첫 90초 도전해 보세요!',
    ctaLabel: '🔥 설치 없이 1초 만에 바로 요리 시작하기!',
    shareText:
      `🎉 [무료 웹게임 소개] 90초 요리 슈팅 「스냅팝 90」\n` +
      `📱 앱 설치 ❌ 회원가입 ❌ 링크 누르면 1초 만에 바로 시작!\n\n` +
      `🍳 밥반찬 · 🍡 탕후루 · ⚡ 칵테일\n` +
      `딱 90초 동안 재료를 팡팡 터뜨려 요리를 완성하는 초간단 꿀잼 게임이에요!\n\n` +
      `🏆 우리 채팅방 1등은 누구?!\n` +
      `• 개인전 / 2:2 · 3:3 팀전 / 협동전 (100% 동일 보드 공정 승부)\n` +
      `• 닉네임만 입력하면 실시간 전체 랭킹 & 요리 장인 도전 👑\n\n` +
      `심심할 때 딱 90초만 한 판 해보세요! 👇\n` +
      `https://snappop90.pages.dev/`,
  },
  basic: {
    tab: 'basic',
    badge: '📖 게임 규칙 설명서 ①',
    headline: '스냅팝 90 · 기본 & 고득점 비법',
    subline: '90초 안에 재료를 터뜨려 레시피 요리를 완성하세요!',
    accentFrom: '#00e5ff',
    accentTo: '#0072ff',
    sections: [
      {
        icon: '🎯',
        title: '조작 & 재료 교체',
        accent: '#00e5ff',
        lines: [
          '화면을 드래그해 조준하고 손을 떼면 발사! 같은 재료 3개 이상 뭉치면 팡!',
          '발사대 왼쪽 대기 볼을 탭하면 현재 재료와 교체(스왑)할 수 있어요.',
        ],
      },
      {
        icon: '🍲',
        title: '레시피 완성 (+50% 추가 보너스)',
        accent: '#ffd43b',
        lines: [
          '상단 제시 요리의 흐린(점선) 부족 재료를 모으면 요리가 완성됩니다.',
          '완성 시 하단 트레이가 떠오르며 기본 보너스의 +50% 점수를 더 받아요!',
        ],
      },
      {
        icon: '🔥',
        title: '피버 · 아이템 · 보너스',
        accent: '#ff2e93',
        lines: [
          '4콤보 달성 → 8초간 피버 타임(점수 2배) · 올클리어 시 +3,000점!',
          '재료 9~12개(팝·낙하 포함)마다 💣폭탄/🌈무지개/⚡레이저 충전 · 8개+ 대량 낙하 시 +3초!',
        ],
      },
      {
        icon: '🌶️',
        title: '식성(난도) & 조준 힌트',
        accent: '#51cf66',
        lines: [
          '🐣순한(1.0x) · 🍲진한(1.2x) · 🔥매운(1.5x) · 💀쓴맛(2.0x · 노힌트)',
          '막힐 때 반짝이는 힌트 볼이 켜지며, 힌트 명중 시 60% 점수가 적용돼요.',
        ],
      },
    ],
    footerTip: '💡 팁: 위쪽 연결 고리를 끊어 한꺼번에 8개+ 떨어뜨리면 +3초 보너스!',
    ctaLabel: '🍳 지금 바로 90초 요리 도전하기!',
    shareText:
      `[📖 스냅팝 90 게임 규칙 설명서]\n` +
      `🎯 드래그 조준·발사! 같은 재료 3개+ 팡! (왼쪽 볼 탭=교체)\n` +
      `🍲 상단 제시 요리 완성 시 기본 보너스 +50% 추가!\n` +
      `🔥 4콤보=8초 점수 2배 피버 | 8개+ 대량 낙하=+3초 보너스\n` +
      `🎁 재료 9~12개마다 💣폭탄 · 🌈무지개 · ⚡레이저 획득!\n` +
      `지금 바로 도전 👉 https://snappop90.pages.dev/`,
  },
  battle: {
    tab: 'battle',
    badge: '⚔️ 게임 규칙 설명서 ②',
    headline: '채팅방 공정 대결 · 개인·팀·협동 룰',
    subline: '동일 보드 + 리셋 차단으로 채팅방에서 공정하게 승부하세요!',
    accentFrom: '#fee500',
    accentTo: '#ff6b35',
    sections: [
      {
        icon: '🎲',
        title: '동일 보드 & 새로고침 꼼수 차단',
        accent: '#fee500',
        lines: [
          '초청장 1장 = 고유 대결방 & 100% 동일한 보드·공·레시피 순서!',
          '요리 시작 시점에 도전 1회가 선차감되어 중도 새로고침 리셋이 불가해요.',
        ],
      },
      {
        icon: '⚖️',
        title: '방장 선택 3대 공정 룰',
        accent: '#00e5ff',
        lines: [
          '횟수(1회/3회/무제한) · 집계(최고점/평균점/마지막 점수) · 마감(10분~72시간)',
          '마감 직전 시작한 판은 120초 완주 유예 후 방이 잠기며 순위가 확정돼요.',
        ],
      },
      {
        icon: '🏆',
        title: '개인전 · 팀전(2:2·3:3) · 협동전',
        accent: '#ff85c0',
        lines: [
          '개인전: 인정 점수 순 (동점 시 ①요리 수 → ②최대 콤보 → ③선착순)',
          '팀전: 🔴레드 vs 🔵블루 팀 평균 점수 / 협동전: 전원 합산 요리 장인 등급!',
        ],
      },
      {
        icon: '☁️',
        title: '스코어 기록 영속 기준',
        accent: '#a8ffd0',
        lines: [
          '전체 TOP 10 랭킹 · 내 최고 기록 · 레시피 도감 · 대결 승패 요약은 영구 보관!',
          '마감 후 30일이 지난 대결방의 상세 시도 로그만 자동 정리됩니다.',
        ],
      },
    ],
    footerTip: '📩 로비에서 [🏆 대결 게임] 선택 → [📩 채팅방 초청장]으로 바로 초대하세요!',
    ctaLabel: '⚔️ 지금 바로 채팅방 공정 대결 시작!',
    shareText:
      `[⚔️ 스냅팝 90 채팅방 공정 대결 룰]\n` +
      `🎲 초청장 1장 = 100% 동일 보드 · 시작 시 횟수 선차감(리셋 차단)\n` +
      `⚖️ 방장 설정: 횟수(1회/3회/무제한) · 집계(최고/평균/마지막) · 마감(10분~72시간)\n` +
      `🏆 개인전(점수순) · 팀전 2:2/3:3(팀 평균 점수) · 협동전(합산 요리 장인 등급)\n` +
      `지금 바로 대결하기 👉 https://snappop90.pages.dev/`,
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * 카카오톡 공유/저장용 고해상도 720×1040 홍보/규칙 설명서 카드 PNG 생성
 */
export async function renderRulesCardBlob(tab: RulesCardTab): Promise<Blob | null> {
  const W = 720;
  const H = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const spec = RULES_CARDS[tab];

  // 배경
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (tab === 'intro') {
    bg.addColorStop(0, '#23164a');
    bg.addColorStop(0.5, '#111734');
    bg.addColorStop(1, '#080b18');
  } else {
    bg.addColorStop(0, '#161f44');
    bg.addColorStop(0.55, '#0c1126');
    bg.addColorStop(1, '#080b16');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 소개 카드용 은은한 배경 네온 글로우
  if (tab === 'intro') {
    const g1 = ctx.createRadialGradient(140, 180, 10, 140, 180, 220);
    g1.addColorStop(0, 'rgba(255, 46, 147, 0.28)');
    g1.addColorStop(1, 'rgba(255, 46, 147, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(580, 210, 10, 580, 210, 220);
    g2.addColorStop(0, 'rgba(0, 229, 255, 0.24)');
    g2.addColorStop(1, 'rgba(0, 229, 255, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  }

  // 상단 악센트 바
  const topBar = ctx.createLinearGradient(0, 0, W, 0);
  topBar.addColorStop(0, spec.accentFrom);
  topBar.addColorStop(1, spec.accentTo);
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, W, 16);

  // 외곽 프레임
  ctx.strokeStyle = tab === 'intro' ? 'rgba(254, 229, 0, 0.34)' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(24, 34, W - 48, H - 68, 32);
  ctx.stroke();

  // 상단 배지
  const badgeW = tab === 'intro' ? 430 : 350;
  ctx.fillStyle = tab === 'basic' ? '#00e5ff' : '#fee500';
  ctx.beginPath();
  ctx.roundRect(W / 2 - badgeW / 2, 56, badgeW, 50, 25);
  ctx.fill();

  ctx.fillStyle = '#11162b';
  ctx.font = '900 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.badge, W / 2, 82);

  let y = 224;

  if (tab === 'intro') {
    // 히어로 이모지 + 대형 타이틀 + 3테마 칩
    ctx.font = '64px sans-serif';
    ctx.fillText('🍳  🍡  ⚡', W / 2, 152);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px sans-serif';
    ctx.fillText(spec.headline, W / 2, 220);

    ctx.fillStyle = '#ffe066';
    ctx.font = '800 23px sans-serif';
    ctx.fillText(spec.subline, W / 2, 264);

    // 3개 테마 필
    const pills = spec.themeBadges ?? [];
    const pillW = 190;
    const pillGap = 16;
    const startX = (W - (pillW * pills.length + pillGap * (pills.length - 1))) / 2;
    pills.forEach((label, idx) => {
      const px = startX + idx * (pillW + pillGap);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.strokeStyle = idx === 0 ? '#00e5ff' : idx === 1 ? '#ff66c4' : '#ffd43b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px, 294, pillW, 46, 23);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 21px sans-serif';
      ctx.fillText(label, px + pillW / 2, 318);
    });

    y = 366;
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px sans-serif';
    ctx.fillText(spec.headline, W / 2, 146);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 21px sans-serif';
    ctx.fillText(spec.subline, W / 2, 188);
    y = 224;
  }

  // 규칙 / 매력 포인트 섹션 카드
  const cardX = 52;
  const cardW = W - 104;
  const cardH = tab === 'intro' ? 156 : 160;
  const gap = 16;

  for (const sec of spec.sections) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cardX, y, cardW, cardH, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = sec.accent;
    ctx.beginPath();
    ctx.roundRect(cardX, y + 14, 7, cardH - 28, 4);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = sec.accent;
    ctx.font = '900 25px sans-serif';
    ctx.fillText(`${sec.icon} ${sec.title}`, cardX + 24, y + 16);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 20px sans-serif';
    let lineY = y + 56;
    for (const rawLine of sec.lines) {
      const wrapped = wrapCanvasText(ctx, `• ${rawLine}`, cardW - 44);
      for (const wLine of wrapped) {
        ctx.fillText(wLine, cardX + 24, lineY);
        lineY += 27;
      }
      lineY += 4;
    }

    y += cardH + gap;
  }

  // 하단 CTA / 팁 배너
  if (tab === 'intro') {
    ctx.fillStyle = topBar;
    ctx.beginPath();
    ctx.roundRect(52, y + 4, W - 104, 72, 20);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px sans-serif';
    ctx.fillText(spec.ctaLabel, W / 2, y + 41);
  } else {
    ctx.fillStyle = 'rgba(254, 229, 0, 0.14)';
    ctx.strokeStyle = 'rgba(254, 229, 0, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(52, y + 4, W - 104, 58, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe066';
    ctx.font = '800 20px sans-serif';
    ctx.fillText(spec.footerTip, W / 2, y + 33);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 20px sans-serif';
  ctx.fillText('snappop90.pages.dev', W / 2, H - 54);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareRulesCard(
  tab: RulesCardTab,
): Promise<'shared-image' | 'shared-text' | 'copied' | 'failed'> {
  const spec = RULES_CARDS[tab];
  const url =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://snappop90.pages.dev/';
  const alignedShareText = spec.shareText.replace(/https:\/\/snappop90\.pages\.dev\/?/g, url);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = await renderRulesCardBlob(tab);
      if (blob && typeof File !== 'undefined') {
        const file = new File([blob], `snappop90-${tab}-card.png`, { type: 'image/png' });
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: spec.headline,
            text: alignedShareText,
            files: [file],
          });
          return 'shared-image';
        }
      }
      await navigator.share({
        title: spec.headline,
        text: alignedShareText,
        url,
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
      await navigator.clipboard.writeText(alignedShareText);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}

export async function downloadRulesCardImage(tab: RulesCardTab): Promise<boolean> {
  const blob = await renderRulesCardBlob(tab);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `snappop90-${tab}-card.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
