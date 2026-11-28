import { useEffect, useState } from 'react';
import { DIFFICULTIES, DIFFICULTY_LIST, THEMES, THEME_LIST } from '../game/themes';
import type { DifficultyId, ThemeId } from '../game/types';
import {
  fetchLeaderboard,
  isSupabaseConfigured,
  type BattleRoomScoreboard,
  type LeaderboardEntry,
} from '../lib/supabase';
import { BattleScoreboard } from './BattleScoreboard';

interface LeaderboardModalProps {
  initialThemeId: ThemeId;
  initialDifficultyId: DifficultyId;
  playerId: string;
  roomScoreboard?: BattleRoomScoreboard | null;
  onClose: () => void;
}

export function LeaderboardModal({
  initialThemeId,
  initialDifficultyId,
  playerId,
  roomScoreboard,
  onClose,
}: LeaderboardModalProps) {
  const [themeId, setThemeId] = useState<ThemeId>(initialThemeId);
  const [difficultyId, setDifficultyId] = useState<DifficultyId>(initialDifficultyId);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const theme = THEMES[themeId];
  const diff = DIFFICULTIES[difficultyId];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchLeaderboard(themeId, difficultyId, 20).then((rows) => {
      if (cancelled) return;
      setEntries(rows);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [themeId, difficultyId]);

  const myEntry = entries.find((e) => e.playerId === playerId) ?? null;

  return (
    <div className="kakao-modal-backdrop" onClick={onClose}>
      <div className="kakao-modal-sheet leaderboard-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kakao-modal-top">
          <span className="kakao-modal-title">🏆 전체 리더보드 (TOP 20)</span>
          <button
            type="button"
            className="kakao-close-btn"
            onClick={onClose}
            aria-label="닫기"
          >
            ✕
          </button>
        </div>

        {/* 테마 필터 */}
        <div className="lb-filter-row lb-grid-3">
          {THEME_LIST.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`lb-filter-btn${themeId === t.id ? ' active' : ''}`}
              onClick={() => setThemeId(t.id)}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* 식성 필터 */}
        <div className="lb-filter-row lb-grid-4">
          {DIFFICULTY_LIST.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`lb-filter-btn diff-${d.id}${difficultyId === d.id ? ' active' : ''}`}
              onClick={() => setDifficultyId(d.id)}
            >
              {d.icon} {d.label}
            </button>
          ))}
        </div>

        {/* 현재 대결방이 있으면 상단에 함께 표시 */}
        {roomScoreboard && (
          <BattleScoreboard scoreboard={roomScoreboard} playerId={playerId} compact />
        )}

        <div className="lb-board-box">
          <div className="lb-board-header">
            <span>
              {theme.icon} {theme.label} · {diff.icon} {diff.label}
            </span>
            {myEntry && <span className="lb-my-rank">내 순위 {myEntry.rankNo}위</span>}
          </div>

          {!isSupabaseConfigured ? (
            <div className="rank-empty">DB 연결 설정 후 실시간 리더보드가 표시됩니다.</div>
          ) : loading ? (
            <div className="rank-empty">리더보드 불러오는 중...</div>
          ) : entries.length === 0 ? (
            <div className="rank-empty">
              아직 등록된 기록이 없습니다. 첫 1등 주인공이 되어 보세요!
            </div>
          ) : (
            <div className="rank-list lb-rank-list">
              {entries.map((entry) => (
                <div
                  key={entry.playerId}
                  className={`rank-row lb-rank-row${entry.playerId === playerId ? ' is-me' : ''}`}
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
                  <span className="rank-name lb-rank-name">
                    {entry.nickname}
                    {entry.playerId === playerId ? ' (나)' : ''}
                  </span>
                  <span className="rank-meta">
                    {theme.vesselIcon}
                    {entry.recipesCompleted} · {entry.maxCombo}C
                  </span>
                  <span className="rank-score lb-rank-score">{entry.score.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="btn-secondary btn-lb-close" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  );
}
