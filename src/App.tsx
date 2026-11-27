import { useCallback, useEffect, useRef, useState } from 'react';
import { EndOverlay } from './components/EndOverlay';
import { GameCanvas } from './components/GameCanvas';
import { HudBottom } from './components/HudBottom';
import { HudTop } from './components/HudTop';
import { RecipeBar } from './components/RecipeBar';
import { StartOverlay } from './components/StartOverlay';
import { ChefPopEngine } from './game/engine';
import {
  enterFullscreen,
  isFullscreen,
  isFullscreenSupported,
  toggleFullscreen,
} from './game/fullscreen';
import { parseInviteFromUrl, shareKakaoInvite } from './game/invite';
import type { BattleSubMode, DifficultyId, GameConfig, HudSnapshot, PlayMode, ThemeId } from './game/types';

export function App() {
  const [initialInvite] = useState(() => parseInviteFromUrl());
  const [config, setConfig] = useState<GameConfig>(initialInvite.config);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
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
    setInviteNotice(null);
    setShareNotice(null);
    // 모바일 브라우저(크롬 등)에서 시작 시 자동으로 상단 주소바·하단 시스템 바 숨김 시도
    void enterFullscreen();
    engine.startGame(config);
  }, [engine, config]);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen();
  }, []);

  const handleRestart = useCallback(() => {
    setShareNotice(null);
    // 초대받은 시드가 있으면 유지, 아니면 새 시드로 재시작
    engine.startGame({
      ...config,
      seed: initialInvite.isInvited ? config.seed : undefined,
    });
  }, [engine, config, initialInvite.isInvited]);

  const handleReturnLobby = useCallback(() => {
    setShareNotice(null);
    engine.returnToLobby();
  }, [engine]);

  const handleSendInvite = useCallback(async () => {
    const battleSeed = config.seed ?? Math.floor(100000 + Math.random() * 899999);
    const nextConfig: GameConfig = { ...config, playMode: 'battle', seed: battleSeed };
    setConfig(nextConfig);

    const result = await shareKakaoInvite(nextConfig, battleSeed);
    if (result === 'shared') {
      setInviteNotice(`📩 카톡 초청장 발송 완료! (동일 시드 #${battleSeed})`);
    } else if (result === 'copied') {
      setInviteNotice(`📋 초청장 복사 완료! 카톡방에 붙여넣기 하세요 (시드 #${battleSeed})`);
    } else {
      setInviteNotice(`⚔️ 시드 #${battleSeed} 준비 완료 — 주소창을 공유해 주세요`);
    }
  }, [config]);

  const handleShareResult = useCallback(async () => {
    if (!hud.endSummary) return;
    const result = await shareKakaoInvite(
      {
        themeId: hud.endSummary.themeId,
        difficultyId: hud.endSummary.difficultyId,
        playMode: 'battle',
        battleSubMode: hud.endSummary.battleSubMode,
        seed: hud.endSummary.seed,
      },
      hud.endSummary.seed,
      hud.endSummary.finalScore,
    );
    if (result === 'shared') {
      setShareNotice('📩 결과 도전장을 공유했습니다!');
    } else if (result === 'copied') {
      setShareNotice('📋 결과 도전장이 복사됐어요! 카톡방에 붙여넣기 하세요.');
    }
  }, [hud.endSummary]);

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
          inviteNotice={inviteNotice}
          fullscreenActive={fullscreenActive}
          fullscreenSupported={fullscreenSupported}
          onToggleFullscreen={handleToggleFullscreen}
          onChangeTheme={handleChangeTheme}
          onChangeDifficulty={handleChangeDifficulty}
          onChangePlayMode={handleChangePlayMode}
          onChangeBattleSubMode={handleChangeBattleSubMode}
          onStart={handleStart}
          onSendInvite={handleSendInvite}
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
              shareNotice={shareNotice}
              onRestart={handleRestart}
              onReturnLobby={handleReturnLobby}
              onShareResult={handleShareResult}
            />
          )}
        </>
      )}
    </div>
  );
}

export default App;
