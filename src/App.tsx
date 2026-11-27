import { useCallback, useEffect, useRef, useState } from 'react';
import { EndOverlay } from './components/EndOverlay';
import { GameCanvas } from './components/GameCanvas';
import { HudBottom } from './components/HudBottom';
import { HudTop } from './components/HudTop';
import { KakaoCardModal } from './components/KakaoCardModal';
import { RecipeBar } from './components/RecipeBar';
import { StartOverlay } from './components/StartOverlay';
import { ChefPopEngine } from './game/engine';
import {
  enterFullscreen,
  exitFullscreen,
  isFullscreen,
  isFullscreenSupported,
  toggleFullscreen,
} from './game/fullscreen';
import { parseInviteFromUrl } from './game/invite';
import type { KakaoCardData, KakaoCardKind } from './game/shareCard';
import type {
  BattleSubMode,
  DifficultyId,
  GameConfig,
  HudSnapshot,
  PlayMode,
  ThemeId,
} from './game/types';

export function App() {
  const [initialInvite] = useState(() => parseInviteFromUrl());
  const [config, setConfig] = useState<GameConfig>(initialInvite.config);
  const [cardModal, setCardModal] = useState<KakaoCardData | null>(null);
  const [cardAllowSwitch, setCardAllowSwitch] = useState(false);

  const [fullscreenActive, setFullscreenActive] = useState(() => isFullscreen());
  const fullscreenSupported = isFullscreenSupported();

  useEffect(() => {
    const syncFs = () => setFullscreenActive(isFullscreen());
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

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
    }, 2000);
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

  const handleChangeTheme = useCallback((themeId: ThemeId) => {
    setConfig((prev) => ({ ...prev, themeId }));
  }, []);

  const handleChangeDifficulty = useCallback((difficultyId: DifficultyId) => {
    setConfig((prev) => ({ ...prev, difficultyId }));
  }, []);

  const handleChangePlayMode = useCallback((playMode: PlayMode) => {
    setConfig((prev) => ({ ...prev, playMode }));
  }, []);

  const handleChangeBattleSubMode = useCallback((battleSubMode: BattleSubMode) => {
    setConfig((prev) => ({ ...prev, battleSubMode }));
  }, []);

  const handleStart = useCallback(() => {
    setCardModal(null);
    void enterFullscreen();
    engine.startGame(config);
  }, [engine, config]);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen();
  }, []);

  const handleRestart = useCallback(() => {
    setCardModal(null);
    engine.startGame({
      ...config,
      seed: initialInvite.isInvited ? config.seed : undefined,
    });
  }, [engine, config, initialInvite.isInvited]);

  const handleReturnLobby = useCallback(() => {
    setCardModal(null);
    engine.returnToLobby();
  }, [engine]);

  const handleExitGame = useCallback(() => {
    setCardModal(null);
    void exitFullscreen();
    engine.returnToLobby();
  }, [engine]);

  const handleOpenInviteCard = useCallback(() => {
    const battleSeed = config.seed ?? Math.floor(100000 + Math.random() * 899999);
    const nextConfig: GameConfig = { ...config, playMode: 'battle', seed: battleSeed };
    setConfig(nextConfig);
    setCardAllowSwitch(false);
    setCardModal({
      kind: 'invite',
      themeId: nextConfig.themeId,
      difficultyId: nextConfig.difficultyId,
      playMode: 'battle',
      battleSubMode: nextConfig.battleSubMode,
      seed: battleSeed,
    });
  }, [config]);

  const handleOpenEndCard = useCallback(
    (kind: KakaoCardKind) => {
      if (!hud.endSummary) return;
      setCardAllowSwitch(true);
      setCardModal({
        kind,
        themeId: hud.endSummary.themeId,
        difficultyId: hud.endSummary.difficultyId,
        playMode: hud.endSummary.playMode,
        battleSubMode: hud.endSummary.battleSubMode,
        seed: hud.endSummary.seed,
        score: hud.endSummary.finalScore,
        bestScore: hud.endSummary.bestScore,
        stats: hud.endSummary.stats,
      });
    },
    [hud.endSummary],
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
    <div className={shellClasses}>
      {hud.state === 'idle' ? (
        <StartOverlay
          config={config}
          isInvited={initialInvite.isInvited}
          fullscreenActive={fullscreenActive}
          fullscreenSupported={fullscreenSupported}
          onToggleFullscreen={handleToggleFullscreen}
          onChangeTheme={handleChangeTheme}
          onChangeDifficulty={handleChangeDifficulty}
          onChangePlayMode={handleChangePlayMode}
          onChangeBattleSubMode={handleChangeBattleSubMode}
          onStart={handleStart}
          onOpenInviteCard={handleOpenInviteCard}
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
            fullscreenSupported={fullscreenSupported}
            fullscreenActive={fullscreenActive}
            onToggleFullscreen={handleToggleFullscreen}
            onReturnLobby={handleReturnLobby}
          />

          <GameCanvas engine={engine} toastText={toastText} toastVisible={toastVisible} />

          <HudBottom gaugePct={hud.gaugePct} items={hud.items} onUseItem={handleUseItem} />

          {hud.state === 'ended' && hud.endSummary && (
            <EndOverlay
              summary={hud.endSummary}
              onRestart={handleRestart}
              onExit={handleExitGame}
              onOpenCard={handleOpenEndCard}
            />
          )}
        </>
      )}

      {cardModal && (
        <KakaoCardModal
          data={cardModal}
          allowSwitchKind={cardAllowSwitch}
          onChangeKind={handleSwitchCardKind}
          onClose={() => setCardModal(null)}
        />
      )}
    </div>
  );
}

export default App;
