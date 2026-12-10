import { memo } from 'react';
import type { BattleScoringMode, BattleSubMode, BattleTeam, PlayMode } from '../game/types';
import type { BattleRoomPlayerEntry, BattleRoomScoreboard } from '../lib/supabase';

function projectLivePlayerScore(
  myEntry: BattleRoomPlayerEntry | null,
  currentScore: number,
  scoringMode: BattleScoringMode,
): number {
  const prevCompleted = myEntry?.attemptsCompleted ?? 0;
  if (!myEntry || prevCompleted <= 0) return currentScore;
  if (scoringMode === 'best') return Math.max(myEntry.bestScore, currentScore);
  if (scoringMode === 'avg') {
    return Math.round((myEntry.avgScore * prevCompleted + currentScore) / (prevCompleted + 1));
  }
  return currentScore;
}

interface BattleLiveBarProps {
  playMode: PlayMode;
  battleSubMode: BattleSubMode;
  currentScore: number;
  timeLeftSec?: number;
  ghostPaceEnabled?: boolean;
  team?: BattleTeam;
  playerId: string;
  roomScoreboard: BattleRoomScoreboard | null;
}

function interpolateGhostScore(
  entry: BattleRoomPlayerEntry | null,
  elapsedSec: number,
): number | null {
  if (!entry || entry.attemptsCompleted <= 0) return null;
  const splits = entry.scoreSplits;
  if (splits && splits.length > 0) {
    const t = Math.max(0, Math.min(90, elapsedSec));
    const idx = Math.floor(t / 15);
    if (idx <= 0) {
      return Math.round((splits[0] ?? entry.countedScore) * (t / 15));
    }
    if (idx >= splits.length) {
      return splits[splits.length - 1] ?? entry.countedScore;
    }
    const prev = splits[idx - 1] ?? 0;
    const next = splits[idx] ?? prev;
    const frac = (t - idx * 15) / 15;
    return Math.round(prev + (next - prev) * frac);
  }
  // 구간 기록이 없는 과거 데이터는 90초 선형 추정
  const ratio = Math.max(0, Math.min(1, elapsedSec / 90));
  return Math.round(entry.countedScore * ratio);
}

export const BattleLiveBar = memo(function BattleLiveBar({
  playMode,
  battleSubMode,
  currentScore,
  timeLeftSec = 90,
  ghostPaceEnabled = false,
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
    const oppTeamData = oppTeam === 'red' ? teams?.red : teams?.blue;
    const scoringMode = roomScoreboard?.room.scoringMode ?? 'best';
    const otherCompleted = (roomScoreboard?.players ?? []).filter(
      (p) => p.team === myTeam && p.playerId !== playerId && p.attemptsCompleted > 0,
    );
    const otherTeammatesSum = otherCompleted.reduce((acc, p) => acc + p.countedScore, 0);
    const projectedMyScore = projectLivePlayerScore(myEntry, currentScore, scoringMode);
    const liveMyTeamSum = otherTeammatesSum + projectedMyScore;
    const liveMyTeamAvg = Math.round(liveMyTeamSum / (otherCompleted.length + 1));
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
    const scoringMode = roomScoreboard?.room.scoringMode ?? 'best';
    const projectedMyScore = projectLivePlayerScore(myEntry, currentScore, scoringMode);
    const liveCoopTotal = Math.max(0, baseTotal - myPrevCounted) + projectedMyScore;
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
  const elapsedSec = Math.max(0, 90 - timeLeftSec);
  const ghostPaceScore = ghostPaceEnabled ? interpolateGhostScore(topOpponent, elapsedSec) : null;
  const compareTarget = ghostPaceScore !== null ? ghostPaceScore : oppScore;
  const diff = currentScore - compareTarget;

  return (
    <div className="battle-live-bar">
      <div className="blb-cell mine">
        <span className="blb-label">👤 내점수</span>
        <span className="blb-val">{currentScore.toLocaleString()}</span>
      </div>
      <div className={`blb-cell our-team${diff >= 0 && currentScore > 0 ? ' lead' : ''}`}>
        <span className="blb-label">{ghostPaceScore !== null ? '🏃 고스트 페이스' : '⚔️ 격차'}</span>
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
          {ghostPaceScore !== null ? '👻 동시점 상대' : `🏆 ${topOpponent ? topOpponent.nickname : '상대 1위'}`}
        </span>
        <span className="blb-val">{compareTarget.toLocaleString()}</span>
      </div>
    </div>
  );
});
