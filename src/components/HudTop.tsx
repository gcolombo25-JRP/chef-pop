import { memo } from 'react';

interface HudTopProps {
  score: number;
  bestScore: number;
  targetScore: number;
  combo: number;
  timeLeftSec: number;
  isUrgent: boolean;
  isCritical: boolean;
  hintActive: boolean;
  bgmMuted: boolean;
  sfxMuted: boolean;
  onToggleBgm: () => void;
  onToggleSfx: () => void;
}

function formatTime(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const HudTop = memo(function HudTop({
  score,
  bestScore,
  targetScore,
  combo,
  timeLeftSec,
  isUrgent,
  isCritical,
  hintActive,
  bgmMuted,
  sfxMuted,
  onToggleBgm,
  onToggleSfx,
}: HudTopProps) {
  const remainingTarget = Math.max(0, targetScore - score);
  const targetCleared = score > 0 && remainingTarget === 0;

  return (
    <header className="hud-top">
      <div className="hud-box">
        <span className="hud-label">
          SCORE
          {combo >= 2 && <span className="combo-badge">🔥 {combo} COMBO</span>}
          {hintActive && <span className="hint-badge">💡60%</span>}
        </span>
        <span className="hud-val">{score.toLocaleString()}</span>
      </div>

      <div className="hud-center">
        <button
          type="button"
          className={`audio-btn${bgmMuted ? ' muted' : ''}`}
          onClick={onToggleBgm}
          title={bgmMuted ? 'BGM 켜기' : 'BGM 끄기'}
          aria-label={bgmMuted ? 'BGM 켜기' : 'BGM 끄기'}
          aria-pressed={!bgmMuted}
        >
          🎵
        </button>

        <div className={`hud-box timer-box${isUrgent ? ' urgent' : ''}${isCritical ? ' critical' : ''}`}>
          <span className={`timer-val${isUrgent ? ' urgent' : ''}${isCritical ? ' critical' : ''}`}>
            {formatTime(timeLeftSec)}
          </span>
        </div>

        <button
          type="button"
          className={`audio-btn${sfxMuted ? ' muted' : ''}`}
          onClick={onToggleSfx}
          title={sfxMuted ? '효과음 켜기' : '효과음 끄기'}
          aria-label={sfxMuted ? '효과음 켜기' : '효과음 끄기'}
          aria-pressed={!sfxMuted}
        >
          {sfxMuted ? '🔇' : '🔊'}
        </button>
      </div>

      <div className="hud-box hud-box-right">
        <span className="hud-label">
          🎯 목표 {targetScore.toLocaleString()}
          <span className={`target-rem-badge${targetCleared ? ' cleared' : ''}`}>
            {targetCleared ? ' 🔥달성!' : ` (-${remainingTarget.toLocaleString()})`}
          </span>
        </span>
        <span className="hud-val hud-val-best">
          <span className="hud-best-tag">BEST </span>
          {bestScore.toLocaleString()}
        </span>
      </div>
    </header>
  );
});
