import type { KakaoCardKind } from '../game/shareCard';
import { BATTLE_SUB_MODES, DIFFICULTIES, THEMES } from '../game/themes';
import type { EndSummary } from '../game/types';
import type { LeaderboardEntry, SubmitRecordResult } from '../lib/supabase';

export type RecordSyncStatus = 'idle' | 'saving' | 'synced' | 'local' | 'error';

interface EndOverlayProps {
  summary: EndSummary;
  playerId: string;
  syncStatus: RecordSyncStatus;
  syncResult: SubmitRecordResult | null;
  seedRankings: readonly LeaderboardEntry[];
  onRestart: () => void;
  onExit: () => void;
  onOpenCard: (kind: KakaoCardKind) => void;
}

export function EndOverlay({
  summary,
  playerId,
  syncStatus,
  syncResult,
  seedRankings,
  onRestart,
  onExit,
  onOpenCard,
}: EndOverlayProps) {
  const theme = THEMES[summary.themeId];
  const diff = DIFFICULTIES[summary.difficultyId];
  const sub = BATTLE_SUB_MODES.find((s) => s.id === summary.battleSubMode);

  const renderSyncBadge = () => {
    if (syncStatus === 'saving') {
      return <div className="sync-badge saving">☁️ 기록 저장 중...</div>;
    }
    if (syncStatus === 'synced' && syncResult) {
      const rankParts: string[] = ['☁️ 기록 저장 완료'];
      if (syncResult.boardRank) {
        rankParts.push(`전체 ${syncResult.boardRank}위`);
      }
      if (
        (summary.playMode === 'battle' || (syncResult.seedTotalPlayers ?? 0) > 1) &&
        syncResult.seedRank &&
        syncResult.seedTotalPlayers
      ) {
        rankParts.push(`시드 #${summary.seed} (${syncResult.seedRank}/${syncResult.seedTotalPlayers}위)`);
      }
      return <div className="sync-badge synced">{rankParts.join(' · ')}</div>;
    }
    if (syncStatus === 'local') {
      return <div className="sync-badge local">💾 로컬 저장 완료</div>;
    }
    if (syncStatus === 'error') {
      return <div className="sync-badge error">💾 로컬 저장됨 (DB 연결 대기)</div>;
    }
    return null;
  };

  return (
    <div className="overlay">
      <div className="overlay-inner">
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

        {renderSyncBadge()}

        <div className="rule-card rule-card-center">
          완성한 요리: <strong>{theme.vesselIcon} {summary.stats.recipesCompleted}개</strong>{' '}
          &nbsp;|&nbsp; 최대 콤보: <strong>{summary.stats.maxCombo} COMBO</strong>
          <br />
          터뜨린 재료: <strong>{summary.stats.popped}개</strong> &nbsp;|&nbsp; 낙하 투입:{' '}
          <strong>{summary.stats.dropped}개</strong>
        </div>

        {seedRankings.length > 0 && (
          <div className="end-rank-card">
            <div className="end-rank-title">⚔️ 시드 #{summary.seed} 실시간 대결 순위</div>
            <div className="rank-list">
              {seedRankings.slice(0, 5).map((entry) => (
                <div
                  key={entry.playerId}
                  className={`rank-row${entry.playerId === playerId ? ' is-me' : ''}`}
                >
                  <span className={`rank-no rank-${entry.rankNo}`}>
                    {entry.rankNo === 1
                      ? '🥇'
                      : entry.rankNo === 2
                        ? '🥈'
                        : entry.rankNo === 3
                          ? '🥉'
                          : `${entry.rankNo}위`}
                  </span>
                  <span className="rank-name">
                    {entry.nickname}
                    {entry.playerId === playerId ? ' (나)' : ''}
                  </span>
                  <span className="rank-score">{entry.score.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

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
    </div>
  );
}
