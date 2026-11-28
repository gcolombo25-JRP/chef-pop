import { useState } from 'react';
import {
  downloadKakaoCardImage,
  getCardMeta,
  getChefRank,
  shareKakaoCard,
  type KakaoCardData,
  type KakaoCardKind,
} from '../game/shareCard';
import { BATTLE_SUB_MODES, DIFFICULTIES, THEMES } from '../game/themes';

interface KakaoCardModalProps {
  data: KakaoCardData;
  allowSwitchKind?: boolean;
  onChangeKind?: (kind: KakaoCardKind) => void;
  onClose: () => void;
}

export function KakaoCardModal({
  data,
  allowSwitchKind = false,
  onChangeKind,
  onClose,
}: KakaoCardModalProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const theme = THEMES[data.themeId];
  const diff = DIFFICULTIES[data.difficultyId];
  const sub = BATTLE_SUB_MODES.find((s) => s.id === data.battleSubMode);
  const meta = getCardMeta(data);
  const rank = getChefRank(data.score ?? 0);

  const handleShare = async () => {
    const res = await shareKakaoCard(data);
    if (res === 'shared-image') {
      setStatusMsg('💛 카드 이미지와 함께 공유했습니다!');
    } else if (res === 'shared-text') {
      setStatusMsg('💛 채팅방/공유 시트로 전송했습니다!');
    } else if (res === 'copied') {
      setStatusMsg('📋 카드 문구와 링크를 복사했어요! 채팅방에 붙여넣기 하세요.');
    }
  };

  const handleDownload = async () => {
    const ok = await downloadKakaoCardImage(data);
    setStatusMsg(ok ? '🖼️ 카드 이미지를 저장했어요! 채팅방에 사진으로 보내보세요.' : '저장 실패');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(meta.shareText);
      setStatusMsg('📋 문구와 링크를 복사했어요! 채팅방에 붙여넣기 하세요.');
    } catch {
      setStatusMsg('복사 권한이 없어 공유 버튼을 이용해 주세요.');
    }
  };

  return (
    <div className="kakao-modal-backdrop" onClick={onClose}>
      <div className="kakao-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kakao-modal-top">
          <span className="kakao-modal-title">💬 채팅방 공유 카드</span>
          <button
            type="button"
            className="kakao-close-btn"
            onClick={onClose}
            aria-label="닫기"
          >
            ✕
          </button>
        </div>

        {/* 종료 화면에서는 초청장 / 도전장 / 실력자랑 3종 카드 즉시 전환 가능 */}
        {allowSwitchKind && onChangeKind && (
          <div className="kakao-tab-row">
            <button
              type="button"
              className={`kakao-tab${data.kind === 'challenge' ? ' active' : ''}`}
              onClick={() => onChangeKind('challenge')}
            >
              ⚔️ 도전장
            </button>
            <button
              type="button"
              className={`kakao-tab${data.kind === 'brag' ? ' active' : ''}`}
              onClick={() => onChangeKind('brag')}
            >
              👑 실력 자랑
            </button>
            <button
              type="button"
              className={`kakao-tab${data.kind === 'invite' ? ' active' : ''}`}
              onClick={() => onChangeKind('invite')}
            >
              📩 초청장
            </button>
          </div>
        )}

        {/* 비주얼 카드 미리보기 */}
        <div className={`kakao-card-preview kind-${data.kind}`}>
          <div
            className="kakao-card-ribbon"
            style={{ background: `linear-gradient(90deg, ${meta.accentFrom}, ${meta.accentTo})` }}
          />
          <div className="kakao-card-badge">{meta.headerTag}</div>

          <div className="kakao-card-hero">
            <span className="kakao-card-emoji">
              {data.kind === 'invite'
                ? theme.vesselIcon
                : data.kind === 'challenge'
                  ? '⚔️'
                  : rank.badge}
            </span>
            <h3 className="kakao-card-headline">{meta.headline}</h3>
            <p className="kakao-card-sub">{meta.subline}</p>
          </div>

          <div className="kakao-card-body">
            {data.kind === 'invite' ? (
              <div className="kakao-card-invite-grid">
                <div className="kakao-stat-box">
                  <span className="kakao-stat-label">테마</span>
                  <span className="kakao-stat-val">
                    {theme.icon} {theme.label}
                  </span>
                </div>
                <div className="kakao-stat-box">
                  <span className="kakao-stat-label">식성</span>
                  <span className="kakao-stat-val">
                    {diff.icon} {diff.label}
                  </span>
                </div>
                <div className="kakao-stat-box">
                  <span className="kakao-stat-label">방식</span>
                  <span className="kakao-stat-val">
                    {sub?.icon} {sub?.label}
                  </span>
                </div>
                <div className="kakao-stat-box">
                  <span className="kakao-stat-label">방 / 시드</span>
                  <span className="kakao-stat-val">
                    {data.roomCode ? `#${data.roomCode}` : `#${data.seed}`}
                  </span>
                </div>
                <div className="kakao-stat-box kakao-stat-wide">
                  <span className="kakao-stat-label">⚖️ 공정 대결 룰</span>
                  <span className="kakao-stat-val">{meta.rulesLine}</span>
                </div>
              </div>
            ) : (
              <>
                <div className="kakao-card-score">{(data.score ?? 0).toLocaleString()}점</div>
                <div className="kakao-card-stats-row">
                  <span>
                    {theme.vesselIcon} 요리 <strong>{data.stats?.recipesCompleted ?? 0}</strong>개
                  </span>
                  <span>
                    🔥 최대 <strong>{data.stats?.maxCombo ?? 0}</strong>콤보
                  </span>
                  <span>
                    ✨ 재료 <strong>{data.stats?.popped ?? 0}</strong>개
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="kakao-card-footer-cta">
            {data.kind === 'invite'
              ? '👇 링크 눌러서 90초 요리 대결 수락!'
              : data.kind === 'challenge'
                ? '🔥 동일 보드에서 내 기록 깨기 도전!'
                : '✨ 스냅팝 90 지금 바로 플레이하기!'}
          </div>
        </div>

        {statusMsg && <div className="invite-notice">{statusMsg}</div>}

        <div className="kakao-modal-actions">
          <button type="button" className="btn-kakao btn-kakao-full" onClick={handleShare}>
            💛 채팅방으로 카드 보내기
          </button>
          <div className="cta-row dual">
            <button type="button" className="btn-secondary" onClick={handleDownload}>
              🖼️ 카드 저장
            </button>
            <button type="button" className="btn-secondary" onClick={handleCopyText}>
              📋 링크 복사
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
