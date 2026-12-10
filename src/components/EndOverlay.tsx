import { useState } from 'react';
import { formatScoringLabel } from '../game/invite';
import { shareKakaoCard, type KakaoCardKind } from '../game/shareCard';
import { BATTLE_SUB_MODES, DIFFICULTIES, THEMES } from '../game/themes';
import type { EndSummary } from '../game/types';
import {
  describeRejectReason,
  type BattleRoomScoreboard,
  type LeaderboardEntry,
  type SubmitRecordResult,
} from '../lib/supabase';
import { BattleScoreboard } from './BattleScoreboard';

export type RecordSyncStatus = 'idle' | 'saving' | 'synced' | 'local' | 'error';

interface EndOverlayProps {
  summary: EndSummary;
  playerId: string;
  syncStatus: RecordSyncStatus;
  syncResult: SubmitRecordResult | null;
  roomScoreboard: BattleRoomScoreboard | null;
  seedRankings: readonly LeaderboardEntry[];
  onRestart: () => void;
  onStartManualFromDemo?: () => void;
  onExit: () => void;
  onOpenCard: (kind: KakaoCardKind) => void;
  onOpenLeaderboard: () => void;
}

export function EndOverlay({
  summary,
  playerId,
  syncStatus,
  syncResult,
  roomScoreboard,
  seedRankings,
  onRestart,
  onStartManualFromDemo,
  onExit,
  onOpenCard,
  onOpenLeaderboard,
}: EndOverlayProps) {
  const theme = THEMES[summary.themeId];
  const diff = DIFFICULTIES[summary.difficultyId];
  const sub = BATTLE_SUB_MODES.find((s) => s.id === summary.battleSubMode);
  const [quickShareMsg, setQuickShareMsg] = useState<string | null>(null);

  const handleQuickShare = async () => {
    const res = await shareKakaoCard({
      kind: 'challenge',
      themeId: summary.themeId,
      difficultyId: summary.difficultyId,
      playMode: summary.playMode,
      battleSubMode: summary.battleSubMode,
      battleRules: roomScoreboard
        ? {
            maxAttempts: roomScoreboard.room.maxAttempts,
            scoringMode: roomScoreboard.room.scoringMode,
            durationMinutes: roomScoreboard.room.durationMinutes,
            stopOnTarget: roomScoreboard.room.stopOnTarget,
            targetScore: roomScoreboard.room.targetScore ?? undefined,
          }
        : undefined,
      roomCode: roomScoreboard?.room.roomCode,
      seed: summary.seed,
      score: summary.finalScore,
      bestScore: summary.bestScore,
      stats: summary.stats,
      chefTitle: summary.chefTitle,
      funFeatures: summary.funFeatures,
    });
    if (res === 'shared-image' || res === 'shared-text') {
      setQuickShareMsg('💛 채팅방 공유를 열었어요!');
    } else if (res === 'copied') {
      setQuickShareMsg('📋 도전 문구와 링크를 복사했어요! 채팅방에 붙여넣기 하세요.');
    } else {
      setQuickShareMsg('⚠️ 브라우저에서 공유/복사를 지원하지 않아 카드 이미지 저장을 이용해 주세요.');
    }
  };

  const myRoomEntry = roomScoreboard?.players.find((p) => p.playerId === playerId) ?? null;
  const maxAttempts = roomScoreboard?.room.maxAttempts ?? 0;
  const remainingAttempts =
    maxAttempts > 0 ? Math.max(0, maxAttempts - (myRoomEntry?.attemptsUsed ?? 0)) : null;
  const isRoomClosed = Boolean(roomScoreboard?.room.isExpired);
  const isAttemptsExhausted = Boolean(
    roomScoreboard && maxAttempts > 0 && (myRoomEntry?.attemptsUsed ?? 0) >= maxAttempts,
  );
  const canRetry = !isRoomClosed && !isAttemptsExhausted;

  // 이번 판 성공한 레시피별 완성 횟수 집계
  const completedRecipeEntries = (() => {
    const counts = new Map<string, number>();
    for (const id of summary.completedRecipeIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([id, count]) => {
      const def = theme.recipes.find((r) => r.id === id);
      return {
        id,
        icon: def?.icon ?? theme.vesselIcon,
        name: def?.name ?? id,
        count,
      };
    });
  })();

  const bd = summary.scoreBreakdown;
  const breakdownRows = [
    { label: '💥 재료 팝 (폭탄·레이저 포함)', value: bd.pop },
    { label: '🔥 콤보 보너스', value: bd.combo },
    { label: `${theme.vesselIcon} ${theme.vesselLabel} 낙하 투입`, value: bd.drop },
    { label: '✨ 레시피 완성 (+50% 보너스)', value: bd.recipe },
    ...(bd.bonus > 0 ? [{ label: '🏆 올클리어 보너스', value: bd.bonus }] : []),
  ];

  const renderSyncBadge = () => {
    if (summary.isDemo) {
      return <div className="sync-badge local">🤖 데모 자동 플레이 결과 (랭킹·기록 미반영)</div>;
    }
    if (syncStatus === 'saving') {
      return <div className="sync-badge saving">☁️ 기록 저장 및 순위 집계 중...</div>;
    }
    if (syncStatus === 'synced' && syncResult) {
      if (syncResult.roomRejectReason) {
        return (
          <div className="sync-badge error">
            {describeRejectReason(syncResult.roomRejectReason)} (개인 기록은 저장됨)
          </div>
        );
      }
      const rankParts: string[] = ['☁️ 기록 저장 완료'];
      if (syncResult.roomAccepted && syncResult.roomRank && syncResult.roomTotalPlayers) {
        const scoringLabel = roomScoreboard
          ? formatScoringLabel(roomScoreboard.room.scoringMode)
          : '인정';
        rankParts.push(
          `대결방 ${syncResult.roomRank}/${syncResult.roomTotalPlayers}위 (${scoringLabel} ${(syncResult.roomCountedScore ?? summary.finalScore).toLocaleString()}점)`,
        );
      } else if (syncResult.boardRank) {
        rankParts.push(`전체 ${syncResult.boardRank}위`);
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
        {/* 상단 결과 요약 카드 (컴팩트 1블록) */}
        <div className="end-hero-card">
          <div className="end-hero-top">
            <span className="title-badge end-reason-badge">{summary.reason}</span>
            <span className="end-meta-pills">
              {theme.icon} {theme.label} · {diff.icon} {diff.label}
              {summary.playMode === 'battle' && sub ? ` · ${sub.icon} ${sub.label}` : ''}
            </span>
          </div>
          <div className="end-hero-score-row">
            <span className="end-heading end-heading-lg">최종 점수</span>
            <span className="result-score result-score-xl">
              {summary.finalScore.toLocaleString()}점
            </span>
          </div>
          <div className="new-record new-record-lg">
            {summary.isNewRecord
              ? '🎉 NEW BEST! 최고 기록 경신!'
              : `🏆 최고 기록: ${summary.bestScore.toLocaleString()}점`}
          </div>
          <div className="chef-title-banner" style={{ borderColor: summary.chefTitle.color }}>
            <span className="chef-title-badge">{summary.chefTitle.badge}</span>
            <div className="chef-title-text">
              <strong style={{ color: summary.chefTitle.color }}>{summary.chefTitle.title}</strong>
              <span>{summary.chefTitle.subtitle}</span>
            </div>
          </div>
          {renderSyncBadge()}
        </div>

        {/* 성공한 레시피 목록 */}
        <div className="end-detail-card">
          <div className="end-detail-title">
            {theme.vesselIcon} 성공한 레시피 ({summary.stats.recipesCompleted}개 완성)
          </div>
          {completedRecipeEntries.length === 0 ? (
            <div className="end-recipe-empty">
              아직 완성한 레시피가 없습니다. 다음 판엔 상단 재료를 먼저 노려보세요!
            </div>
          ) : (
            <div className="end-recipe-chips">
              {completedRecipeEntries.map((item) => (
                <span key={item.id} className="end-recipe-chip">
                  <span>{item.icon}</span>
                  <span>{item.name}</span>
                  {item.count > 1 && <span className="end-recipe-cnt">×{item.count}</span>}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 득점 명세 */}
        <div className="end-detail-card">
          <div className="end-detail-title">
            📊 득점 명세{' '}
            <span className="end-detail-sub">
              (최대 {summary.stats.maxCombo}콤보 · 팝 {summary.stats.popped}개 · 낙하{' '}
              {summary.stats.dropped}개)
            </span>
          </div>
          {(summary.stats.bankShots > 0 ||
            summary.stats.vipCompleted > 0 ||
            summary.stats.fusionsUsed > 0 ||
            summary.stats.hourglassDrops > 0 ||
            summary.stats.perfectOrders > 0 ||
            summary.stats.clutchSaves > 0) && (
            <div className="end-fun-tags">
              {summary.stats.bankShots > 0 && <span>🎱 뱅크샷 {summary.stats.bankShots}</span>}
              {summary.stats.perfectOrders > 0 && <span>✨ 황금순서 {summary.stats.perfectOrders}</span>}
              {summary.stats.vipCompleted > 0 && <span>👑 VIP {summary.stats.vipCompleted}</span>}
              {summary.stats.fusionsUsed > 0 && <span>🧪 합체 {summary.stats.fusionsUsed}</span>}
              {summary.stats.hourglassDrops > 0 && <span>⏱️ 모래시계 {summary.stats.hourglassDrops}</span>}
              {summary.stats.clutchSaves > 0 && <span>🛡️ 기사회생 {summary.stats.clutchSaves}</span>}
            </div>
          )}
          <div className="end-breakdown-list">
            {breakdownRows.map((row) => (
              <div key={row.label} className="end-breakdown-row">
                <span className="end-bd-label">{row.label}</span>
                <span className="end-bd-val">+{row.value.toLocaleString()}점</span>
              </div>
            ))}
            <div className="end-breakdown-total">
              <span>합계 (식성 {diff.scoreMultiplier}배·피버 2배 반영)</span>
              <span>{summary.finalScore.toLocaleString()}점</span>
            </div>
          </div>
        </div>

        {/* 공정 대결방 스코어보드 */}
        {roomScoreboard ? (
          <div className="end-board-wrap">
            <BattleScoreboard scoreboard={roomScoreboard} playerId={playerId} compact />
          </div>
        ) : (
          seedRankings.length > 0 && (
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
          )
        )}

        <div className="end-actions">
          {/* [다시 도전하기] 옆에 [종 료] 버튼 배치 */}
          <div className="cta-row dual">
            {summary.isDemo && onStartManualFromDemo ? (
              <button
                type="button"
                className="btn-primary btn-cta-main"
                onClick={onStartManualFromDemo}
              >
                🎮 직접 플레이하기
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary btn-cta-main"
                disabled={!canRetry}
                onClick={onRestart}
              >
                {isRoomClosed
                  ? '🔒 대결 마감됨'
                  : isAttemptsExhausted
                    ? '🚫 남은 횟수 0회 (완료)'
                    : remainingAttempts !== null
                      ? `🔥 다시 도전 (남은 ${remainingAttempts}회)`
                      : '🔥 다시 도전하기'}
              </button>
            )}
            <button type="button" className="btn-exit" onClick={onExit}>
              🏠 대기 화면
            </button>
          </div>

          {/* 원터치 카톡 도전장 바로 보내기 */}
          <button
            type="button"
            className="btn-kakao-quick"
            onClick={handleQuickShare}
          >
            ⚡ 카톡에 바로 도전장 보내기 ({summary.finalScore.toLocaleString()}점)
          </button>
          {quickShareMsg && <div className="end-quick-share-msg">{quickShareMsg}</div>}

          {/* 카드형 채팅방 도전장 / 실력 자랑 */}
          <div className="cta-row dual">
            <button
              type="button"
              className="btn-kakao-challenge"
              onClick={() => onOpenCard('challenge')}
            >
              🖼️ 도전장 카드
            </button>
            <button type="button" className="btn-kakao" onClick={() => onOpenCard('brag')}>
              👑 실력 자랑 카드
            </button>
          </div>

          <button
            type="button"
            className="btn-secondary btn-lb-open"
            onClick={onOpenLeaderboard}
          >
            🏆 전체 리더보드 보기
          </button>
        </div>
      </div>
    </div>
  );
}
