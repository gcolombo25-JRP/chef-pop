import type { KakaoCardKind } from '../game/shareCard';
import { BATTLE_SUB_MODES, DIFFICULTIES, THEMES } from '../game/themes';
import type { EndSummary } from '../game/types';

interface EndOverlayProps {
  summary: EndSummary;
  onRestart: () => void;
  onExit: () => void;
  onOpenCard: (kind: KakaoCardKind) => void;
}

export function EndOverlay({ summary, onRestart, onExit, onOpenCard }: EndOverlayProps) {
  const theme = THEMES[summary.themeId];
  const diff = DIFFICULTIES[summary.difficultyId];
  const sub = BATTLE_SUB_MODES.find((s) => s.id === summary.battleSubMode);

  return (
    <div className="overlay">
      <div className="title-badge">{summary.reason}</div>
      <div className="end-meta-pills">
        <span>
          {theme.icon} {theme.label}
        </span>
        <span>·</span>
        <span>
          {diff.icon} {diff.label}
        </span>
        {summary.playMode === 'battle' && (
          <>
            <span>·</span>
            <span>
              {sub?.icon} {sub?.label}
            </span>
          </>
        )}
      </div>
      <h2 className="end-heading">최종 점수</h2>
      <div className="result-score">{summary.finalScore.toLocaleString()}</div>
      <div className="new-record">
        {summary.isNewRecord
          ? '🎉 NEW BEST! 최고 기록을 경신했습니다!'
          : `최고 기록: ${summary.bestScore.toLocaleString()}점`}
      </div>
      <div className="rule-card rule-card-center">
        완성한 요리: <strong>{theme.vesselIcon} {summary.stats.recipesCompleted}개</strong>{' '}
        &nbsp;|&nbsp; 최대 콤보: <strong>{summary.stats.maxCombo} COMBO</strong>
        <br />
        터뜨린 재료: <strong>{summary.stats.popped}개</strong> &nbsp;|&nbsp; 낙하 투입:{' '}
        <strong>{summary.stats.dropped}개</strong>
      </div>

      <div className="end-actions">
        {/* [다시 도전하기] 옆에 [종 료] 버튼 배치 */}
        <div className="cta-row dual">
          <button type="button" className="btn-primary btn-cta-main" onClick={onRestart}>
            🔥 다시 도전하기
          </button>
          <button type="button" className="btn-exit" onClick={onExit}>
            🚪 종 료
          </button>
        </div>

        {/* 카드형 카톡 도전장 / 카톡 실력 자랑 */}
        <div className="cta-row dual">
          <button
            type="button"
            className="btn-kakao-challenge"
            onClick={() => onOpenCard('challenge')}
          >
            ⚔️ 카톡 도전장
          </button>
          <button type="button" className="btn-kakao" onClick={() => onOpenCard('brag')}>
            👑 실력 자랑
          </button>
        </div>
      </div>
    </div>
  );
}
