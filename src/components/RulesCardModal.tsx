import { useState } from 'react';
import {
  downloadRulesCardImage,
  RULES_CARDS,
  shareRulesCard,
  type RulesCardTab,
} from '../game/rulesCard';

interface RulesCardModalProps {
  initialTab?: RulesCardTab;
  onClose: () => void;
}

export function RulesCardModal({ initialTab = 'basic', onClose }: RulesCardModalProps) {
  const [tab, setTab] = useState<RulesCardTab>(initialTab);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const spec = RULES_CARDS[tab];
  const isIntro = tab === 'intro';

  const handleShare = async () => {
    const res = await shareRulesCard(tab);
    if (res === 'shared-image') {
      setStatusMsg(
        isIntro
          ? '💛 채팅방 게임 소개 카드 이미지로 공유했습니다!'
          : '💛 규칙 설명서 카드 이미지로 공유했습니다!',
      );
    } else if (res === 'shared-text') {
      setStatusMsg('💛 채팅방/공유 시트로 전송했습니다!');
    } else if (res === 'copied') {
      setStatusMsg(
        isIntro
          ? '📋 게임 소개 문구와 링크를 복사했어요! 새 채팅방에 바로 붙여넣기 하세요.'
          : '📋 규칙 안내 문구를 복사했어요! 채팅방에 붙여넣기 하세요.',
      );
    }
  };

  const handleDownload = async () => {
    const ok = await downloadRulesCardImage(tab);
    setStatusMsg(
      ok
        ? isIntro
          ? '🖼️ 홍보 카드 이미지를 저장했어요! 새 채팅방에 사진으로 보내보세요.'
          : '🖼️ 규칙 카드 이미지를 저장했어요! 채팅방에 사진으로 보내보세요.'
        : '저장 실패',
    );
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(spec.shareText);
      setStatusMsg(
        isIntro
          ? '📋 게임 소개글+링크를 복사했어요! 채팅방에 붙여넣기 하면 미리보기 카드도 함께 뜹니다.'
          : '📋 규칙 요약 문구를 복사했어요! 채팅방에 붙여넣기 하세요.',
      );
    } catch {
      setStatusMsg('복사 권한이 없어 공유 버튼을 이용해 주세요.');
    }
  };

  return (
    <div className="kakao-modal-backdrop" onClick={onClose}>
      <div className="kakao-modal-sheet rules-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kakao-modal-top">
          <span className="kakao-modal-title">
            {isIntro ? '📣 채팅방 게임 소개 · 유도 카드' : '📖 게임 규칙 설명서 카드'}
          </span>
          <button
            type="button"
            className="kakao-close-btn"
            onClick={onClose}
            aria-label="닫기"
          >
            ✕
          </button>
        </div>

        {/* 3장 카드 전환 탭: 게임 소개 / 기본 규칙 / 카톡 대결 룰 */}
        <div className="kakao-tab-row" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'intro'}
            className={`kakao-tab${tab === 'intro' ? ' active' : ''}`}
            onClick={() => {
              setTab('intro');
              setStatusMsg(null);
            }}
          >
            📣 게임 소개
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'basic'}
            className={`kakao-tab${tab === 'basic' ? ' active' : ''}`}
            onClick={() => {
              setTab('basic');
              setStatusMsg(null);
            }}
          >
            📖 기본 규칙
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'battle'}
            className={`kakao-tab${tab === 'battle' ? ' active' : ''}`}
            onClick={() => {
              setTab('battle');
              setStatusMsg(null);
            }}
          >
            ⚔️ 대결 룰
          </button>
        </div>

        {/* 비주얼 카드 미리보기 (중간 영역 독립 스크롤 + 상하 컴팩트) */}
        <div className="rules-card-scroll-area">
          <div className={`rules-card-preview tab-${tab}`}>
            <div
              className="kakao-card-ribbon"
              style={{ background: `linear-gradient(90deg, ${spec.accentFrom}, ${spec.accentTo})` }}
            />
            <div className={`rules-card-badge tab-${tab}`}>{spec.badge}</div>

            {isIntro && <div className="intro-hero-emojis">🍳 🍡 ⚡</div>}
            <h3 className={`rules-card-headline${isIntro ? ' intro' : ''}`}>{spec.headline}</h3>
            <p className={`rules-card-sub${isIntro ? ' intro' : ''}`}>{spec.subline}</p>

            {isIntro && spec.themeBadges && (
              <div className="intro-theme-chips">
                {spec.themeBadges.map((chip) => (
                  <span key={chip} className="intro-theme-chip">
                    {chip}
                  </span>
                ))}
              </div>
            )}

            <div className="rules-section-list">
              {spec.sections.map((sec) => (
                <div
                  key={sec.title}
                  className="rules-section-item"
                  style={{ borderLeftColor: sec.accent }}
                >
                  <div className="rules-section-title" style={{ color: sec.accent }}>
                    {sec.icon} {sec.title}
                  </div>
                  <ul className="rules-section-ul">
                    {sec.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {isIntro ? (
              <div className="intro-card-cta-banner">{spec.ctaLabel}</div>
            ) : (
              <div className="rules-card-tip">{spec.footerTip}</div>
            )}
          </div>
        </div>

        {statusMsg && <div className="invite-notice rules-status-notice">{statusMsg}</div>}

        <div className="kakao-modal-actions rules-modal-actions">
          <button type="button" className="btn-kakao btn-kakao-full rules-btn-main" onClick={handleShare}>
            {isIntro ? '💛 새 채팅방에 소개 카드 보내기' : '💛 채팅방으로 규칙 카드 보내기'}
          </button>
          <div className="cta-row dual">
            <button type="button" className="btn-secondary rules-btn-sub" onClick={handleDownload}>
              {isIntro ? '🖼️ 홍보 카드 저장' : '🖼️ 카드 저장'}
            </button>
            <button type="button" className="btn-secondary rules-btn-sub" onClick={handleCopyText}>
              {isIntro ? '📋 소개글+링크 복사' : '📋 요약 복사'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
