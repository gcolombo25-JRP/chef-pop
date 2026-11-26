import { useCallback, useEffect, useRef, useState } from 'react';
import { EndOverlay } from './components/EndOverlay';
import { GameCanvas } from './components/GameCanvas';
import { HudBottom } from './components/HudBottom';
import { HudTop } from './components/HudTop';
import { RecipeBar } from './components/RecipeBar';
import { StartOverlay } from './components/StartOverlay';
import { ChefPopEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

export function App() {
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

  const handleStart = useCallback(() => {
    engine.startGame();
  }, [engine]);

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
    hud.isFever ? 'fever' : '',
    hud.isUrgent ? 'urgent' : '',
    hud.isCritical ? 'critical' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClasses}>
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

      <RecipeBar recipe={hud.recipe} />

      <GameCanvas engine={engine} toastText={toastText} toastVisible={toastVisible} />

      <HudBottom gaugePct={hud.gaugePct} items={hud.items} onUseItem={handleUseItem} />

      {hud.state === 'idle' && <StartOverlay onStart={handleStart} />}
      {hud.state === 'ended' && hud.endSummary && (
        <EndOverlay summary={hud.endSummary} onRestart={handleStart} />
      )}
    </div>
  );
}

export default App;
