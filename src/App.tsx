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
  syncPlayerNickname,
  type BattleRoomScoreboard,
  type LeaderboardEntry,
  type SubmitRecordResult,
} from './lib/supabase';
import { fetchLatestAppVersion, reloadWithVersionBust } from './lib/versionCheck';

export function App() {
  const [initialInvite] = useState(() => parseInviteFromUrl());
  const [isInvited, setIsInvited] = useState(initialInvite.isInvited);
  const [config, setConfig] = useState<GameConfig>(initialInvite.config);
  const [cardModal, setCardModal] = useState<KakaoCardData | null>(null);
  const [cardAllowSwitch, setCardAllowSwitch] = useState(false);
  const [rulesModalTab, setRulesModalTab] = useState<RulesCardTab | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const userExitedFsRef = useRef(false);

  const [playerProfile, setPlayerProfile] = useState(() => getOrCreatePlayerProfile());
  const [nicknameInput, setNicknameInput] = useState(() => playerProfile.nickname);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [nicknameSaved, setNicknameSaved] = useState(false);
  const [dataRefreshKey, setDataRefreshKey] = useState(0);

  // 앱 시작 시 서버에 등록된 내 실제 닉네임과 로컬 닉네임 불일치 자동 동기화
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    void fetchPlayerNickname(playerProfile.id).then((serverName) => {
      if (cancelled || !serverName || serverName === playerProfile.nickname) return;
      const synced = saveNicknameLocally(serverName);
      setPlayerProfile((prev) => ({ ...prev, nickname: synced }));
      setNicknameInput(synced);
    });
    return () => {
      cancelled = true;
    };
  }, [playerProfile.id]);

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
    const syncFs = () => setFullscreenActive(isFullscreen());
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  // 접속 시 전체화면 진입 시도 (브라우저 정책상 자동 호출이 차단되면 첫 클릭/터치 시 즉시 전환)
  useEffect(() => {
    if (!fullscreenSupported) return;
    if (!userExitedFsRef.current && !isFullscreen()) {
      void enterFullscreen();
    }

    const tryAutoFullscreen = () => {
      if (userExitedFsRef.current || isFullscreen()) {
        window.removeEventListener('pointerdown', tryAutoFullscreen);
        window.removeEventListener('keydown', tryAutoFullscreen);
        return;
      }
      void enterFullscreen().then((ok) => {
        if (ok) {
          window.removeEventListener('pointerdown', tryAutoFullscreen);
          window.removeEventListener('keydown', tryAutoFullscreen);
        }
      });
    };
    window.addEventListener('pointerdown', tryAutoFullscreen, { passive: true });
    window.addEventListener('keydown', tryAutoFullscreen, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', tryAutoFullscreen);
      window.removeEventListener('keydown', tryAutoFullscreen);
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
  hudStateRef.current = hud.state;

  // 폰/PC 캐시 불일치 방지: 진입·복귀·주기적 버전 확인 후 대기 화면에서 자동 업데이트
  useEffect(() => {
    let checking = false;
    const checkVersion = async () => {
      if (checking) return;
      checking = true;
      try {
        const latest = await fetchLatestAppVersion();
        if (!latest) return;
        if (hudStateRef.current === 'idle') {
          reloadWithVersionBust(latest);
        } else if (pendingUpdateVerRef.current !== latest) {
          pendingUpdateVerRef.current = latest;
          showToast(`🔄 새 버전(${latest})이 있습니다. 종료 후 자동 업데이트됩니다.`);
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
    if (hud.state === 'idle' && pendingUpdateVerRef.current) {
      reloadWithVersionBust(pendingUpdateVerRef.current);
    }
  }, [hud.state]);

  useEffect(() => {
    engine.setCallbacks({
      onHudChange: setHud,
      onToast: showToast,
    });
  }, [engine, showToast]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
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
        battleRules: {
          maxAttempts: r.maxAttempts,
          scoringMode: r.scoringMode,
          durationMinutes: r.durationMinutes,
          stopOnTarget: prev.battleRules.stopOnTarget,
          targetScore: prev.battleRules.targetScore,
        },
        seed: r.seed,
        roomCode: r.roomCode,
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [config.roomCode, dataRefreshKey]);

  // 게임 종료 시 자동으로 Supabase chef_pop 스키마에 기록 저장 + 대결방 스코어보드 갱신
  useEffect(() => {
    const summary = hud.endSummary;
    if (hud.state !== 'ended' || !summary) {
      submittedSummaryRef.current = null;
      return;
    }
    if (submittedSummaryRef.current === summary) return;
    submittedSummaryRef.current = summary;

    let cancelled = false;
    setSyncStatus(isSupabaseConfigured ? 'saving' : 'local');
    setSyncResult(null);
    setSeedRankings([]);

    const ctx = activeAttemptRef.current;

    void submitGameRecord(playerProfile, summary, ctx).then(async (res) => {
      if (cancelled) return;
      setSyncResult(res);
      setDataRefreshKey((k) => k + 1);

      if (res.synced) {
        setSyncStatus('synced');
        if (ctx.roomCode) {
          const board = await fetchBattleRoomScoreboard(ctx.roomCode);
          if (!cancelled && board) {
            setRoomScoreboard(board);
          }
        } else if (summary.playMode === 'battle' || (res.seedTotalPlayers ?? 0) > 1) {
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
  }, [hud.state, hud.endSummary, playerProfile]);

  const handleChangeNickname = useCallback((nextName: string) => {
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
      setNicknameInput(finalName);
      setPlayerProfile((prev) => ({ ...prev, nickname: finalName }));
      setNicknameSaved(true);
      setDataRefreshKey((k) => k + 1);
      window.setTimeout(() => setNicknameSaved(false), 2000);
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
      const nextCfg: GameConfig = { ...baseConfig, roomCode, seed };
      setConfig(nextCfg);
      if (isSupabaseConfigured) {
        await createBattleRoom(profile, nextCfg, roomCode, seed);
      }
      return nextCfg;
    },
    [],
  );

  const launchGameWithFairCheck = useCallback(
    async (targetConfig: GameConfig) => {
      const clean = saveNicknameLocally(nicknameInput);
      let activeProfile = playerProfile;
      if (clean !== playerProfile.nickname) {
        const ok = await handleCommitNickname(clean);
        if (!ok) {
          showToast('🚫 이미 사용 중인 닉네임입니다. 다른 별명을 입력해 주세요.');
          return;
        }
        activeProfile = { ...playerProfile, nickname: clean };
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

        void enterFullscreen();
        engine.startGame({
          ...prepared,
          challengeTarget: effectiveTarget,
          stopOnTarget: Boolean(prepared.battleRules.stopOnTarget),
        });
        return;
      }

      activeAttemptRef.current = {};
      void enterFullscreen();
      engine.startGame(targetConfig);
    },
    [engine, ensureBattleRoom, handleCommitNickname, nicknameInput, playerProfile, roomScoreboard, showToast],
  );

  const handleStart = useCallback(() => {
    if (fullscreenSupported && !userExitedFsRef.current && !isFullscreen()) {
      void enterFullscreen();
    }
    void launchGameWithFairCheck(config);
  }, [config, fullscreenSupported, launchGameWithFairCheck]);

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
    void exitFullscreen();
    engine.returnToLobby();
  }, [engine]);

  const handleExitApp = useCallback(() => {
    setCardModal(null);
    setRulesModalTab(null);
    setLeaderboardOpen(false);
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
    const clean = saveNicknameLocally(nicknameInput);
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
      const openModal = (roomCode?: string) => {
        setCardAllowSwitch(true);
        setCardModal({
          kind,
          themeId: summary.themeId,
          difficultyId: summary.difficultyId,
          playMode: kind === 'challenge' ? 'battle' : summary.playMode,
          battleSubMode: summary.battleSubMode,
          battleRules: config.battleRules,
          roomCode,
          seed: summary.seed,
          score: summary.finalScore,
          bestScore: summary.bestScore,
          stats: summary.stats,
        });
      };

      if (kind !== 'brag' && !config.roomCode) {
        const clean = saveNicknameLocally(nicknameInput);
        const activeProfile =
          clean !== playerProfile.nickname ? { ...playerProfile, nickname: clean } : playerProfile;
        void ensureBattleRoom(
          { ...config, playMode: 'battle', seed: summary.seed },
          activeProfile,
        ).then((prepared) => openModal(prepared.roomCode));
      } else {
        openModal(config.roomCode);
      }
    },
    [config, ensureBattleRoom, hud.endSummary, nicknameInput, playerProfile],
  );

  const handleSwitchCardKind = useCallback((nextKind: KakaoCardKind) => {
    setCardModal((prev) => (prev ? { ...prev, kind: nextKind } : null));
  }, []);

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
      {hud.state === 'idle' && (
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
          onLeaveInvitedRoom={handleLeaveInvitedRoom}
          onStart={handleStart}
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
            team={activeAttemptRef.current.team ?? config.team}
            playerId={playerProfile.id}
            roomScoreboard={roomScoreboard}
          />

          <GameCanvas
            engine={engine}
            toastText={toastText}
            toastVisible={toastVisible}
            isPaused={hud.isPaused}
            onResume={handleResumeGame}
            onExitToLobby={handleExitGame}
          />

          <HudBottom gaugePct={hud.gaugePct} items={hud.items} onUseItem={handleUseItem} />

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
