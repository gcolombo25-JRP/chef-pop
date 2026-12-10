import { memo, useEffect, useRef } from 'react';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../game/constants';
import type { ChefPopEngine } from '../game/engine';
import { BATTLE_CANVAS_HEIGHT, clampViewportHeight } from '../game/layout';
import type { GameState, PlayMode, Point } from '../game/types';

interface GameCanvasProps {
  engine: ChefPopEngine;
  playMode: PlayMode;
  gameState: GameState;
  demoSpeed?: 1 | 2;
  toastText: string;
  toastVisible: boolean;
  isPaused: boolean;
  onResume: () => void;
  onExitToLobby: () => void;
}

export const GameCanvas = memo(function GameCanvas({
  engine,
  playMode,
  gameState,
  demoSpeed = 1,
  toastText,
  toastVisible,
  isPaused,
  onResume,
  onExitToLobby,
}: GameCanvasProps) {
  const wrapRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isBattleRef = useRef(playMode === 'battle');
  const isPausedRef = useRef(isPaused);
  const gameStateRef = useRef(gameState);
  const demoSpeedRef = useRef<1 | 2>(demoSpeed);
  const resumeLoopRef = useRef<(() => void) | null>(null);
  const resyncSizeRef = useRef<(() => void) | null>(null);

  isBattleRef.current = playMode === 'battle';
  isPausedRef.current = isPaused;
  gameStateRef.current = gameState;
  demoSpeedRef.current = demoSpeed;
  isPausedRef.current = isPaused;
  gameStateRef.current = gameState;

  useEffect(() => {
    resyncSizeRef.current?.();
  }, [playMode]);

  useEffect(() => {
    if (gameState === 'playing' && !isPaused) {
      resumeLoopRef.current?.();
    } else {
      // 정지/종료/대기 전환 시에도 마지막 정지 프레임을 1회 그려 빈 화면 방지
      resyncSizeRef.current?.();
    }
  }, [gameState, isPaused]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let logicalH = CANVAS_HEIGHT;

    const renderStaticFrame = () => {
      try {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        engine.render(ctx);
      } catch (err) {
        console.error('[ChefPop] Static render error:', err);
      }
    };

    const syncSize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      // 대결 모드는 기기 화면비와 무관하게 고정 논리 높이(640)로 공정한 데드라인 보장
      logicalH = isBattleRef.current
        ? BATTLE_CANVAS_HEIGHT
        : clampViewportHeight(Math.round(CANVAS_WIDTH * (rect.height / rect.width)));

      engine.setViewportHeight(logicalH);
      const scale = Math.min(rect.width / CANVAS_WIDTH, rect.height / logicalH);
      canvas.style.width = `${Math.floor(CANVAS_WIDTH * scale)}px`;
      canvas.style.height = `${Math.floor(logicalH * scale)}px`;
      canvas.width = Math.round(CANVAS_WIDTH * dpr);
      canvas.height = Math.round(logicalH * dpr);
      renderStaticFrame();
    };

    resyncSizeRef.current = syncSize;
    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(wrap);

    let activePointerId: number | null = null;

    const toCanvasPoint = (clientX: number, clientY: number): Point => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
        y: ((clientY - rect.top) / rect.height) * logicalH,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activePointerId !== null) return;
      e.preventDefault();
      activePointerId = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      engine.handlePointerDown(toCanvasPoint(e.clientX, e.clientY));
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId === e.pointerId) {
        e.preventDefault();
        engine.handlePointerMove(toCanvasPoint(e.clientX, e.clientY));
        return;
      }
      if (activePointerId === null && e.pointerType === 'mouse') {
        engine.handlePointerHover(toCanvasPoint(e.clientX, e.clientY));
      }
    };

    const onPointerLeave = (e: PointerEvent) => {
      if (activePointerId === null && e.pointerType === 'mouse') {
        engine.handlePointerLeave();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      engine.handlePointerUp();
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      engine.cancelAim();
    };

    const onLostPointerCapture = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      engine.cancelAim();
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('lostpointercapture', onLostPointerCapture);
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('contextmenu', onContextMenu);

    let rafId = 0;
    let lastTime = performance.now();

    const shouldRunLoop = () => gameStateRef.current === 'playing' && !isPausedRef.current;

    const frame = (now: number) => {
      rafId = 0;
      if (!shouldRunLoop()) return;

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      try {
        const steps = demoSpeedRef.current === 2 ? 2 : 1;
        for (let i = 0; i < steps; i++) {
          engine.update(dt);
          if (gameStateRef.current !== 'playing') break;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        engine.render(ctx);
      } catch (err) {
        console.error('[ChefPop] Frame loop error:', err);
      }

      if (shouldRunLoop()) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    const startLoop = () => {
      if (rafId !== 0 || !shouldRunLoop()) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(frame);
    };

    resumeLoopRef.current = startLoop;
    startLoop();

    return () => {
      resumeLoopRef.current = null;
      resyncSizeRef.current = null;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      ro?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('lostpointercapture', onLostPointerCapture);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('contextmenu', onContextMenu);
    };
  }, [engine]);

  return (
    <main ref={wrapRef} className="canvas-wrap">
      <div className={`banner-toast${toastVisible ? ' show' : ''}`}>{toastText}</div>
      <canvas ref={canvasRef} className="game-canvas" />
      {isPaused && (
        <div className="pause-board-cover" role="dialog" aria-label="게임 일시정지">
          <div className="pause-card">
            <div className="pause-badge">⏸️ 잠깐 멈춤</div>
            <p className="pause-desc">
              타이머가 정지되었습니다.
              <br />
              공정한 진행을 위해 게임판이 가려집니다.
            </p>
            <div className="pause-actions">
              <button type="button" className="btn-primary btn-pause-resume" onClick={onResume}>
                ▶️ 계속 하기
              </button>
              <button type="button" className="btn-exit btn-pause-exit" onClick={onExitToLobby}>
                🏠 게임 종료 (대기 화면)
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
});
