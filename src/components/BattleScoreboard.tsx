import { useEffect, useState } from 'react';
import { formatRulesSummary, formatScoringLabel } from '../game/invite';
import { THEMES } from '../game/themes';
import type { BattleRoomScoreboard } from '../lib/supabase';

interface BattleScoreboardProps {
  scoreboard: BattleRoomScoreboard;
  playerId: string;
  compact?: boolean;
}

function formatRemaining(expiresAt: string, nowMs: number): string {
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  if (diffMs <= 0) return '마감됨';
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}일 ${hours}시간 남음`;
  if (hours > 0) return `${hours}시간 ${mins}분 남음`;
  return `${mins}분 ${String(secs).padStart(2, '0')}초 남음`;
}

export function BattleScoreboard({ scoreboard, playerId, compact = false }: BattleScoreboardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { room, players, teams, coop } = scoreboard;
  const theme = THEMES[room.themeId];
  const isClosed = room.isExpired || new Date(room.expiresAt).getTime() <= nowMs;

  useEffect(() => {
    if (isClosed) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isClosed]);

  const rulesText = formatRulesSummary({
    maxAttempts: room.maxAttempts,
    scoringMode: room.scoringMode,
    durationMinutes: room.durationMinutes,
    stopOnTarget: room.stopOnTarget,
    targetScore: room.targetScore ?? undefined,
  });

  const scoringShort = formatScoringLabel(room.scoringMode);
  const visiblePlayers = compact ? players.slice(0, 6) : players;
  const myEntry = players.find((p) => p.playerId === playerId) ?? null;
  const myTeam = myEntry?.team ?? 'red';
  const oppTeam = myTeam === 'red' ? 'blue' : 'red';
  const myTeamIcon = myTeam === 'red' ? '🔴' : '🔵';
  const oppTeamIcon = oppTeam === 'red' ? '🔴' : '🔵';
  const ourTeamStats = teams ? (myTeam === 'red' ? teams.red : teams.blue) : null;
  const oppTeamStats = teams ? (oppTeam === 'red' ? teams.red : teams.blue) : null;
  const topOpponent = players.find((p) => p.playerId !== playerId) ?? null;

  return (
    <div className={`battle-board-card${compact ? ' compact' : ''}`}>
      <div className="battle-board-header">
        <span className="battle-board-code">⚔️ 방 #{room.roomCode}</span>
        <span className={`battle-timer-pill${isClosed ? ' closed' : ''}`}>
          {isClosed ? '🔒 결과 확정' : `⏱ ${formatRemaining(room.expiresAt, nowMs)}`}
        </span>
      </div>
      <div className="battle-board-rules">⚖️ {rulesText}</div>

      {/* 내점수 · 우리팀점수 · 상대팀점수 3단 요약 */}
      <div className="sb-triple-row">
        <div className="sb-triple-box mine">
          <span className="sb-triple-k">👤 내점수</span>
          <span className="sb-triple-v">
            {myEntry ? myEntry.countedScore.toLocaleString() : '-'}
          </span>
        </div>

        {teams && ourTeamStats && oppTeamStats ? (
          <>
            <div className={`sb-triple-box our${teams.winner === myTeam ? ' win' : ''}`}>
              <span className="sb-triple-k">{myTeamIcon} 우리팀</span>
              <span className="sb-triple-v">{ourTeamStats.avgScore.toLocaleString()}</span>
            </div>
            <div className={`sb-triple-box opp${teams.winner === oppTeam ? ' win' : ''}`}>
              <span className="sb-triple-k">{oppTeamIcon} 상대팀</span>
              <span className="sb-triple-v">{oppTeamStats.avgScore.toLocaleString()}</span>
            </div>
          </>
        ) : coop ? (
          <>
            <div className="sb-triple-box our win">
              <span className="sb-triple-k">🤝 우리팀 합산</span>
              <span className="sb-triple-v">{coop.totalScore.toLocaleString()}</span>
            </div>
            <div className="sb-triple-box opp">
              <span className="sb-triple-k">🎯 다음 등급</span>
              <span className="sb-triple-v">{coop.nextTarget.toLocaleString()}</span>
            </div>
          </>
        ) : (
          <>
            <div className="sb-triple-box our">
              <span className="sb-triple-k">📊 내 순위</span>
              <span className="sb-triple-v">{myEntry ? `${myEntry.rankNo}위` : '-'}</span>
            </div>
            <div className="sb-triple-box opp">
              <span className="sb-triple-k">
                🏆 {topOpponent ? topOpponent.nickname : '상대 1위'}
              </span>
              <span className="sb-triple-v">
                {topOpponent ? topOpponent.countedScore.toLocaleString() : '-'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* 팀전(2:2 / 3:3) 스코어 비교 */}
      {teams && (
        <div className="team-vs-box">
          <div className={`team-side red${teams.winner === 'red' ? ' winner' : ''}`}>
            <div className="team-side-title">
              🔴 레드팀 ({teams.red.count}/{teams.capacity})
            </div>
            <div className="team-side-avg">{teams.red.avgScore.toLocaleString()}점</div>
            <div className="team-side-sub">평균 · 총합 {teams.red.sumScore.toLocaleString()}</div>
          </div>
          <div className="team-vs-mid">
            {teams.winner === 'red'
              ? '🔴 승'
              : teams.winner === 'blue'
                ? '🔵 승'
                : teams.winner === 'draw'
                  ? '🤝 무'
                  : 'VS'}
          </div>
          <div className={`team-side blue${teams.winner === 'blue' ? ' winner' : ''}`}>
            <div className="team-side-title">
              🔵 블루팀 ({teams.blue.count}/{teams.capacity})
            </div>
            <div className="team-side-avg">{teams.blue.avgScore.toLocaleString()}점</div>
            <div className="team-side-sub">평균 · 총합 {teams.blue.sumScore.toLocaleString()}</div>
          </div>
        </div>
      )}

      {/* 단체전(협동전) 공동 미션 현황 */}
      {coop && (
        <div className="coop-box">
          <div className="coop-top">
            <span className="coop-tier">{coop.tier}</span>
            <span className="coop-total">{coop.totalScore.toLocaleString()}점</span>
          </div>
          <div className="coop-bar-bg">
            <div
              className="coop-bar-fill"
              style={{ width: `${Math.min(100, Math.round((coop.totalScore / coop.nextTarget) * 100))}%` }}
            />
          </div>
          <div className="coop-meta">
            참여 {coop.participantCount}명 · 합산 요리 {theme.vesselIcon} {coop.totalRecipes}개 · 목표{' '}
            {coop.nextTarget.toLocaleString()}점
          </div>
        </div>
      )}

      {/* 참가자 순위표 */}
      {visiblePlayers.length === 0 ? (
        <div className="rank-empty">아직 참가 기록이 없습니다. 첫 도전을 시작해 보세요!</div>
      ) : (
        <div className="rank-list">
          {visiblePlayers.map((entry) => {
            const attemptText =
              room.maxAttempts > 0
                ? `${entry.attemptsUsed}/${room.maxAttempts}회`
                : `${entry.attemptsCompleted}회`;
            return (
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
                  {entry.team === 'red' ? '🔴 ' : entry.team === 'blue' ? '🔵 ' : ''}
                  {entry.nickname}
                  {entry.playerId === playerId ? ' (나)' : ''}
                </span>
                <span className="rank-meta">
                  {attemptText} · {scoringShort}
                </span>
                <span className="rank-score">{entry.countedScore.toLocaleString()}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
