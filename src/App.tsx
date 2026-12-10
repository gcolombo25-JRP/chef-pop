import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BattleLiveBar } from './components/BattleLiveBar';
import type { RecordSyncStatus } from './components/EndOverlay';
import { GameCanvas } from './components/GameCanvas';
import { HudBottom } from './components/HudBottom';
import { HudTop } from './components/HudTop';
import { RecipeBar } from './components/RecipeBar';
import { StartOverlay } from './components/StartOverlay';

const EndOverlay = lazy(() =>
  import('./components/EndOverlay').then((m) => ({ default: m.EndOverlay })),
);

const KakaoCardModal = lazy(() =>
  import('./components/KakaoCardModal').then((m) => ({ default: m.KakaoCardModal })),
);
const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal })),
);
const RulesCardModal = lazy(() =>
  import('./components/RulesCardModal').then((m) => ({ default: m.RulesCardModal })),
);
import { ChefPopEngine } from './game/engine';
import {
  enterFullscreen,
  exitFullscreen,
  isFullscreen,
  isFullscreenSupported,
  toggleFullscreen,
} from './game/fullscreen';
import {
  countActiveFunFeatures,
  createAllFunFeatures,
  loadSavedFunFeatures,
  saveFunFeatures,
} from './game/funFeatures';
import {
  isKakaoTalkInApp,
  openInExternalBrowser,
} from './game/inAppBrowser';
import { generateRoomCode, parseInviteFromUrl } from './game/invite';
import type { RulesCardTab } from './game/rulesCard';
import type { KakaoCardData, KakaoCardKind } from './game/shareCard';
import type {
  BattleDurationMinutes,
  BattleMaxAttempts,
  BattleScoringMode,
  BattleSubMode,
  BattleTeam,
  DifficultyId,
  EndSummary,
  FunFeatureId,
  GameConfig,
  HudSnapshot,
  PlayMode,
  ThemeId,
} from './game/types';
import {
  createBattleRoom,
  describeRejectReason,
  fetchBattleRoomScoreboard,
  fetchPlayerNickname,
  fetchSeedRanking,
  getOrCreatePlayerProfile,
  isSupabaseConfigured,
  sanitizeNickname,
  saveNicknameLocally,
  startBattleAttempt,
  submitGameRecord,
  syncAuthPlayerId,
  syncPlayerNickname,
  type BattleRoomScoreboard,
  type LeaderboardEntry,
  type SubmitRecordResult,
} from './lib/supabase';
import { fetchLatestAppVersion, reloadWithVersionBust } from './lib/versionCheck';

export function App() {
  const [initialInvite] = useState(() => parseInviteFromUrl());
  const [isInvited, setIsInvited] = useState(initialInvite.isInvited);
  const [config, setConfig] = useState<GameConfig>(() => ({
    ...initialInvite.config,
    funFeatures:
      initialInvite.isInvited && countActiveFunFeatures(initialInvite.config.funFeatures) > 0
        ? initialInvite.config.funFeatures
        : loadSavedFunFeatures(),
  }));
  const [cardModal, setCardModal] = useState<KakaoCardData | null>(null);
  const [cardAllowSwitch, setCardAllowSwitch] = useState(false);
  const [rulesModalTab, setRulesModalTab] = useState<RulesCardTab | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const userExitedFsRef = useRef(false);
  const programmaticFsExitRef = useRef(false);
  const wasFsRef = useRef(isFullscreen());
  const isLaunchingRef = useRef(false);
  const nicknameDirtyRef = useRef(false);
  const nicknameSavedTimerRef = useRef<number | null>(null);

  const [playerProfile, setPlayerProfile] = useState(() => getOrCreatePlayerProfile());
  const playerProfileRef = useRef(playerProfile);
  playerProfileRef.current = playerProfile;
  const [nicknameInput, setNicknameInput] = useState(() => playerProfile.nickname);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [nicknameSaved, setNicknameSaved] = useState(false);
  const [dataRefreshKey, setDataRefreshKey] = useState(0);

  // 앱 시작 시 익명 인증 UID 및 서버 닉네임 동기화 (사용자 입력 중일 때는 덮어쓰지 않음)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    void syncAuthPlayerId().then(async (authUid) => {
      if (cancelled) return;
      const targetId = authUid || playerProfileRef.current.id;
      if (authUid && authUid !== playerProfileRef.current.id) {
        setPlayerProfile((prev) => ({ ...prev, id: authUid }));
      }
      const serverName = await fetchPlayerNickname(targetId);
      if (cancelled || !serverName) return;
      if (serverName !== playerProfileRef.current.nickname) {
        const synced = saveNicknameLocally(serverName);
        setPlayerProfile((prev) => ({ ...prev, nickname: synced }));
        if (!nicknameDirtyRef.current) {
          setNicknameInput(synced);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const [roomScoreboard, setRoomScoreboard] = useState<BattleRoomScoreboard | null>(null);
  const [battleError, setBattleError] = useState<string | null>(null);
  const activeAttemptRef = useRef<{
    roomCode?: string;
    attemptId?: number | null;
    team?: BattleTeam;
  }>({});

  const [syncStatus, setSyncStatus] = useState<RecordSyncStatus>('idle');
  const [syncResult, setSyncResult] = useState<SubmitRecordResult | null>(null);
  const [seedRankings, setSeedRankings] = useState<LeaderboardEntry[]>([]);
  const submittedSummaryRef = useRef<EndSummary | null>(null);

  const [fullscreenActive, setFullscreenActive] = useState(() => isFullscreen());
  const fullscreenSupported = isFullscreenSupported();
  const [inKakaoInApp] = useState(() => isKakaoTalkInApp());
  const [appExited, setAppExited] = useState(false);
  const [uiZoom, setUiZoom] = useState<'1' | '1.15' | '1.25'>(() => {
    try {
      const urlZoom = new URLSearchParams(window.location.search).get('zoom');
      if (urlZoom === '1' || urlZoom === '1.15' || urlZoom === '1.25') {
        window.localStorage.setItem('chef_pop_ui_zoom', urlZoom);
        return urlZoom;
      }
      const saved = window.localStorage.getItem('chef_pop_ui_zoom');
      if (saved === '1' || saved === '1.15' || saved === '1.25') {
        return saved;
      }
      if (isKakaoTalkInApp()) {
        return '1.15';
      }
    } catch {
      // ignore storage errors
    }
    return isKakaoTalkInApp() ? '1.15' : '1';
  });

  const handleCycleUiZoom = useCallback(() => {
    setUiZoom((prev) => {
      const next = prev === '1' ? '1.15' : prev === '1.15' ? '1.25' : '1';
      try {
        window.localStorage.setItem('chef_pop_ui_zoom', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // 카톡 인앱에서도 즉시 플레이 가능하도록 자동 강제 탈출은 하지 않고, 로비 배너로 선택 전환 제공

  useEffect(() => {
    const syncFs = () => {
      const nowFs = isFullscreen();
      if (wasFsRef.current && !nowFs && !programmaticFsExitRef.current) {
        userExitedFsRef.current = true;
      }
      programmaticFsExitRef.current = false;
      wasFsRef.current = nowFs;
      setFullscreenActive(nowFs);
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  // 첫 사용자 제스처 시 1회만 전체화면 진입 시도 (차단된 웹뷰에서 매 터치 재요청 방지)
  useEffect(() => {
    if (!fullscreenSupported) return;
    const tryAutoFullscreenOnce = () => {
      if (!userExitedFsRef.current && !isFullscreen()) {
        void enterFullscreen();
      }
    };
    window.addEventListener('pointerdown', tryAutoFullscreenOnce, { once: true, passive: true });
    window.addEventListener('keydown', tryAutoFullscreenOnce, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', tryAutoFullscreenOnce);
      window.removeEventListener('keydown', tryAutoFullscreenOnce);
    };
  }, [fullscreenSupported]);

  const [toastText, setToastText] = useState('🔥 피버 타임! 점수 2배!');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    setToastVisible(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  }, []);

  const [engine] = useState(
    () =>
      new ChefPopEngine({
        onHudChange: () => {},
        onToast: () => {},
      }),
  );

  const [hud, setHud] = useState<HudSnapshot>(() => engine.getHudSnapshot());
  const [audioPrefs, setAudioPrefs] = useState(() => engine.getAudioPrefs());
  const hudStateRef = useRef(hud.state);
  const pendingUpdateVerRef = useRef<string | null>(null);
  const uiModalBusyRef = useRef(false);
  hudStateRef.current = hud.state;
  uiModalBusyRef.current = Boolean(cardModal || rulesModalTab || leaderboardOpen);

  // 폰/PC 캐시 불일치 방지: 진입·복귀·주기적 버전 확인 후 유휴 로비에서만 자동 업데이트
  useEffect(() => {
    let checking = false;
    const checkVersion = async () => {
      if (checking) return;
      checking = true;
      try {
        const latest = await fetchLatestAppVersion();
        if (!latest) return;
        const isTyping =
          typeof document !== 'undefined' && document.activeElement?.tagName === 'INPUT';
        if (hudStateRef.current === 'idle' && !uiModalBusyRef.current && !isTyping) {
          reloadWithVersionBust(latest);
        } else if (pendingUpdateVerRef.current !== latest) {
          pendingUpdateVerRef.current = latest;
          showToast(`🔄 새 버전(${latest})이 있습니다. 대기 화면 복귀 시 자동 업데이트됩니다.`);
        }
      } finally {
        checking = false;
      }
    };

    void checkVersion();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkVersion();
      }
    };
    const onFocus = () => {
      void checkVersion();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    const intervalId = window.setInterval(() => {
      void checkVersion();
    }, 180_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(intervalId);
    };
  }, [showToast]);

  useEffect(() => {
    const isTyping =
      typeof document !== 'undefined' && document.activeElement?.tagName === 'INPUT';
    if (
      hud.state === 'idle' &&
      pendingUpdateVerRef.current &&
      !cardModal &&
      !rulesModalTab &&
      !leaderboardOpen &&
      !isTyping
    ) {
      reloadWithVersionBust(pendingUpdateVerRef.current);
    }
  }, [hud.state, cardModal, rulesModalTab, leaderboardOpen]);

  useEffect(() => {
    engine.setCallbacks({
      onHudChange: setHud,
      onToast: showToast,
    });
  }, [engine, showToast]);

  const demoAutoLaunchedRef = useRef(false);
  useEffect(() => {
    if (demoAutoLaunchedRef.current || typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).get('demo') === '1') {
      demoAutoLaunchedRef.current = true;
      engine.startGame({
        ...config,
        playMode: 'solo',
        isDemo: true,
        seed: config.seed ?? 424242,
      });
    }
  }, [config, engine]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (nicknameSavedTimerRef.current !== null) {
        window.clearTimeout(nicknameSavedTimerRef.current);
      }
      engine.dispose();
    };
  }, [engine]);

  // 대결방 코드가 있으면 서버에서 방 룰과 스코어보드를 동기화 (URL 조작 방지)
  useEffect(() => {
    const code = config.roomCode;
    if (!code || !isSupabaseConfigured) {
      if (!code) setRoomScoreboard(null);
      return;
    }

    let cancelled = false;
    void fetchBattleRoomScoreboard(code).then((board) => {
      if (cancelled || !board) return;
      setRoomScoreboard(board);
      const r = board.room;
      setConfig((prev) => ({
        ...prev,
        themeId: r.themeId,
        difficultyId: r.difficultyId,
        playMode: 'battle',
        battleSubMode: r.battleSubMode,
        stopOnTarget: r.stopOnTarget,
        battleRules: {
          maxAttempts: r.maxAttempts,
          scoringMode: r.scoringMode,
          durationMinutes: r.durationMinutes,
          stopOnTarget: r.stopOnTarget,
          targetScore: r.targetScore ?? prev.battleRules.targetScore,
        },
        seed: r.seed,
        roomCode: r.roomCode,
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [config.roomCode, dataRefreshKey]);

  // 게임 종료 시 자동으로 Supabase chef_pop 스키마에 기록 저장 + 대결방 스코어보드 갱신 (데모 제외)
  useEffect(() => {
    const summary = hud.endSummary;
    if (hud.state !== 'ended' || !summary) {
      submittedSummaryRef.current = null;
      return;
    }
    if (summary.isDemo) {
      setSyncStatus('local');
      setSyncResult(null);
      setSeedRankings([]);
      return;
    }
    if (submittedSummaryRef.current === summary) return;
    submittedSummaryRef.current = summary;

    let cancelled = false;
    setSyncStatus(isSupabaseConfigured ? 'saving' : 'local');
    setSyncResult(null);
    setSeedRankings([]);

    const ctx = activeAttemptRef.current;
    const activeProfile = playerProfileRef.current;

    void submitGameRecord(activeProfile, summary, ctx).then(async (res) => {
      if (cancelled) return;
      setSyncResult(res);
      setDataRefreshKey((k) => k + 1);

      if (res.synced) {
        setSyncStatus('synced');
        if (!ctx.roomCode && (summary.playMode === 'battle' || (res.seedTotalPlayers ?? 0) > 1)) {
          const rows = await fetchSeedRanking(summary.seed, 10);
          if (!cancelled) {
            setSeedRankings(rows);
          }
        }
      } else if (!isSupabaseConfigured) {
        setSyncStatus('local');
      } else {
        setSyncStatus('error');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hud.state, hud.endSummary]);

  const handleChangeNickname = useCallback((nextName: string) => {
    nicknameDirtyRef.current = true;
    setNicknameInput(nextName);
    setNicknameError(null);
    setNicknameSaved(false);
  }, []);

  const handleCommitNickname = useCallback(
    async (rawName: string): Promise<boolean> => {
      const clean = sanitizeNickname(rawName);
      setNicknameError(null);
      const res = await syncPlayerNickname({ ...playerProfile, nickname: clean });
      if (!res.ok) {
        if (res.duplicate) {
          const rollback = res.nickname || playerProfile.nickname;
          saveNicknameLocally(rollback);
          setNicknameError(res.message ?? '이미 사용 중인 닉네임입니다.');
          setNicknameSaved(false);
          return false;
        }
        setNicknameError(res.message ?? '닉네임 저장 실패');
        return false;
      }

      const finalName = saveNicknameLocally(res.nickname || clean);
      nicknameDirtyRef.current = false;
      setNicknameInput(finalName);
      setPlayerProfile((prev) => ({ ...prev, nickname: finalName }));
      setNicknameSaved(true);
      setDataRefreshKey((k) => k + 1);
      if (nicknameSavedTimerRef.current !== null) {
        window.clearTimeout(nicknameSavedTimerRef.current);
      }
      nicknameSavedTimerRef.current = window.setTimeout(() => setNicknameSaved(false), 2000);
      return true;
    },
    [playerProfile],
  );

  const handleChangeTheme = useCallback(
    (themeId: ThemeId) => {
      if (isInvited) return;
      setBattleError(null);
      setConfig((prev) => ({ ...prev, themeId, roomCode: undefined, seed: undefined }));
    },
    [isInvited],
  );

  const handleChangeDifficulty = useCallback(
    (difficultyId: DifficultyId) => {
      if (isInvited) return;
      setBattleError(null);
      setConfig((prev) => ({ ...prev, difficultyId, roomCode: undefined, seed: undefined }));
    },
    [isInvited],
  );

  const handleChangePlayMode = useCallback(
    (playMode: PlayMode) => {
      if (isInvited) return;
      setBattleError(null);
      setConfig((prev) => ({
        ...prev,
        playMode,
        roomCode: playMode === 'solo' ? undefined : prev.roomCode,
        seed: playMode === 'solo' ? undefined : prev.seed,
      }));
    },
    [isInvited],
  );

  const handleChangeBattleSubMode = useCallback(
    (battleSubMode: BattleSubMode) => {
      if (isInvited) return;
      setBattleError(null);
      setConfig((prev) => ({ ...prev, battleSubMode, roomCode: undefined, seed: undefined }));
    },
    [isInvited],
  );

  const handleChangeMaxAttempts = useCallback(
    (maxAttempts: BattleMaxAttempts) => {
      if (isInvited) return;
      setConfig((prev) => ({
        ...prev,
        roomCode: undefined,
        battleRules: { ...prev.battleRules, maxAttempts },
      }));
    },
    [isInvited],
  );

  const handleChangeScoringMode = useCallback(
    (scoringMode: BattleScoringMode) => {
      if (isInvited) return;
      setConfig((prev) => ({
        ...prev,
        roomCode: undefined,
        battleRules: { ...prev.battleRules, scoringMode },
      }));
    },
    [isInvited],
  );

  const handleChangeDurationMinutes = useCallback(
    (durationMinutes: BattleDurationMinutes) => {
      if (isInvited) return;
      setConfig((prev) => ({
        ...prev,
        roomCode: undefined,
        battleRules: { ...prev.battleRules, durationMinutes },
      }));
    },
    [isInvited],
  );

  const handleChangeStopOnTarget = useCallback(
    (stopOnTarget: boolean, autoTargetScore: number) => {
      if (isInvited) return;
      setConfig((prev) => ({
        ...prev,
        roomCode: undefined,
        stopOnTarget,
        battleRules: {
          ...prev.battleRules,
          stopOnTarget,
          targetScore: stopOnTarget ? autoTargetScore : undefined,
        },
      }));
    },
    [isInvited],
  );

  const handleChangeTeam = useCallback((team: BattleTeam) => {
    setBattleError(null);
    setConfig((prev) => ({ ...prev, team }));
  }, []);

  const handleToggleFunFeature = useCallback(
    (id: FunFeatureId) => {
      if (isInvited) return;
      setConfig((prev) => {
        const nextFeatures = {
          ...(prev.funFeatures ?? loadSavedFunFeatures()),
          [id]: !(prev.funFeatures?.[id] ?? false),
        };
        saveFunFeatures(nextFeatures);
        return { ...prev, funFeatures: nextFeatures };
      });
    },
    [isInvited],
  );

  const handleSetAllFunFeatures = useCallback(
    (enabled: boolean) => {
      if (isInvited) return;
      const nextFeatures = createAllFunFeatures(enabled);
      saveFunFeatures(nextFeatures);
      setConfig((prev) => ({ ...prev, funFeatures: nextFeatures }));
    },
    [isInvited],
  );

  const handleLeaveInvitedRoom = useCallback(() => {
    setIsInvited(false);
    setBattleError(null);
    setRoomScoreboard(null);
    activeAttemptRef.current = {};
    setConfig((prev) => ({
      ...prev,
      roomCode: undefined,
      seed: undefined,
      challengeTarget: undefined,
      stopOnTarget: false,
      battleRules: {
        ...prev.battleRules,
        stopOnTarget: false,
        targetScore: undefined,
      },
    }));
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const ensureBattleRoom = useCallback(
    async (baseConfig: GameConfig, profile: typeof playerProfile): Promise<GameConfig> => {
      if (baseConfig.playMode !== 'battle') return baseConfig;
      const roomCode = baseConfig.roomCode ?? generateRoomCode();
      const seed = baseConfig.seed ?? Math.floor(100000 + Math.random() * 899999);
      let nextCfg: GameConfig = { ...baseConfig, roomCode, seed };
      if (isSupabaseConfigured) {
        const created = await createBattleRoom(profile, nextCfg, roomCode, seed);
        if (created) {
          nextCfg = {
            ...nextCfg,
            themeId: created.themeId,
            difficultyId: created.difficultyId,
            battleSubMode: created.battleSubMode,
            roomCode: created.roomCode,
            seed: created.seed,
            stopOnTarget: created.stopOnTarget,
            battleRules: {
              maxAttempts: created.maxAttempts,
              scoringMode: created.scoringMode,
              durationMinutes: created.durationMinutes,
              stopOnTarget: created.stopOnTarget,
              targetScore: created.targetScore ?? nextCfg.battleRules.targetScore,
            },
          };
        }
      }
      setConfig(nextCfg);
      return nextCfg;
    },
    [],
  );

  const launchGameWithFairCheck = useCallback(
    async (targetConfig: GameConfig) => {
      if (isLaunchingRef.current) return;
      isLaunchingRef.current = true;
      try {
        const clean = sanitizeNickname(nicknameInput);
        let activeProfile = playerProfile;
        if (clean !== playerProfile.nickname) {
          const ok = await handleCommitNickname(clean);
          if (!ok) {
            showToast('🚫 이미 사용 중인 닉네임입니다. 다른 별명을 입력해 주세요.');
            return;
          }
          activeProfile = { ...playerProfile, nickname: clean };
        } else {
          saveNicknameLocally(clean);
        }

        setBattleError(null);
        setCardModal(null);

        if (targetConfig.playMode === 'battle') {
          const prepared = await ensureBattleRoom(targetConfig, activeProfile);
          const roomCode = prepared.roomCode!;
          const isTeam = prepared.battleSubMode === '2v2' || prepared.battleSubMode === '3v3';
          const attempt = await startBattleAttempt(
            roomCode,
            activeProfile,
            prepared.battleRules,
            isTeam ? (prepared.team ?? 'red') : undefined,
          );

          if (!attempt.ok) {
            const msg = describeRejectReason(attempt.rejectReason);
            setBattleError(msg);
            showToast(msg);
            if (isSupabaseConfigured) {
              const refreshed = await fetchBattleRoomScoreboard(roomCode);
              if (refreshed) setRoomScoreboard(refreshed);
            }
            return;
          }

          activeAttemptRef.current = {
            roomCode,
            attemptId: attempt.attemptId,
            team: attempt.assignedTeam ?? prepared.team,
          };
          if (attempt.maxAttempts > 0) {
            showToast(`⚔️ ${attempt.attemptNo}/${attempt.maxAttempts}번째 공식 도전 시작!`);
          }

          // 도전장 목표 점수 또는 대결방 현재 1위 점수를 인게임 목표 점수로 반영
          const roomTopScore =
            roomScoreboard && roomScoreboard.players.length > 0
              ? Math.max(...roomScoreboard.players.map((p) => p.countedScore))
              : 0;
          const effectiveTarget =
            prepared.challengeTarget ??
            (prepared.battleRules.stopOnTarget ? prepared.battleRules.targetScore : undefined) ??
            (roomTopScore > 0 ? roomTopScore : undefined);

          if (fullscreenSupported && !userExitedFsRef.current && !isFullscreen()) {
            void enterFullscreen();
          }
          engine.startGame({
            ...prepared,
            challengeTarget: effectiveTarget,
            stopOnTarget: Boolean(prepared.battleRules.stopOnTarget),
          });
          return;
        }

        activeAttemptRef.current = {};
        if (fullscreenSupported && !userExitedFsRef.current && !isFullscreen()) {
          void enterFullscreen();
        }
        engine.startGame(targetConfig);
      } finally {
        isLaunchingRef.current = false;
      }
    },
    [
      engine,
      ensureBattleRoom,
      fullscreenSupported,
      handleCommitNickname,
      nicknameInput,
      playerProfile,
      roomScoreboard,
      showToast,
    ],
  );

  const handleStart = useCallback(() => {
    if (fullscreenSupported && !userExitedFsRef.current && !isFullscreen()) {
      void enterFullscreen();
    }
    void launchGameWithFairCheck(config);
  }, [config, fullscreenSupported, launchGameWithFairCheck]);

  const handleStartDemo = useCallback(() => {
    setBattleError(null);
    setCardModal(null);
    activeAttemptRef.current = {};
    engine.startGame({
      ...config,
      playMode: 'solo',
      isDemo: true,
      seed: config.seed ?? Math.floor(100000 + Math.random() * 899999),
    });
  }, [config, engine]);

  const handleStartManualFromDemo = useCallback(() => {
    void launchGameWithFairCheck({ ...config, isDemo: false });
  }, [config, launchGameWithFairCheck]);

  const handleToggleDemoSpeed = useCallback(() => {
    engine.setDemoSpeed(hud.demoSpeed === 1 ? 2 : 1);
  }, [engine, hud.demoSpeed]);

  const handleFuseItems = useCallback(() => {
    engine.fuseItems();
  }, [engine]);

  useEffect(() => {
    if (hud.state !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (hud.isPaused) engine.resumeGame();
      else engine.pauseGame();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine, hud.state, hud.isPaused]);

  const handleToggleFullscreen = useCallback(() => {
    const wasFullscreen = isFullscreen();
    if (wasFullscreen) {
      userExitedFsRef.current = true;
    } else {
      userExitedFsRef.current = false;
    }
    void toggleFullscreen().then((entered) => {
      if (!wasFullscreen && !entered && inKakaoInApp) {
        showToast('🌐 이 기기 카톡 내에서는 상단 [새 브라우저로 열기]로 전체화면 이용 가능!');
      }
    });
  }, [inKakaoInApp, showToast]);

  const handleRestart = useCallback(() => {
    const nextCfg: GameConfig =
      config.playMode === 'battle'
        ? config
        : {
            ...config,
            seed: undefined,
          };
    void launchGameWithFairCheck(nextCfg);
  }, [config, launchGameWithFairCheck]);

  const handleTogglePause = useCallback(() => {
    if (hud.isPaused) {
      engine.resumeGame();
    } else {
      engine.pauseGame();
    }
  }, [engine, hud.isPaused]);

  const handleExitGame = useCallback(() => {
    setCardModal(null);
    programmaticFsExitRef.current = true;
    void exitFullscreen();
    engine.returnToLobby();
  }, [engine]);

  const handleExitApp = useCallback(() => {
    setCardModal(null);
    setRulesModalTab(null);
    setLeaderboardOpen(false);
    programmaticFsExitRef.current = true;
    void exitFullscreen();
    engine.returnToLobby();
    setAppExited(true);
    try {
      window.close();
    } catch {
      // 브라우저 보안 정책상 직접 연 탭은 window.close()가 차단될 수 있음
    }
  }, [engine]);

  const handleOpenInviteCard = useCallback(() => {
    const clean = sanitizeNickname(nicknameInput);
    const activeProfile =
      clean !== playerProfile.nickname ? { ...playerProfile, nickname: clean } : playerProfile;
    const baseBattle: GameConfig = { ...config, playMode: 'battle' };
    void ensureBattleRoom(baseBattle, activeProfile).then((prepared) => {
      setCardAllowSwitch(false);
      setCardModal({
        kind: 'invite',
        themeId: prepared.themeId,
        difficultyId: prepared.difficultyId,
        playMode: 'battle',
        battleSubMode: prepared.battleSubMode,
        battleRules: prepared.battleRules,
        roomCode: prepared.roomCode,
        seed: prepared.seed!,
      });
    });
  }, [config, ensureBattleRoom, nicknameInput, playerProfile]);

  const handleOpenEndCard = useCallback(
    (kind: KakaoCardKind) => {
      if (!hud.endSummary) return;
      const summary = hud.endSummary;
      const openModal = (roomCode?: string, rules = config.battleRules) => {
        setCardAllowSwitch(true);
        setCardModal({
          kind,
          themeId: summary.themeId,
          difficultyId: summary.difficultyId,
          playMode: kind !== 'brag' ? 'battle' : summary.playMode,
          battleSubMode: summary.battleSubMode,
          battleRules: rules,
          roomCode,
          seed: summary.seed,
          score: summary.finalScore,
          bestScore: summary.bestScore,
          stats: summary.stats,
          chefTitle: summary.chefTitle,
          funFeatures: summary.funFeatures,
        });
      };

      if (kind !== 'brag' && !config.roomCode) {
        const clean = sanitizeNickname(nicknameInput);
        const activeProfile =
          clean !== playerProfile.nickname ? { ...playerProfile, nickname: clean } : playerProfile;
        void ensureBattleRoom(
          {
            ...config,
            themeId: summary.themeId,
            difficultyId: summary.difficultyId,
            playMode: 'battle',
            battleSubMode: summary.battleSubMode,
            seed: summary.seed,
          },
          activeProfile,
        ).then((prepared) => openModal(prepared.roomCode, prepared.battleRules));
      } else {
        openModal(config.roomCode, config.battleRules);
      }
    },
    [config, ensureBattleRoom, hud.endSummary, nicknameInput, playerProfile],
  );

  const handleSwitchCardKind = useCallback(
    (nextKind: KakaoCardKind) => {
      setCardModal((prev) => {
        if (!prev) return null;
        if (nextKind !== 'brag' && !prev.roomCode) {
          const clean = sanitizeNickname(nicknameInput);
          const activeProfile =
            clean !== playerProfile.nickname ? { ...playerProfile, nickname: clean } : playerProfile;
          void ensureBattleRoom(
            {
              ...config,
              themeId: prev.themeId,
              difficultyId: prev.difficultyId,
              playMode: 'battle',
              battleSubMode: prev.battleSubMode,
              battleRules: prev.battleRules ?? config.battleRules,
              seed: prev.seed,
            },
            activeProfile,
          ).then((prepared) => {
            setCardModal((cur) =>
              cur
                ? {
                    ...cur,
                    kind: nextKind,
                    playMode: 'battle',
                    roomCode: prepared.roomCode,
                    battleRules: prepared.battleRules,
                  }
                : null,
            );
          });
        }
        return {
          ...prev,
          kind: nextKind,
          playMode: nextKind !== 'brag' ? 'battle' : prev.playMode,
        };
      });
    },
    [config, ensureBattleRoom, nicknameInput, playerProfile],
  );

  const handleUseItem = useCallback(
    (idx: 0 | 1) => {
      engine.useItemSlot(idx);
    },
    [engine],
  );

  const handleResumeGame = useCallback(() => {
    engine.resumeGame();
  }, [engine]);

  const handleToggleBgm = useCallback(() => {
    setAudioPrefs((prev) => {
      const nextMuted = !prev.bgmMuted;
      engine.setBgmMuted(nextMuted);
      return { ...prev, bgmMuted: nextMuted };
    });
  }, [engine]);

  const handleToggleSfx = useCallback(() => {
    setAudioPrefs((prev) => {
      const nextMuted = !prev.sfxMuted;
      engine.setSfxMuted(nextMuted);
      return { ...prev, sfxMuted: nextMuted };
    });
  }, [engine]);

  const shellClasses = [
    'app-shell',
    `theme-${hud.state === 'idle' ? config.themeId : hud.themeId}`,
    hud.isFever ? 'fever' : '',
    hud.isUrgent ? 'urgent' : '',
    hud.isCritical ? 'critical' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClasses} data-ui-zoom={uiZoom}>
      {(hud.state === 'idle' || hud.state === 'ended') && (
        <div className={`banner-toast banner-toast-global${toastVisible ? ' show' : ''}`}>
          {toastText}
        </div>
      )}
      {appExited ? (
        <div className="exited-screen">
          <div className="exited-card">
            <div className="exited-emoji">👋</div>
            <h2 className="exited-title">스냅팝 90을 종료했습니다</h2>
            <p className="exited-desc">
              브라우저 보안 정책으로 탭이 자동으로 닫히지 않은 경우,
              <br />
              현재 탭을 닫거나 아래 버튼으로 다시 열 수 있습니다.
            </p>
            <button
              type="button"
              className="btn-primary btn-cta-main"
              onClick={() => setAppExited(false)}
            >
              🔄 대기화면으로 돌아가기
            </button>
          </div>
        </div>
      ) : hud.state === 'idle' ? (
        <StartOverlay
          config={config}
          isInvited={isInvited}
          roomScoreboard={roomScoreboard}
          battleError={battleError}
          playerId={playerProfile.id}
          nickname={nicknameInput}
          isNicknameRegistered={playerProfile.nickname !== '익명 셰프'}
          nicknameError={nicknameError}
          nicknameSaved={nicknameSaved}
          dataRefreshKey={dataRefreshKey}
          fullscreenActive={fullscreenActive}
          fullscreenSupported={fullscreenSupported}
          inKakaoInApp={inKakaoInApp}
          uiZoom={uiZoom}
          onCycleUiZoom={handleCycleUiZoom}
          onOpenExternalBrowser={() => {
            const res = openInExternalBrowser(window.location.href, uiZoom);
            if (res === 'ios-guide') {
              showToast('🧭 안 열리면 우측 하단 ··· → Safari로 열기를 눌러주세요!');
            }
          }}
          onChangeNickname={handleChangeNickname}
          onCommitNickname={handleCommitNickname}
          onToggleFullscreen={handleToggleFullscreen}
          onChangeTheme={handleChangeTheme}
          onChangeDifficulty={handleChangeDifficulty}
          onChangePlayMode={handleChangePlayMode}
          onChangeBattleSubMode={handleChangeBattleSubMode}
          onChangeMaxAttempts={handleChangeMaxAttempts}
          onChangeScoringMode={handleChangeScoringMode}
          onChangeDurationMinutes={handleChangeDurationMinutes}
          onChangeStopOnTarget={handleChangeStopOnTarget}
          onChangeTeam={handleChangeTeam}
          onToggleFunFeature={handleToggleFunFeature}
          onSetAllFunFeatures={handleSetAllFunFeatures}
          onLeaveInvitedRoom={handleLeaveInvitedRoom}
          onStart={handleStart}
          onStartDemo={handleStartDemo}
          onOpenInviteCard={handleOpenInviteCard}
          onOpenIntroCard={() => setRulesModalTab('intro')}
          onOpenRulesCard={() => setRulesModalTab(config.playMode === 'battle' ? 'battle' : 'basic')}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onExitApp={handleExitApp}
        />
      ) : (
        <>
          <HudTop
            score={hud.score}
            bestScore={hud.bestScore}
            targetScore={hud.targetScore}
            combo={hud.combo}
            timeLeftSec={hud.timeLeftSec}
            isUrgent={hud.isUrgent}
            isCritical={hud.isCritical}
            hintActive={hud.hintActive}
            bgmMuted={audioPrefs.bgmMuted}
            sfxMuted={audioPrefs.sfxMuted}
            onToggleBgm={handleToggleBgm}
            onToggleSfx={handleToggleSfx}
          />

          <RecipeBar
            themeId={hud.themeId}
            recipe={hud.recipe}
            showLobbyBtn={hud.state === 'playing'}
            isPaused={hud.isPaused}
            fullscreenSupported={fullscreenSupported}
            fullscreenActive={fullscreenActive}
            onToggleFullscreen={handleToggleFullscreen}
            onTogglePause={handleTogglePause}
          />

          <BattleLiveBar
            playMode={hud.playMode}
            battleSubMode={hud.battleSubMode}
            currentScore={hud.score}
            timeLeftSec={hud.timeLeftSec}
            ghostPaceEnabled={Boolean(hud.funFeatures.ghostPace)}
            team={activeAttemptRef.current.team ?? config.team}
            playerId={playerProfile.id}
            roomScoreboard={roomScoreboard}
          />

          {hud.state === 'playing' && hud.isDemo && (
            <div className="demo-bar">
              <span className="demo-bar-label">🤖 AI 데모 자동 플레이</span>
              <div className="demo-bar-actions">
                <button type="button" className="demo-mini-btn" onClick={handleToggleDemoSpeed}>
                  {hud.demoSpeed}× 속도
                </button>
                <button
                  type="button"
                  className="demo-mini-btn primary"
                  onClick={handleStartManualFromDemo}
                >
                  🎮 직접 하기
                </button>
                <button type="button" className="demo-mini-btn danger" onClick={handleExitGame}>
                  ⏹ 종료
                </button>
              </div>
            </div>
          )}

          <GameCanvas
            engine={engine}
            playMode={hud.playMode}
            gameState={hud.state}
            demoSpeed={hud.demoSpeed}
            toastText={toastText}
            toastVisible={toastVisible}
            isPaused={hud.isPaused}
            onResume={handleResumeGame}
            onExitToLobby={handleExitGame}
          />

          <HudBottom
            gaugePct={hud.gaugePct}
            items={hud.items}
            canFuseItems={hud.canFuseItems}
            activeGimmickBadge={hud.activeGimmickBadge}
            onUseItem={handleUseItem}
            onFuseItems={handleFuseItems}
          />

          {hud.state === 'ended' && hud.endSummary && (
            <Suspense fallback={null}>
              <EndOverlay
                summary={hud.endSummary}
                playerId={playerProfile.id}
                syncStatus={syncStatus}
                syncResult={syncResult}
                roomScoreboard={roomScoreboard}
                seedRankings={seedRankings}
                onRestart={handleRestart}
                onStartManualFromDemo={handleStartManualFromDemo}
                onExit={handleExitGame}
                onOpenCard={handleOpenEndCard}
                onOpenLeaderboard={() => setLeaderboardOpen(true)}
              />
            </Suspense>
          )}
        </>
      )}

      <Suspense fallback={null}>
        {cardModal && (
          <KakaoCardModal
            data={cardModal}
            allowSwitchKind={cardAllowSwitch}
            onChangeKind={handleSwitchCardKind}
            onClose={() => setCardModal(null)}
          />
        )}

        {rulesModalTab && (
          <RulesCardModal
            initialTab={rulesModalTab}
            onClose={() => setRulesModalTab(null)}
          />
        )}

        {leaderboardOpen && (
          <LeaderboardModal
            initialThemeId={hud.state === 'idle' ? config.themeId : hud.themeId}
            initialDifficultyId={hud.state === 'idle' ? config.difficultyId : hud.difficultyId}
            playerId={playerProfile.id}
            roomScoreboard={roomScoreboard}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
