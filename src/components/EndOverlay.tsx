import type { EndSummary } from '../game/types';

interface EndOverlayProps {
  summary: EndSummary;
  onRestart: () => void;
}

export function EndOverlay({ summary, onRestart }: EndOverlayProps) {
  return (
    <div className="overlay">
      <div className="title-badge">{summary.reason}</div>
      <h2 className="end-heading">최종 점수</h2>
      <div className="result-score">{summary.finalScore.toLocaleString()}</div>
      <div className="new-record">
        {summary.isNewRecord
          ? '🎉 NEW BEST! 최고 기록을 경신했습니다!'
          : `최고 기록: ${summary.bestScore.toLocaleString()}점`}
      </div>
      <div className="rule-card rule-card-center">
        완성한 요리: <strong>🍲 {summary.stats.recipesCompleted}개</strong> &nbsp;|&nbsp; 최대 콤보:{' '}
        <strong>{summary.stats.maxCombo} COMBO</strong>
        <br />
        터뜨린 재료: <strong>{summary.stats.popped}개</strong> &nbsp;|&nbsp; 냄비 낙하:{' '}
        <strong>{summary.stats.dropped}개</strong>
      </div>
      <button type="button" className="btn-primary" onClick={onRestart}>
        다시 도전하기
      </button>
    </div>
  );
}
