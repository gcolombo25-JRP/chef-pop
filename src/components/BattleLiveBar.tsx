import { memo } from 'react';
import type { BattleSubMode, BattleTeam, PlayMode } from '../game/types';
import type { BattleRoomScoreboard } from '../lib/supabase';

interface BattleLiveBarProps {
  playMode: PlayMode;
  battleSubMode: BattleSubMode;
  currentScore: number;
  team?: BattleTeam;
  playerId: string;
  roomScoreboard: BattleRoomScoreboard | null;
}

export const BattleLiveBar = memo(function BattleLiveBar({
  playMode,
  battleSubMode,
  currentScore,
  team,
  playerId,
  roomScoreboard,
}: BattleLiveBarProps) {
  if (playMode !== 'battle') return null;

  const myEntry = roomScoreboard?.players.find((p) => p.playerId === playerId) ?? null;
  const myTeam: BattleTeam = myEntry?.team ?? team ?? 'red';
  const oppTeam: BattleTeam = myTeam === 'red' ? 'blue' : 'red';
  const myTeamIcon = myTeam === 'red' ? '🔴' : '🔵';
  const oppTeamIcon = oppTeam === 'red' ? '🔴' : '🔵';

  if (battleSubMode === '2v2' || battleSubMode === '3v3') {
    const teams = roomScoreboard?.teams;
    const myTeamData = myTeam === 'red' ? teams?.red : teams?.blue;
    const oppTeamData = oppTeam === 'red' ? teams?.red : teams?.blue;

    const myPrevCounted = myEntry?.countedScore ?? 0;
    const myPrevCompleted = (myEntry?.attemptsCompleted ?? 0) > 0;
    const otherTeammatesSum = Math.max(0, (myTeamData?.sumScore ?? 0) - myPrevCounted);
    const otherTeammatesCount = Math.max(
      0,
      (myTeamData?.count ?? 0) - (myPrevCompleted ? 1 : 0),
    );
    const liveMyTeamSum = otherTeammatesSum + currentScore;
    const liveMyTeamAvg = Math.round(liveMyTeamSum / (otherTeammatesCount + 1));
    const oppAvg = oppTeamData?.avgScore ?? 0;
    const isLeading = liveMyTeamAvg > oppAvg;
    const isBehind = oppAvg > liveMyTeamAvg;

    return (
      <div className="battle-live-bar">
        <div className="blb-cell mine">
          <span className="blb-label">👤 내점수</span>
          <span className="blb-val">{currentScore.toLocaleString()}</span>
        </div>
        <div className={`blb-cell our-team${isLeading ? ' lead' : ''}`}>
          <span className="blb-label">{myTeamIcon} 우리팀</span>
          <span className="blb-val">{liveMyTeamAvg.toLocaleString()}</span>
        </div>
        <div className={`blb-cell opp-team${isBehind ? ' lead' : ''}`}>
          <span className="blb-label">{oppTeamIcon} 상대팀</span>
          <span className="blb-val">{oppAvg.toLocaleString()}</span>
        </div>
      </div>
    );
  }

  if (battleSubMode === 'coop') {
    const baseTotal = roomScoreboard?.coop?.totalScore ?? 0;
    const myPrevCounted = myEntry?.countedScore ?? 0;
    const liveCoopTotal = Math.max(0, baseTotal - myPrevCounted) + currentScore;
    const tier = roomScoreboard?.coop?.tier ?? '🔥 협동전';

    return (
      <div className="battle-live-bar">
        <div className="blb-cell mine">
          <span className="blb-label">👤 내점수</span>
          <span className="blb-val">{currentScore.toLocaleString()}</span>
        </div>
        <div className="blb-cell our-team lead">
          <span className="blb-label">🤝 우리팀 합산</span>
          <span className="blb-val">{liveCoopTotal.toLocaleString()}</span>
        </div>
        <div className="blb-cell opp-team">
          <span className="blb-label">👑 등급</span>
          <span className="blb-val blb-tier">{tier}</span>
        </div>
      </div>
    );
  }

  // 개인전 (1v1)
  const topOpponent =
    roomScoreboard?.players.find((p) => p.playerId !== playerId) ?? null;
  const oppScore = topOpponent?.countedScore ?? 0;
  const diff = currentScore - oppScore;

  return (
    <div className="battle-live-bar">
      <div className="blb-cell mine">
        <span className="blb-label">👤 내점수</span>
        <span className="blb-val">{currentScore.toLocaleString()}</span>
      </div>
      <div className={`blb-cell our-team${diff >= 0 && currentScore > 0 ? ' lead' : ''}`}>
        <span className="blb-label">⚔️ 격차</span>
        <span className="blb-val">
          {oppScore === 0
            ? '선두'
            : diff >= 0
              ? `+${diff.toLocaleString()}`
              : diff.toLocaleString()}
        </span>
      </div>
      <div className={`blb-cell opp-team${diff < 0 ? ' lead' : ''}`}>
        <span className="blb-label">
          🏆 {topOpponent ? topOpponent.nickname : '상대 1위'}
        </span>
        <span className="blb-val">{oppScore.toLocaleString()}</span>
      </div>
    </div>
  );
});
