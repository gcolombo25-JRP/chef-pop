import { memo, useEffect, useRef } from 'react';
import { drawIngredient } from '../game/ingredientsArt';
import type { IngredientKind } from '../game/types';

interface IngredientIconProps {
  kind: IngredientKind;
  size?: number;
}

export const IngredientIcon = memo(function IngredientIcon({
  kind,
  size = 18,
}: IngredientIconProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    drawIngredient(ctx, kind, size * 0.44);
    ctx.restore();
  }, [kind, size]);

  return (
    <canvas
      ref={canvasRef}
      className="ingredient-mini-canvas"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
});
