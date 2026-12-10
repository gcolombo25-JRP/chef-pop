import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_FUN_FEATURES,
  FUN_FEATURE_LIST,
  countActiveFunFeatures,
} from '../game/funFeatures';
import {
  BATTLE_ATTEMPT_OPTIONS,
  BATTLE_DURATION_OPTIONS,
  BATTLE_SCORING_OPTIONS,
  formatRulesSummary,
} from '../game/invite';
import {
  BATTLE_SUB_MODES,
  DIFFICULTIES,
  DIFFICULTY_LIST,
  THEMES,
  THEME_LIST,
  computeAutoTargetScore,
  getActiveColors,
  getAvailableRecipes,
} from '../game/themes';
import type {
  BattleDurationMinutes,
  BattleMaxAttempts,
  BattleScoringMode,
  BattleSubMode,
  BattleTeam,
  DifficultyId,
  FunFeatureId,
  GameConfig,
  PlayMode,
  ThemeId,
} from '../game/types';
import {
  fetchDifficultyAverageScore,
  fetchLeaderboard,
  fetchPlayerRecentRecords,
  fetchPlayerRecipeCollection,
  fetchSeedRanking,
  isSupabaseConfigured,
  type BattleRoomScoreboard,
  type GameRecordRow,
  type LeaderboardEntry,
} from '../lib/supabase';
import { CURRENT_APP_VERSION } from '../lib/versionCheck';
import { BattleScoreboard } from './BattleScoreboard';
import { IngredientIcon } from './IngredientIcon';

interface StartOverlayProps {
  config: GameConfig;
  isInvited: boolean;
  roomScoreboard: BattleRoomScoreboard | null;
  battleError: string | null;
  playerId: string;
  nickname: string;
  isNicknameRegistered: boolean;
  nicknameError: string | null;
  nicknameSaved: boolean;
  dataRefreshKey: number;
  fullscreenActive: boolean;
  fullscreenSupported: boolean;
  inKakaoInApp: boolean;
  uiZoom: '1' | '1.15' | '1.25';
  onCycleUiZoom: () => void;
  onOpenExternalBrowser: () => void;
  onChangeNickname: (nextName: string) => void;
  onCommitNickname: (nextName: string) => Promise<boolean> | void;
  onToggleFullscreen: () => void;
  onChangeTheme: (themeId: ThemeId) => void;
  onChangeDifficulty: (difficultyId: DifficultyId) => void;
  onChangePlayMode: (playMode: PlayMode) => void;
  onChangeBattleSubMode: (subMode: BattleSubMode) => void;
  onChangeMaxAttempts: (maxAttempts: BattleMaxAttempts) => void;
  onChangeScoringMode: (scoringMode: BattleScoringMode) => void;
  onChangeDurationMinutes: (durationMinutes: BattleDurationMinutes) => void;
  onChangeStopOnTarget: (stopOnTarget: boolean, autoTargetScore: number) => void;
  onChangeTeam: (team: BattleTeam) => void;
  onToggleFunFeature: (id: FunFeatureId) => void;
  onSetAllFunFeatures: (enabled: boolean) => void;
  onLeaveInvitedRoom: () => void;
  onStart: () => void;
  onStartDemo: () => void;
  onOpenInviteCard: () => void;
  onOpenIntroCard: () => void;
  onOpenRulesCard: () => void;
  onOpenLeaderboard: () => void;
  onExitApp: () => void;
}

type LobbyPanelTab = 'recipes' | 'ranking' | 'history';

const SHORT_BATTLE_LABELS: Record<BattleSubMode, string> = {
  '1v1': '개인전',
  '2v2': '2:2',
  '3v3': '3:3',
  coop: '협동전',
};

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
}

function formatRemainingTime(expiresAt: string, nowMs: number): string {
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

function RoomExpiryCountdown({
  expiresAt,
  isExpired,
  onExpire,
}: {
  expiresAt: string;
  isExpired: boolean;
  onExpire: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (isExpired) return;
    const expMs = new Date(expiresAt).getTime();
    if (expMs <= Date.now()) {
      onExpire();
      return;
    }
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (expMs <= now) {
        onExpire();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, isExpired, onExpire]);

  if (isExpired || new Date(expiresAt).getTime() <= nowMs) {
    return <>🔒 마감됨</>;
  }
  return <>{`⏱ ${formatRemainingTime(expiresAt, nowMs)}`}</>;
}

interface NicknameFieldProps {
  nickname: string;
  placeholder: string;
  isNicknameRegistered: boolean;
  nicknameError: string | null;
  nicknameSaved: boolean;
  onChangeNickname: (nextName: string) => void;
  onCommit: () => void;
}

function NicknameField({
  nickname,
  placeholder,
  isNicknameRegistered,
  nicknameError,
  nicknameSaved,
  onChangeNickname,
  onCommit,
}: NicknameFieldProps) {
  return (
    <div className="lobby-inline-group">
      <div className="lobby-inline-row nick-row">
        <span className="lobby-inline-label">셰프 별명</span>
        <div className="nickname-row-box">
          <input
            type="text"
            className={`nickname-input${nicknameError ? ' error' : ''}`}
            value={nickname}
            maxLength={16}
            placeholder={placeholder}
            aria-label="셰프 닉네임"
            onChange={(e) => onChangeNickname(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onCommit();
                e.currentTarget.blur();
              }
            }}
          />
          <button
            type="button"
            className={`nick-register-btn${nicknameSaved ? ' saved' : ''}`}
            onClick={onCommit}
            title={
              isNicknameRegistered
                ? '셰프 닉네임 중복 확인 후 수정'
                : '셰프 닉네임 중복 확인 후 등록'
            }
          >
            {nicknameSaved ? '✓ 완료' : isNicknameRegistered ? '수정' : '등록'}
          </button>
        </div>
      </div>
      {nicknameError && <div className="nickname-error-msg">🚫 {nicknameError}</div>}
    </div>
  );
}

export function StartOverlay({
  config,
  isInvited,
  roomScoreboard,
  battleError,
  playerId,
  nickname,
  isNicknameRegistered,
  nicknameError,
  nicknameSaved,
  dataRefreshKey,
  fullscreenActive,
  fullscreenSupported,
  inKakaoInApp,
  uiZoom,
  onCycleUiZoom,
  onOpenExternalBrowser,
  onChangeNickname,
  onCommitNickname,
  onToggleFullscreen,
  onChangeTheme,
  onChangeDifficulty,
  onChangePlayMode,
  onChangeBattleSubMode,
  onChangeMaxAttempts,
  onChangeScoringMode,
  onChangeDurationMinutes,
  onChangeStopOnTarget,
  onChangeTeam,
  onToggleFunFeature,
  onSetAllFunFeatures,
  onLeaveInvitedRoom,
  onStart,
  onStartDemo,
  onOpenInviteCard,
  onOpenIntroCard,
  onOpenRulesCard,
  onOpenLeaderboard,
  onExitApp,
}: StartOverlayProps) {
  const theme = THEMES[config.themeId];
  const diff = DIFFICULTIES[config.difficultyId];
  const activeColors = getActiveColors(config.themeId, config.difficultyId);
  const availableRecipes = getAvailableRecipes(config.themeId, config.difficultyId);

  const [activeTab, setActiveTab] = useState<LobbyPanelTab>(isInvited ? 'ranking' : 'recipes');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [seedRanking, setSeedRanking] = useState<LeaderboardEntry[]>([]);
  const [recentRecords, setRecentRecords] = useState<GameRecordRow[]>([]);
  const [recipeCounts, setRecipeCounts] = useState<Record<string, number>>({});
  const [loadingTab, setLoadingTab] = useState(false);
  const [dbAvgScore, setDbAvgScore] = useState<number | null>(null);
  const [expiredByTimer, setExpiredByTimer] = useState(false);

  const handleRoomExpire = useCallback(() => {
    setExpiredByTimer(true);
  }, []);

  const autoTargetScore = computeAutoTargetScore(
    config.difficultyId,
    config.battleSubMode,
    dbAvgScore,
  );

  useEffect(() => {
    let cancelled = false;
    void fetchDifficultyAverageScore(config.themeId, config.difficultyId).then((avg) => {
      if (!cancelled) setDbAvgScore(avg);
    });
    return () => {
      cancelled = true;
    };
  }, [config.themeId, config.difficultyId, dataRefreshKey]);

  const handleRegisterClick = () => {
    void onCommitNickname(nickname);
  };

  const myRoomEntry = roomScoreboard?.players.find((p) => p.playerId === playerId) ?? null;
  const lockedByRoom = Boolean(isInvited);
  const isTeamMode = config.playMode === 'battle' && (config.battleSubMode === '2v2' || config.battleSubMode === '3v3');
  const subMeta = BATTLE_SUB_MODES.find((s) => s.id === config.battleSubMode);
  const maxAttempts = roomScoreboard?.room.maxAttempts ?? config.battleRules.maxAttempts;
  const attemptsUsed = myRoomEntry?.attemptsUsed ?? 0;
  const remainingAttempts = maxAttempts > 0 ? Math.max(0, maxAttempts - attemptsUsed) : null;
  const isRoomExpired = Boolean(
    roomScoreboard &&
      (roomScoreboard.room.isExpired ||
        expiredByTimer ||
        new Date(roomScoreboard.room.expiresAt).getTime() <= Date.now()),
  );
  const isAttemptsExhausted = Boolean(
    lockedByRoom && maxAttempts > 0 && attemptsUsed >= maxAttempts,
  );
  const startDisabled = lockedByRoom && (isRoomExpired || isAttemptsExhausted);

  const roomTopScore =
    roomScoreboard && roomScoreboard.players.length > 0
      ? Math.max(...roomScoreboard.players.map((p) => p.countedScore))
      : 0;
  const goalScore = config.challengeTarget ?? (roomTopScore > 0 ? roomTopScore : undefined);
  const myCurrentScore = myRoomEntry?.countedScore ?? 0;
  const remainingToGoal = goalScore !== undefined ? Math.max(0, goalScore - myCurrentScore) : null;

  useEffect(() => {
    setExpiredByTimer(false);
  }, [roomScoreboard?.room.roomCode, roomScoreboard?.room.expiresAt]);

  useEffect(() => {
    let cancelled = false;
    void fetchPlayerRecipeCollection(playerId, config.themeId).then((counts) => {
      if (!cancelled) setRecipeCounts(counts);
    });
    return () => {
      cancelled = true;
    };
  }, [playerId, config.themeId, dataRefreshKey]);

  useEffect(() => {
    if (activeTab === 'recipes') return;
    let cancelled = false;
    setLoadingTab(true);

    if (activeTab === 'ranking') {
      const promises: [Promise<LeaderboardEntry[]>, Promise<LeaderboardEntry[]>] = [
        fetchLeaderboard(config.themeId, config.difficultyId, 10),
        !roomScoreboard && config.seed ? fetchSeedRanking(config.seed, 10) : Promise.resolve([]),
      ];
      void Promise.all(promises).then(([board, seedBoard]) => {
        if (cancelled) return;
        setLeaderboard(board);
        setSeedRanking(seedBoard);
        setLoadingTab(false);
      });
    } else {
      void fetchPlayerRecentRecords(playerId, 15).then((rows) => {
        if (cancelled) return;
        setRecentRecords(rows);
        setLoadingTab(false);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    config.themeId,
    config.difficultyId,
    config.seed,
    roomScoreboard,
    playerId,
    dataRefreshKey,
  ]);

  const unlockedCount = availableRecipes.filter((r) => (recipeCounts[r.id] ?? 0) > 0).length;

  return (
    <div className="start-screen">
      <div className="start-scroll-body">
        <div className="start-header">
          <div className="start-header-row">
            <button
              type="button"
              className="intro-pill-btn"
              onClick={onOpenIntroCard}
              title="새 채팅방 게임 소개 & 참여 유도 카드"
            >
              📣 소개
            </button>
            <button
              type="button"
              className="rules-pill-btn"
              onClick={onOpenRulesCard}
              title="게임 규칙 설명서 카드 보기"
            >
              📖 규칙
            </button>
            <button
              type="button"
              className={`zoom-pill-btn${uiZoom !== '1' ? ' active' : ''}`}
              onClick={onCycleUiZoom}
              title="화면 글자 크기 확대/기본 전환"
            >
              {uiZoom === '1' ? '🔍 크게' : uiZoom === '1.15' ? '🔍 1.15x' : '🔍 1.25x'}
            </button>
            {fullscreenSupported && (
              <button
                type="button"
                className="fs-pill-btn"
                onClick={onToggleFullscreen}
                title={fullscreenActive ? '전체화면 해제' : '전체화면 켜기'}
              >
                {fullscreenActive ? '🗗 축소' : '⛶ 전체'}
              </button>
            )}
          </div>
          <div className="start-title-wrap">
            <h1 className="game-title">스냅팝 90</h1>
            <span className="version-badge" title={`현재 앱 버전 ${CURRENT_APP_VERSION}`}>
              Ver {CURRENT_APP_VERSION}
            </span>
            {lockedByRoom && config.roomCode && (
              <span className="invite-seed-badge">⚔️ 방 #{config.roomCode}</span>
            )}
          </div>
          <p className="start-tagline">
            🎯 같은 재료 3개 맞춰 터뜨리고 90초 안에 요리 완성!
          </p>
        </div>

        {/* 카톡 인앱 브라우저에 남아 있을 때 원터치 외부 브라우저 전환 배너 */}
        {inKakaoInApp && (
          <div className="kakao-escape-banner">
            <span className="kakao-escape-text">
              🌐 카톡 내 화면보다 새 브라우저 전체화면이 더 쾌적합니다
            </span>
            <button
              type="button"
              className="kakao-escape-btn"
              onClick={onOpenExternalBrowser}
            >
              새 브라우저로 열기
            </button>
          </div>
        )}

        {/* 초청장 대결방 입장 시: 조건 변경 불가 + 고정 조건 요약 카드만 표시 */}
        {lockedByRoom ? (
          <>
            <div className="invited-lock-card">
              <div className="invited-lock-header">
                <span>
                  🔒 초청 대결 조건 (변경 불가)
                  {roomScoreboard?.room.hostNickname
                    ? ` · 방장 ${roomScoreboard.room.hostNickname}`
                    : ''}
                </span>
                <button type="button" className="mini-leave-btn" onClick={onLeaveInvitedRoom}>
                  일반 모드로
                </button>
              </div>

              <div className="invited-lock-grid">
                <div className="invited-lock-item">
                  <span className="invited-lock-k">테마</span>
                  <span className="invited-lock-v">
                    {theme.icon} {theme.label}
                  </span>
                </div>
                <div className="invited-lock-item">
                  <span className="invited-lock-k">식성</span>
                  <span className="invited-lock-v">
                    {diff.icon} {diff.label}
                  </span>
                </div>
                <div className="invited-lock-item">
                  <span className="invited-lock-k">대결 방식</span>
                  <span className="invited-lock-v">
                    {subMeta?.icon} {subMeta?.label ?? SHORT_BATTLE_LABELS[config.battleSubMode]}
                  </span>
                </div>
                <div className="invited-lock-item">
                  <span className="invited-lock-k">방 / 시드</span>
                  <span className="invited-lock-v">
                    {config.roomCode ? `#${config.roomCode}` : `#${config.seed}`}
                  </span>
                </div>
              </div>

              <div className="invited-lock-rules">
                ⚖️ 공정 룰: <strong>{formatRulesSummary(config.battleRules)}</strong>
              </div>

              {/* 현재 대결 상황 (남은 횟수 / 남은 점수 / 남은 시간) */}
              <div className="invited-status-grid">
                <div className={`invited-status-box${isAttemptsExhausted ? ' danger' : ''}`}>
                  <span className="invited-lock-k">남은 도전 횟수</span>
                  <span className="invited-status-val">
                    {remainingAttempts === null
                      ? '∞ 무제한'
                      : remainingAttempts === 0
                        ? `0 / ${maxAttempts}회 (제한)`
                        : `${remainingAttempts} / ${maxAttempts}회`}
                  </span>
                </div>

                <div className={`invited-status-box${isRoomExpired ? ' danger' : ''}`}>
                  <span className="invited-lock-k">대결 남은 시간</span>
                  <span className="invited-status-val">
                    {roomScoreboard ? (
                      <RoomExpiryCountdown
                        expiresAt={roomScoreboard.room.expiresAt}
                        isExpired={isRoomExpired}
                        onExpire={handleRoomExpire}
                      />
                    ) : (
                      formatRulesSummary({ ...config.battleRules }).split(' · ')[2]
                    )}
                  </span>
                </div>

                {goalScore !== undefined && (
                  <div className="invited-status-box invited-status-wide">
                    <span className="invited-lock-k">
                      🎯 {config.challengeTarget ? '도전장 목표 점수' : '현재 방 1위 점수'}
                    </span>
                    <span className="invited-status-val">
                      {goalScore.toLocaleString()}점{' '}
                      {remainingToGoal === 0 && myCurrentScore > 0 ? (
                        <span className="goal-cleared-tag">🎉 달성!</span>
                      ) : remainingToGoal !== null ? (
                        <span className="goal-rem-tag">
                          (남은 점수 +{remainingToGoal.toLocaleString()}점)
                        </span>
                      ) : null}
                    </span>
                  </div>
                )}
              </div>

              {isAttemptsExhausted && (
                <div className="invited-limit-warn">
                  🚫 허용된 도전 횟수({maxAttempts}회)를 모두 사용해 추가 도전이 제한됩니다.
                </div>
              )}
            </div>

            {battleError && <div className="battle-error-banner">{battleError}</div>}

            {/* 셰프 별명 입력 + [등록] (초청 모드에서 유일하게 입력 가능) */}
            <NicknameField
              nickname={nickname}
              placeholder="별명 입력 후 등록 (최대 16자)"
              isNicknameRegistered={isNicknameRegistered}
              nicknameError={nicknameError}
              nicknameSaved={nicknameSaved}
              onChangeNickname={onChangeNickname}
              onCommit={handleRegisterClick}
            />

            {/* 2:2 / 3:3 팀전일 때만 팀 선택 허용 */}
            {isTeamMode && (
              <div className="lobby-inline-row lobby-rule-row">
                <span className="lobby-inline-label">팀</span>
                <div className="lobby-pill-row lobby-grid-2">
                  <button
                    type="button"
                    disabled={Boolean(myRoomEntry?.team && myRoomEntry.team !== 'red')}
                    className={`team-pick-pill red${(myRoomEntry?.team ?? config.team) === 'red' ? ' active' : ''}`}
                    onClick={() => onChangeTeam('red')}
                  >
                    🔴 레드팀
                    {roomScoreboard?.teams
                      ? ` (${roomScoreboard.teams.red.count}/${roomScoreboard.teams.capacity})`
                      : ''}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(myRoomEntry?.team && myRoomEntry.team !== 'blue')}
                    className={`team-pick-pill blue${(myRoomEntry?.team ?? config.team) === 'blue' ? ' active' : ''}`}
                    onClick={() => onChangeTeam('blue')}
                  >
                    🔵 블루팀
                    {roomScoreboard?.teams
                      ? ` (${roomScoreboard.teams.blue.count}/${roomScoreboard.teams.capacity})`
                      : ''}
                  </button>
                </div>
              </div>
            )}

            {countActiveFunFeatures(config.funFeatures) > 0 && (
              <div className="fun-invited-summary">
                <span>✨ 적용된 재미 기능:</span>
                {FUN_FEATURE_LIST.filter((f) => config.funFeatures?.[f.id]).map((f) => (
                  <span key={f.id} className="fun-invited-chip">
                    {f.icon} {f.label}
                  </span>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {battleError && <div className="battle-error-banner">{battleError}</div>}

            {/* 0. 셰프 닉네임 1줄 입력 + [등록] 버튼 */}
            <NicknameField
              nickname={nickname}
              placeholder="닉네임 입력 (최대 16자)"
              isNicknameRegistered={isNicknameRegistered}
              nicknameError={nicknameError}
              nicknameSaved={nicknameSaved}
              onChangeNickname={onChangeNickname}
              onCommit={handleRegisterClick}
            />

            {/* 1. 테마 + 선택사항 같은 줄 */}
            <div className="lobby-inline-row">
              <span className="lobby-inline-label">테마</span>
              <div className="lobby-pill-row lobby-grid-3">
                {THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`lobby-pill${config.themeId === t.id ? ' active' : ''}`}
                    onClick={() => onChangeTheme(t.id)}
                  >
                    <span className="pill-emoji">{t.icon}</span>
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. 식성 + 선택사항 같은 줄 */}
            <div className="lobby-inline-group">
              <div className="lobby-inline-row">
                <span className="lobby-inline-label">식성</span>
                <div className="lobby-pill-row lobby-grid-4">
                  {DIFFICULTY_LIST.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`lobby-pill diff-${d.id}${config.difficultyId === d.id ? ' active' : ''}`}
                      onClick={() => onChangeDifficulty(d.id)}
                    >
                      <span className="pill-emoji">{d.icon}</span>
                      <span>{d.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="lobby-inline-meta">{diff.description}</div>
            </div>

            {/* 3. 방식 + 선택사항 같은 줄 */}
            <div className="lobby-inline-group">
              <div className="lobby-inline-row">
                <span className="lobby-inline-label">방식</span>
                <div className="lobby-pill-row lobby-grid-2">
                  <button
                    type="button"
                    className={`lobby-pill lobby-pill-mode${config.playMode === 'solo' ? ' active' : ''}`}
                    onClick={() => onChangePlayMode('solo')}
                  >
                    <span className="pill-emoji">🧘</span>
                    <span>혼자 연습</span>
                  </button>
                  <button
                    type="button"
                    className={`lobby-pill lobby-pill-mode${config.playMode === 'battle' ? ' active battle' : ''}`}
                    onClick={() => onChangePlayMode('battle')}
                  >
                    <span className="pill-emoji">🏆</span>
                    <span>대결 게임</span>
                  </button>
                </div>
              </div>

              {config.playMode === 'battle' && (
                <>
                  <div className="lobby-inline-row lobby-submode-inline">
                    <span className="lobby-inline-label lobby-sub-arrow">➔</span>
                    <div className="lobby-pill-row lobby-grid-4">
                      {BATTLE_SUB_MODES.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          className={`lobby-sub-pill${config.battleSubMode === sub.id ? ' active' : ''}`}
                          onClick={() => onChangeBattleSubMode(sub.id)}
                        >
                          {sub.icon} {SHORT_BATTLE_LABELS[sub.id]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 팀전(2:2, 3:3) 팀 선택 */}
                  {isTeamMode && (
                    <div className="lobby-inline-row lobby-rule-row">
                      <span className="lobby-inline-label">팀</span>
                      <div className="lobby-pill-row lobby-grid-2">
                        <button
                          type="button"
                          disabled={Boolean(myRoomEntry?.team && myRoomEntry.team !== 'red')}
                          className={`team-pick-pill red${(myRoomEntry?.team ?? config.team) === 'red' ? ' active' : ''}`}
                          onClick={() => onChangeTeam('red')}
                        >
                          🔴 레드팀
                          {roomScoreboard?.teams
                            ? ` (${roomScoreboard.teams.red.count}/${roomScoreboard.teams.capacity})`
                            : ''}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(myRoomEntry?.team && myRoomEntry.team !== 'blue')}
                          className={`team-pick-pill blue${(myRoomEntry?.team ?? config.team) === 'blue' ? ' active' : ''}`}
                          onClick={() => onChangeTeam('blue')}
                        >
                          🔵 블루팀
                          {roomScoreboard?.teams
                            ? ` (${roomScoreboard.teams.blue.count}/${roomScoreboard.teams.capacity})`
                            : ''}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 방장 공정 룰 설정 (횟수 / 집계 / 마감) */}
                  <div className="battle-rules-box">
                    <div className="lobby-inline-row">
                      <span className="lobby-inline-label rule-label">횟수</span>
                      <div className="lobby-pill-row lobby-grid-3">
                        {BATTLE_ATTEMPT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={`rule-pill${config.battleRules.maxAttempts === opt.value ? ' active' : ''}`}
                            onClick={() => onChangeMaxAttempts(opt.value)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="lobby-inline-row">
                      <span className="lobby-inline-label rule-label">집계</span>
                      <div className="lobby-pill-row lobby-grid-3">
                        {BATTLE_SCORING_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={`rule-pill${config.battleRules.scoringMode === opt.value ? ' active' : ''}`}
                            onClick={() => onChangeScoringMode(opt.value)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="lobby-inline-row">
                      <span className="lobby-inline-label rule-label">마감</span>
                      <div className="lobby-pill-row lobby-grid-4">
                        {BATTLE_DURATION_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={`rule-pill${config.battleRules.durationMinutes === opt.value ? ' active' : ''}`}
                            onClick={() => onChangeDurationMinutes(opt.value)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="target-rule-row">
                      <div className="target-rule-info">
                        <span className="target-rule-title">
                          🎯 목표 <strong>{autoTargetScore.toLocaleString()}점</strong>
                        </span>
                        <span className="target-rule-sub">
                          110% 자동 산출 · 도달 시 시합 종료
                        </span>
                      </div>
                      <div className="target-rule-toggle">
                        <button
                          type="button"
                          className={`rule-pill${config.battleRules.stopOnTarget ? ' active' : ''}`}
                          onClick={() => onChangeStopOnTarget(true, autoTargetScore)}
                        >
                          적용
                        </button>
                        <button
                          type="button"
                          className={`rule-pill${!config.battleRules.stopOnTarget ? ' active' : ''}`}
                          onClick={() => onChangeStopOnTarget(false, autoTargetScore)}
                        >
                          미적용
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 3-1. 재미 강화 기능 (셰프 호칭 기본 + v체크 다중 선택) */}
            <div className="fun-features-box">
              <div className="fun-features-head">
                <div className="fun-features-title">
                  <span>✨ 재미 기능 선택</span>
                  <span className="fun-base-badge">🏅 셰프 호칭 (기본 ON)</span>
                </div>
                <div className="fun-features-bulk">
                  <button
                    type="button"
                    className="fun-bulk-btn"
                    onClick={() => onSetAllFunFeatures(true)}
                  >
                    전체 켜기
                  </button>
                  <button
                    type="button"
                    className="fun-bulk-btn"
                    onClick={() => onSetAllFunFeatures(false)}
                  >
                    전체 끄기
                  </button>
                </div>
              </div>
              <div className="fun-check-grid">
                {FUN_FEATURE_LIST.map((feat) => {
                  const checked = Boolean((config.funFeatures ?? DEFAULT_FUN_FEATURES)[feat.id]);
                  return (
                    <button
                      key={feat.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      className={`fun-check-pill${checked ? ' checked' : ''}`}
                      onClick={() => onToggleFunFeature(feat.id)}
                      title={feat.shortDesc}
                    >
                      <span className="fun-check-box" aria-hidden="true">
                        {checked ? '✓' : ''}
                      </span>
                      <span className="fun-check-meta">
                        <span className="fun-check-label">
                          {feat.icon} {feat.label}
                        </span>
                        <span className="fun-check-desc">{feat.shortDesc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* 4. 하단 카드: 레시피 도감 / 랭킹 / 내 기록 탭 */}
        <section className="recipe-book" aria-label="레시피 및 랭킹">
          <div className="lobby-card-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recipes'}
              className={`lobby-card-tab${activeTab === 'recipes' ? ' active' : ''}`}
              onClick={() => setActiveTab('recipes')}
            >
              📖 레시피 ({unlockedCount}/{availableRecipes.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ranking'}
              className={`lobby-card-tab${activeTab === 'ranking' ? ' active' : ''}`}
              onClick={() => setActiveTab('ranking')}
            >
              🏆 랭킹
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              className={`lobby-card-tab${activeTab === 'history' ? ' active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              📜 내 기록
            </button>
          </div>

          {activeTab === 'recipes' && (
            <>
              <div className="recipe-book-header">
                <span className="recipe-book-title">
                  {theme.icon} {theme.label} 레시피 ({availableRecipes.length}종)
                </span>
                <span className="recipe-book-sub">완성 시 +50% 보너스</span>
              </div>

              <div className="ingredient-legend">
                {activeColors.map((col) => (
                  <span key={col.id} className="legend-pill" style={{ borderColor: col.fill }}>
                    <IngredientIcon kind={col.ingredient} size={19} />
                    {col.name}
                  </span>
                ))}
              </div>

              <div className="recipe-book-list">
                {availableRecipes.map((recipe) => {
                  const doneCount = recipeCounts[recipe.id] ?? 0;
                  return (
                    <div
                      key={recipe.id}
                      className={`recipe-book-row${doneCount > 0 ? ' collected' : ''}`}
                    >
                      <div className="recipe-book-dish">
                        <span className="recipe-book-icon">{recipe.icon}</span>
                        <span className="recipe-book-name">{recipe.name}</span>
                        {doneCount > 0 && (
                          <span className="recipe-done-badge">✅ {doneCount}회</span>
                        )}
                        <span className="recipe-book-pts">
                          +{recipe.bonusScore.toLocaleString()}
                        </span>
                      </div>
                      <div className="recipe-book-combo">
                        {recipe.requirements.map((req, idx) => {
                          const col = theme.colors[req.colorId] ?? theme.colors[0];
                          return (
                            <span key={req.colorId} className="combo-part">
                              {idx > 0 && <span className="combo-plus">+</span>}
                              <span className="combo-pill" style={{ borderColor: col.fill }}>
                                <IngredientIcon kind={col.ingredient} size={18} />
                                {col.name}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'ranking' && (
            <div className="rank-panel">
              {roomScoreboard && (
                <BattleScoreboard scoreboard={roomScoreboard} playerId={playerId} />
              )}

              {!roomScoreboard && config.seed && seedRanking.length > 0 && (
                <div className="rank-block">
                  <div className="rank-block-title">⚔️ 시드 #{config.seed} 대결 순위</div>
                  <div className="rank-list">
                    {seedRanking.map((entry) => (
                      <div
                        key={`seed-${entry.playerId}`}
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
                        <span className="rank-meta">
                          {theme.vesselIcon}
                          {entry.recipesCompleted}
                        </span>
                        <span className="rank-score">{entry.score.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rank-block">
                <div className="rank-block-title-row">
                  <span className="rank-block-title">
                    {theme.icon} {theme.label} · {diff.icon} {diff.label} 전체 TOP 10
                  </span>
                  <button
                    type="button"
                    className="mini-lb-link-btn"
                    onClick={onOpenLeaderboard}
                  >
                    🏆 전체 명예의 전당
                  </button>
                </div>

                {!isSupabaseConfigured ? (
                  <div className="rank-empty">
                    Supabase(`chef_pop`) 연동 키가 등록되면 실시간 전체 랭킹이 표시됩니다.
                  </div>
                ) : loadingTab ? (
                  <div className="rank-empty">랭킹 불러오는 중...</div>
                ) : leaderboard.length === 0 ? (
                  <div className="rank-empty">
                    아직 등록된 기록이 없습니다. 첫 1등 주인공이 되어 보세요!
                  </div>
                ) : (
                  <div className="rank-list">
                    {leaderboard.map((entry) => (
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
                        <span className="rank-meta">
                          {theme.vesselIcon}
                          {entry.recipesCompleted} · {entry.maxCombo}C
                        </span>
                        <span className="rank-score">{entry.score.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="rank-panel">
              <div className="rank-block-title">📜 {nickname || '내'} 최근 플레이 기록</div>
              {loadingTab ? (
                <div className="rank-empty">기록 불러오는 중...</div>
              ) : recentRecords.length === 0 ? (
                <div className="rank-empty">
                  아직 플레이 기록이 없습니다. 첫 요리를 시작해 보세요!
                </div>
              ) : (
                <div className="rank-list">
                  {recentRecords.map((rec) => {
                    const recTheme = THEMES[rec.themeId];
                    const recDiff = DIFFICULTIES[rec.difficultyId];
                    return (
                      <div key={rec.id} className="history-row">
                        <div className="history-left">
                          <span className="history-tags">
                            {recTheme?.icon} {recTheme?.label} · {recDiff?.icon} {recDiff?.label}
                            {rec.roomCode
                              ? ` · ⚔️#${rec.roomCode}`
                              : rec.playMode === 'battle'
                                ? ` · ⚔️#${rec.seed}`
                                : ''}
                          </span>
                          <span className="history-sub">
                            {recTheme?.vesselIcon} {rec.recipesCompleted}요리 · 최대 {rec.maxCombo}콤보 ·{' '}
                            {formatShortDate(rec.createdAt)}
                          </span>
                        </div>
                        <span className="rank-score">{rec.score.toLocaleString()}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* 하단 고정 대형 액션 버튼 */}
      <div className="start-footer">
        {!lockedByRoom && config.playMode === 'battle' ? (
          <div className="cta-row dual">
            <button
              type="button"
              className="btn-primary btn-cta-main"
              disabled={startDisabled}
              onClick={onStart}
            >
              {isRoomExpired
                ? '🔒 대결 마감됨'
                : isAttemptsExhausted
                  ? '🚫 도전 횟수 소진'
                  : '🔥 요리 시작하기'}
            </button>
            <button type="button" className="btn-kakao" onClick={onOpenInviteCard}>
              📩 채팅방 초청장
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-primary btn-cta-main btn-cta-full"
            disabled={startDisabled}
            onClick={onStart}
          >
            {isRoomExpired
              ? '🔒 대결 마감됨'
              : isAttemptsExhausted
                ? '🚫 도전 횟수 소진'
                : lockedByRoom
                  ? '⚔️ 대결 바로 시작하기'
                  : '🔥 요리 시작하기'}
          </button>
        )}
        <div className="cta-row dual-sub">
          <button
            type="button"
            className="btn-demo"
            onClick={onStartDemo}
            title="체크된 재미 기능으로 AI 자동 데모 플레이"
          >
            🤖 데모 플레이
          </button>
          <button type="button" className="btn-exit btn-exit-app-sub" onClick={onExitApp}>
            🚪 게임 종료
          </button>
        </div>
      </div>
    </div>
  );
}
