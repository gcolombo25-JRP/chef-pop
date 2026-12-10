import {
  BUBBLE_RADIUS,
  CANVAS_WIDTH,
  CRITICAL_TIME_SEC,
  ITEM_SLOT_0_X,
  ITEM_SLOT_1_X,
  ITEM_SLOT_RADIUS,
  LAUNCHER_X,
  POT_HEIGHT,
  POT_WIDTH,
  POT_X,
  SWAP_PREVIEW_X,
  URGENT_TIME_SEC,
} from './constants';
import { gridToPixel } from './grid';
import { drawIngredient } from './ingredientsArt';
import { computeBoardLayout } from './layout';
import { THEMES } from './themes';
import type { ColorDef, FallingBall, ItemType, RenderScene, ServingTray, ThemeId } from './types';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getThemeColor(themeId: ThemeId, colorId: number): ColorDef {
  const list = THEMES[themeId].colors;
  return list[colorId] ?? list[0];
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  color = '#ffffff',
): void {
  if (radius <= 0.4 || alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.28;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const BUBBLE_SPRITE_PAD = 3;
const BUBBLE_SPRITE_SCALE = 2;
const bubbleSpriteCache = new Map<string, HTMLCanvasElement>();

function getStaticBubbleSprite(themeId: ThemeId, colorId: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${themeId}:${colorId}`;
  const cached = bubbleSpriteCache.get(key);
  if (cached) return cached;

  const r = BUBBLE_RADIUS - 1.2;
  const half = r + BUBBLE_SPRITE_PAD;
  const dim = Math.ceil(half * 2 * BUBBLE_SPRITE_SCALE);
  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const bctx = canvas.getContext('2d');
  if (!bctx) return null;

  bctx.setTransform(BUBBLE_SPRITE_SCALE, 0, 0, BUBBLE_SPRITE_SCALE, 0, 0);
  drawVinylBubbleUncached(bctx, themeId, half, half, colorId, null, 1);
  bubbleSpriteCache.set(key, canvas);
  return canvas;
}

function drawVinylBubble(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  x: number,
  y: number,
  colorId: number,
  itemType: ItemType | null = null,
  scale = 1,
  highlight?: { elapsedTime: number; loadPulse: number; phase: number },
): void {
  if (!itemType) {
    const sprite = getStaticBubbleSprite(themeId, colorId);
    if (sprite) {
      if (!highlight) {
        const half = (BUBBLE_RADIUS - 1.2 + BUBBLE_SPRITE_PAD) * scale;
        ctx.drawImage(sprite, x - half, y - half, half * 2, half * 2);
        return;
      }

      const pulse = Math.pow(0.5 + 0.5 * Math.sin(highlight.elapsedTime * 8.5 + highlight.phase), 1.35);
      const reactiveScale = scale * (1 + pulse * 0.06 + highlight.loadPulse * 0.09);
      const r = (BUBBLE_RADIUS - 1.2) * reactiveScale;
      const half = (BUBBLE_RADIUS - 1.2 + BUBBLE_SPRITE_PAD) * reactiveScale;
      const col = getThemeColor(themeId, colorId);

      ctx.save();
      ctx.translate(x, y);

      const glowR = r * (1.28 + pulse * 0.14);
      const halo = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, glowR);
      halo.addColorStop(0, hexToRgba(col.glow, 0.42 + pulse * 0.25));
      halo.addColorStop(0.65, hexToRgba(col.fill, 0.2 + pulse * 0.12));
      halo.addColorStop(1, hexToRgba(col.glow, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      if (highlight.loadPulse > 0.02) {
        const expand = 1 - highlight.loadPulse;
        ctx.strokeStyle = `rgba(255, 255, 255, ${highlight.loadPulse * 0.85})`;
        ctx.lineWidth = 2.2 * highlight.loadPulse;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1 + expand * 0.42), 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.drawImage(sprite, -half, -half, half * 2, half * 2);

      const twinkleA = Math.max(0, Math.sin(highlight.elapsedTime * 5.8 + highlight.phase));
      const twinkleB = Math.max(0, Math.sin(highlight.elapsedTime * 5.8 + highlight.phase + 2.3));
      drawSparkle(ctx, r * 0.68, -r * 0.64, 5.5 * twinkleA + 1.5, 0.35 + twinkleA * 0.65, '#ffffff');
      drawSparkle(ctx, -r * 0.72, r * 0.56, 4.2 * twinkleB + 1.0, 0.25 + twinkleB * 0.65, '#fff3b0');

      ctx.restore();
      return;
    }
  }
  drawVinylBubbleUncached(ctx, themeId, x, y, colorId, itemType, scale, highlight);
}

function drawVinylBubbleUncached(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  x: number,
  y: number,
  colorId: number,
  itemType: ItemType | null = null,
  scale = 1,
  highlight?: { elapsedTime: number; loadPulse: number; phase: number },
): void {
  const pulse = highlight
    ? Math.pow(0.5 + 0.5 * Math.sin(highlight.elapsedTime * 8.5 + highlight.phase), 1.35)
    : 0;
  const reactiveScale = highlight
    ? scale * (1 + pulse * 0.06 + highlight.loadPulse * 0.09)
    : scale;
  const r = (BUBBLE_RADIUS - 1.2) * reactiveScale;
  const col = getThemeColor(themeId, colorId);

  ctx.save();
  ctx.translate(x, y);

  if (highlight) {
    const glowR = r * (1.28 + pulse * 0.14);
    const halo = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, glowR);
    halo.addColorStop(0, hexToRgba(col.glow, 0.42 + pulse * 0.25));
    halo.addColorStop(0.65, hexToRgba(col.fill, 0.2 + pulse * 0.12));
    halo.addColorStop(1, hexToRgba(col.glow, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    if (highlight.loadPulse > 0.02) {
      const expand = 1 - highlight.loadPulse;
      ctx.strokeStyle = `rgba(255, 255, 255, ${highlight.loadPulse * 0.85})`;
      ctx.lineWidth = 2.2 * highlight.loadPulse;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1 + expand * 0.42), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 투명 비닐공 배경
  if (itemType === 'rainbow') {
    const grad = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    grad.addColorStop(0.55, 'rgba(255, 46, 147, 0.26)');
    grad.addColorStop(0.82, 'rgba(255, 215, 0, 0.42)');
    grad.addColorStop(1, 'rgba(0, 229, 255, 0.68)');
    ctx.fillStyle = grad;
  } else if (itemType === 'bomb') {
    const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    grad.addColorStop(0, 'rgba(40, 44, 60, 0.38)');
    grad.addColorStop(0.75, 'rgba(255, 90, 50, 0.35)');
    grad.addColorStop(1, 'rgba(255, 160, 80, 0.65)');
    ctx.fillStyle = grad;
  } else if (itemType === 'laser') {
    const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    grad.addColorStop(0, 'rgba(0, 229, 255, 0.18)');
    grad.addColorStop(0.72, 'rgba(0, 229, 255, 0.38)');
    grad.addColorStop(1, 'rgba(180, 250, 255, 0.72)');
    ctx.fillStyle = grad;
  } else {
    const grad = ctx.createRadialGradient(0, 0, r * 0.22, 0, 0, r);
    grad.addColorStop(0, hexToRgba(col.fill, 0.12));
    grad.addColorStop(0.62, hexToRgba(col.fill, 0.26));
    grad.addColorStop(0.86, hexToRgba(col.fill, 0.5));
    grad.addColorStop(1, hexToRgba(col.glow, 0.78));
    ctx.fillStyle = grad;
  }

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(6, 10, 22, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.45, r * 0.48, r * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  if (itemType) {
    ctx.font = `${Math.round(r * 1.15)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icon = itemType === 'bomb' ? '💣' : itemType === 'rainbow' ? '🌈' : '⚡';
    ctx.fillText(icon, 0, 1);
  } else if (highlight) {
    ctx.save();
    const wiggle = Math.sin(highlight.elapsedTime * 9.5 + highlight.phase) * 0.16;
    const hopY = -Math.abs(Math.sin(highlight.elapsedTime * 6.5 + highlight.phase)) * 2.2;
    ctx.translate(0, hopY);
    ctx.rotate(wiggle);
    drawIngredient(ctx, col.ingredient, r * 0.72);
    ctx.restore();
  } else {
    drawIngredient(ctx, col.ingredient, r * 0.68);
  }

  // 비닐 표면 곡면 광택
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = Math.max(1.6, r * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, Math.PI * 1.12, Math.PI * 1.44);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.38, r * 0.2, r * 0.1, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = itemType ? 'rgba(255, 255, 255, 0.42)' : hexToRgba(col.glow, 0.62);
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, Math.PI * 0.12, Math.PI * 0.38);
  ctx.stroke();

  ctx.strokeStyle =
    itemType === 'rainbow'
      ? 'rgba(255, 255, 255, 0.82)'
      : itemType === 'bomb'
        ? 'rgba(255, 165, 90, 0.82)'
        : itemType === 'laser'
          ? 'rgba(130, 248, 255, 0.9)'
          : highlight
            ? `rgba(255, 255, 255, ${0.72 + pulse * 0.28})`
            : hexToRgba(col.glow, 0.88);
  ctx.lineWidth = (highlight ? 2.4 : 1.8) * scale;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.stroke();

  if (highlight) {
    const twinkleA = Math.max(0, Math.sin(highlight.elapsedTime * 5.8 + highlight.phase));
    const twinkleB = Math.max(0, Math.sin(highlight.elapsedTime * 5.8 + highlight.phase + 2.3));
    drawSparkle(ctx, r * 0.68, -r * 0.64, 5.5 * twinkleA + 1.5, 0.35 + twinkleA * 0.65, '#ffffff');
    drawSparkle(ctx, -r * 0.72, r * 0.56, 4.2 * twinkleB + 1.0, 0.25 + twinkleB * 0.65, '#fff3b0');
  }

  ctx.restore();
}

function drawFallingItem(ctx: CanvasRenderingContext2D, themeId: ThemeId, item: FallingBall): void {
  const col = getThemeColor(themeId, item.color);
  let sinkScale = 1;
  let alpha = 1;

  if (item.splashed) {
    const sinkProgress = Math.min(1, (item.elapsed - item.flightDuration) / 0.14);
    sinkScale = 1 - sinkProgress * 0.35;
    alpha = 1 - sinkProgress * 0.85;
  }

  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.scale(sinkScale, sinkScale);

  if (item.kind === 'dish') {
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
    aura.addColorStop(0, 'rgba(255, 230, 120, 0.78)');
    aura.addColorStop(0.55, hexToRgba(col.glow, 0.35));
    aura.addColorStop(1, 'rgba(255, 215, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(item.rotation * 0.35);

    if (themeId === 'tanghulu') {
      // 탕후루 꼬치 막대
      ctx.strokeStyle = '#f3d9b1';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(0, 20);
      ctx.stroke();
      drawIngredient(ctx, col.ingredient, 15.5);
    } else if (themeId === 'cocktail') {
      // 빛나는 얼음/네온 코스터
      ctx.fillStyle = 'rgba(0, 229, 255, 0.24)';
      ctx.strokeStyle = '#80f3ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawIngredient(ctx, col.ingredient, 14.5);
    } else {
      ctx.fillStyle = '#f8f9fa';
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 6, 17, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(0, -2);
      drawIngredient(ctx, col.ingredient, 15);
      ctx.restore();
    }

    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(13, -10, 2.5, 0, Math.PI * 2);
    ctx.arc(-13, -8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.rotate(item.rotation);
    ctx.strokeStyle = hexToRgba(col.glow, 0.35);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    drawIngredient(ctx, col.ingredient, 15.5);
  }

  ctx.restore();
}

/**
 * 테마별 하단 용기 뒷면 (밥반찬: 전골 냄비 / 탕후루: 설탕 시럽 솥 / 칵테일: 네온 셰이커)
 */
function drawVesselBack(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  potY: number,
  potRimY: number,
  potBounce: number,
  feverActive: boolean,
  elapsedTime: number,
): void {
  const halfW = POT_WIDTH / 2;
  const bottomY = potY + POT_HEIGHT / 2;
  const scaleX = 1 + potBounce * 0.14;
  const scaleY = 1 - potBounce * 0.12;

  ctx.save();
  ctx.translate(POT_X, bottomY);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-POT_X, -bottomY);

  const glowColor = feverActive
    ? 'rgba(255, 46, 147, 0.45)'
    : themeId === 'cocktail'
      ? 'rgba(0, 229, 255, 0.38)'
      : themeId === 'tanghulu'
        ? 'rgba(255, 102, 196, 0.4)'
        : 'rgba(255, 130, 30, 0.36)';

  const glow = ctx.createRadialGradient(POT_X, bottomY - 2, 6, POT_X, bottomY - 2, halfW * 1.15);
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(POT_X, bottomY - 1, halfW * 1.12, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 양쪽 손잡이 (칵테일은 슬림 셰이커 테두리)
  if (themeId !== 'cocktail') {
    ctx.strokeStyle = themeId === 'tanghulu' ? '#ffd6ec' : '#adb5bd';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(POT_X - halfW - 2, potRimY + 13, 10, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(POT_X + halfW + 2, potRimY + 13, 10, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
  }

  // 입구 내부
  ctx.fillStyle = themeId === 'cocktail' ? '#101c3a' : '#2d140c';
  ctx.beginPath();
  ctx.ellipse(POT_X, potRimY, halfW, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 테마별 내부 액체 (육수 / 설탕 시럽 / 네온 칵테일)
  const brothGrad = ctx.createRadialGradient(
    POT_X,
    potRimY + 1,
    4,
    POT_X,
    potRimY + 1,
    halfW - 4,
  );
  if (feverActive) {
    brothGrad.addColorStop(0, '#ff87c3');
    brothGrad.addColorStop(0.55, '#ff2e93');
    brothGrad.addColorStop(1, '#9c1458');
  } else if (themeId === 'tanghulu') {
    brothGrad.addColorStop(0, '#fff5f8');
    brothGrad.addColorStop(0.45, '#ff85c0');
    brothGrad.addColorStop(1, '#c2255c');
  } else if (themeId === 'cocktail') {
    brothGrad.addColorStop(0, '#a5f6ff');
    brothGrad.addColorStop(0.5, '#00c8ff');
    brothGrad.addColorStop(1, '#4c1d95');
  } else {
    brothGrad.addColorStop(0, '#ffd43b');
    brothGrad.addColorStop(0.55, '#ff922b');
    brothGrad.addColorStop(1, '#c94a08');
  }
  ctx.fillStyle = brothGrad;
  ctx.beginPath();
  ctx.ellipse(POT_X, potRimY + 2, halfW - 5, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 기포 애니메이션
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const phase = (elapsedTime * 1.4 + i * 0.37) % 1;
    const bx = POT_X + (i - 1) * 20 + Math.sin(elapsedTime * 2 + i) * 3;
    const by = potRimY + 2 + (i % 2 === 0 ? -1.5 : 1.5);
    const br = 2 + phase * 4.5;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = themeId === 'cocktail' ? '#80f3ff' : '#ced4da';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(POT_X, potRimY, halfW, 11, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawVesselFront(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  potY: number,
  potRimY: number,
  potBounce: number,
  potCount: number,
  feverActive: boolean,
): void {
  const halfW = POT_WIDTH / 2;
  const bottomY = potY + POT_HEIGHT / 2;
  const scaleX = 1 + potBounce * 0.14;
  const scaleY = 1 - potBounce * 0.12;
  const theme = THEMES[themeId];

  ctx.save();
  ctx.translate(POT_X, bottomY);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-POT_X, -bottomY);

  const bodyGrad = ctx.createLinearGradient(POT_X - halfW, potRimY, POT_X + halfW, bottomY);
  if (feverActive) {
    bodyGrad.addColorStop(0, '#ff4d94');
    bodyGrad.addColorStop(0.45, '#d61f69');
    bodyGrad.addColorStop(1, '#750c3b');
  } else if (themeId === 'tanghulu') {
    bodyGrad.addColorStop(0, '#ff85c0');
    bodyGrad.addColorStop(0.45, '#e64980');
    bodyGrad.addColorStop(1, '#861844');
  } else if (themeId === 'cocktail') {
    bodyGrad.addColorStop(0, '#5c7cfa');
    bodyGrad.addColorStop(0.48, '#364fc7');
    bodyGrad.addColorStop(1, '#1b1e4b');
  } else {
    bodyGrad.addColorStop(0, '#ff7b3b');
    bodyGrad.addColorStop(0.45, '#d9480f');
    bodyGrad.addColorStop(1, '#7a1f08');
  }

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(POT_X - halfW, potRimY);
  if (themeId === 'cocktail') {
    ctx.lineTo(POT_X - halfW + 14, bottomY);
    ctx.lineTo(POT_X + halfW - 14, bottomY);
    ctx.lineTo(POT_X + halfW, potRimY);
  } else {
    ctx.quadraticCurveTo(POT_X - halfW - 2, bottomY - 2, POT_X - halfW + 18, bottomY);
    ctx.lineTo(POT_X + halfW - 18, bottomY);
    ctx.quadraticCurveTo(POT_X + halfW + 2, bottomY - 2, POT_X + halfW, potRimY);
  }
  ctx.ellipse(POT_X, potRimY, halfW, 11, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.ellipse(POT_X - halfW * 0.52, potY + 4, 7, 15, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = themeId === 'cocktail' ? '#80f3ff' : '#f1f3f5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(POT_X, potRimY, halfW, 11, 0, 0, Math.PI);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.font = '900 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    potCount > 0 ? `${theme.vesselIcon} ${potCount}` : `${theme.vesselIcon} ${theme.vesselLabel}`,
    POT_X,
    potY + 7,
  );

  ctx.restore();
}

function drawAimLine(ctx: CanvasRenderingContext2D, scene: RenderScene, launcherY: number): void {
  if (!scene.isPlaying || scene.projectile) return;

  ctx.save();
  const active = scene.isAiming;
  ctx.strokeStyle = scene.feverActive
    ? active
      ? 'rgba(255, 46, 147, 0.9)'
      : 'rgba(255, 46, 147, 0.52)'
    : active
      ? 'rgba(0, 229, 255, 0.85)'
      : 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = active ? 3.2 : 2.4;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();

  let x = LAUNCHER_X;
  let y = launcherY;
  let dx = Math.cos(scene.aimAngle);
  let dy = Math.sin(scene.aimAngle);
  ctx.moveTo(x, y);

  const maxLen = scene.feverActive ? 750 : scene.aimMaxLength;
  let remaining = maxLen;
  let bounces = 0;
  const maxBounces = scene.feverActive ? 2 : scene.aimMaxBounces;

  while (remaining > 0 && bounces <= maxBounces) {
    const step = 8;
    x += dx * step;
    y += dy * step;
    remaining -= step;

    if (x <= BUBBLE_RADIUS) {
      x = BUBBLE_RADIUS;
      dx = Math.abs(dx);
      bounces++;
      ctx.lineTo(x, y);
    } else if (x >= CANVAS_WIDTH - BUBBLE_RADIUS) {
      x = CANVAS_WIDTH - BUBBLE_RADIUS;
      dx = -Math.abs(dx);
      bounces++;
      ctx.lineTo(x, y);
    }
    if (y <= scene.ceilingY + BUBBLE_RADIUS) break;
  }

  ctx.lineTo(x, y);
  ctx.stroke();

  // 조준선 끝점 표적 도트
  ctx.setLineDash([]);
  ctx.fillStyle = scene.feverActive
    ? 'rgba(255, 133, 192, 0.9)'
    : active
      ? 'rgba(0, 229, 255, 0.95)'
      : 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(x, y, active ? 4.5 : 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawUrgencyBackdrop(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
  if (!scene.isPlaying || scene.timeLeft > URGENT_TIME_SEC) return;

  const isCritical = scene.timeLeft <= CRITICAL_TIME_SEC;
  const secLeft = Math.max(1, Math.ceil(scene.timeLeft));

  if (isCritical) {
    ctx.save();
    const popScale = 1 + scene.urgentPulse * 0.28;
    ctx.translate(CANVAS_WIDTH / 2, scene.canvasHeight * 0.56);
    ctx.scale(popScale, popScale);
    ctx.font = '900 132px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(255, 59, 92, ${0.1 + scene.urgentPulse * 0.16})`;
    ctx.fillText(String(secLeft), 0, 0);
    ctx.restore();
  }
}

function drawUrgencyOverlay(
  ctx: CanvasRenderingContext2D,
  scene: RenderScene,
  deadlineY: number,
): void {
  if (!scene.isPlaying || scene.timeLeft > URGENT_TIME_SEC) return;

  const H = scene.canvasHeight;
  const urgency = Math.min(1, (URGENT_TIME_SEC - scene.timeLeft) / URGENT_TIME_SEC);
  const isCritical = scene.timeLeft <= CRITICAL_TIME_SEC;
  const heartbeat = 0.5 + 0.5 * Math.sin(scene.elapsedTime * (isCritical ? 11 : 6.5));
  const edgeAlpha =
    (isCritical ? 0.2 : 0.1) + urgency * 0.18 + heartbeat * 0.1 + scene.urgentPulse * 0.16;

  ctx.save();

  const vig = ctx.createRadialGradient(
    CANVAS_WIDTH / 2,
    H / 2,
    CANVAS_WIDTH * 0.28,
    CANVAS_WIDTH / 2,
    H / 2,
    H * 0.68,
  );
  vig.addColorStop(0, 'rgba(255, 25, 65, 0)');
  vig.addColorStop(0.7, `rgba(255, 25, 65, ${edgeAlpha * 0.35})`);
  vig.addColorStop(1, `rgba(255, 20, 60, ${Math.min(0.68, edgeAlpha)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CANVAS_WIDTH, H);

  ctx.strokeStyle = `rgba(255, 59, 92, ${0.35 + heartbeat * 0.4 + scene.urgentPulse * 0.25})`;
  ctx.lineWidth = isCritical ? 6 : 3.5;
  ctx.strokeRect(1.5, 1.5, CANVAS_WIDTH - 3, H - 3);

  const badgeAlpha = 0.72 + heartbeat * 0.28;
  ctx.globalAlpha = badgeAlpha;
  ctx.font = '900 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const warnText = isCritical ? '🚨 마지막 스퍼트! 서둘러!' : '⏰ 시간 임박! HURRY UP!';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(8, 11, 22, 0.85)';
  ctx.strokeText(warnText, CANVAS_WIDTH / 2, deadlineY - 6);
  ctx.fillStyle = isCritical ? '#ff4d6d' : '#ff922b';
  ctx.fillText(warnText, CANVAS_WIDTH / 2, deadlineY - 6);

  ctx.restore();
}

/**
 * 완성된 요리를 실버 트레이에 담아 하단에서 화면 위로 떠오르게 그리는 서빙 연출
 */
function drawServingTray(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  tray: ServingTray,
  elapsedTime: number,
): void {
  const t = Math.min(1, tray.elapsed / tray.duration);
  // 0~0.14s 탄성 팝인, 0.8~1.0s 부드러운 페이드아웃
  const popScale =
    t < 0.14
      ? 0.45 + 0.65 * Math.sin((t / 0.14) * (Math.PI / 2))
      : t < 0.22
        ? 1.1 - 0.1 * ((t - 0.14) / 0.08)
        : 1.0;
  const alpha = t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1;
  const swayX = Math.sin(tray.elapsed * 3.8) * 6;

  ctx.save();
  ctx.translate(tray.x + swayX, tray.y);
  ctx.scale(popScale, popScale);
  ctx.globalAlpha = alpha;

  // 1) 황금 축하 후광
  const aura = ctx.createRadialGradient(0, -14, 12, 0, -14, 74);
  aura.addColorStop(0, 'rgba(255, 226, 110, 0.48)');
  aura.addColorStop(0.55, 'rgba(255, 110, 180, 0.18)');
  aura.addColorStop(1, 'rgba(255, 215, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -14, 74, 0, Math.PI * 2);
  ctx.fill();

  // 2) 실버 서빙 트레이 (바닥 그림자 + 금속 쟁반 + 양쪽 손잡이)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 66, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // 트레이 손잡이
  ctx.strokeStyle = '#dee2e6';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(-62, 6, 8, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(62, 6, 8, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // 트레이 외곽 림
  const trayRimGrad = ctx.createLinearGradient(-64, 0, 64, 16);
  trayRimGrad.addColorStop(0, '#f8f9fa');
  trayRimGrad.addColorStop(0.5, '#adb5bd');
  trayRimGrad.addColorStop(1, '#f1f3f5');
  ctx.fillStyle = trayRimGrad;
  ctx.beginPath();
  ctx.ellipse(0, 10, 64, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // 트레이 안쪽 면
  const trayInnerGrad = ctx.createLinearGradient(0, -2, 0, 18);
  trayInnerGrad.addColorStop(0, '#343a55');
  trayInnerGrad.addColorStop(1, '#1b2038');
  ctx.fillStyle = trayInnerGrad;
  ctx.beginPath();
  ctx.ellipse(0, 8, 55, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3) 테마별 완성 요리 본체 렌더링
  const count = Math.max(1, tray.ingredientColors.length);

  if (themeId === 'tanghulu') {
    // 탕후루: 설탕 글레이즈가 반짝이는 대각선 과일 꼬치
    ctx.save();
    ctx.translate(0, -18);
    ctx.rotate(-0.22);
    // 나무 꼬치 막대
    ctx.strokeStyle = '#f3d9b1';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-44, 0);
    ctx.lineTo(48, 0);
    ctx.stroke();

    const spacing = count >= 4 ? 19 : 23;
    const startX = -((count - 1) * spacing) / 2;
    tray.ingredientColors.forEach((cid, i) => {
      const col = getThemeColor(themeId, cid);
      const ix = startX + i * spacing;
      // 설탕 유리 코팅 구슬
      ctx.fillStyle = hexToRgba(col.glow, 0.35);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ix, 0, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(ix, 0);
      drawIngredient(ctx, col.ingredient, 12.5);
      ctx.restore();

      // 설탕 광택 반사
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(ix - 4, -5, 3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  } else if (themeId === 'cocktail') {
    // 칵테일: 다층 네온 그라데이션 마티니 글라스 + 가니시
    ctx.save();
    ctx.translate(0, -2);
    // 잔 받침 & 스템
    ctx.strokeStyle = '#e0fbff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.lineTo(18, 6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -16);
    ctx.stroke();

    // 마티니 잔 삼각 컵 (레시피 색으로 다층 그라데이션!)
    const firstCol = getThemeColor(themeId, tray.ingredientColors[0] ?? 0);
    const lastCol = getThemeColor(
      themeId,
      tray.ingredientColors[tray.ingredientColors.length - 1] ?? 1,
    );
    const liqGrad = ctx.createLinearGradient(0, -48, 0, -16);
    liqGrad.addColorStop(0, firstCol.glow);
    liqGrad.addColorStop(0.55, firstCol.fill);
    liqGrad.addColorStop(1, lastCol.fill);
    ctx.fillStyle = liqGrad;
    ctx.beginPath();
    ctx.moveTo(-30, -46);
    ctx.lineTo(30, -46);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-34, -50);
    ctx.lineTo(34, -50);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.stroke();

    // 레시피 미니 아이콘 장식 (잔 가장자리)
    const accentCol = getThemeColor(themeId, tray.ingredientColors[0] ?? 0);
    ctx.save();
    ctx.translate(22, -48);
    drawIngredient(ctx, accentCol.ingredient, 10);
    ctx.restore();
    ctx.restore();
  } else {
    // 밥반찬: 김이 모락모락 나는 백자 전골 그릇 + 레시피 재료 플레이팅
    ctx.save();
    ctx.translate(0, -4);
    // 그릇 몸체
    const bowlGrad = ctx.createLinearGradient(-38, -14, 38, 10);
    bowlGrad.addColorStop(0, '#ffffff');
    bowlGrad.addColorStop(0.5, '#e9ecef');
    bowlGrad.addColorStop(1, '#adb5bd');
    ctx.fillStyle = bowlGrad;
    ctx.beginPath();
    ctx.moveTo(-38, -12);
    ctx.quadraticCurveTo(-34, 12, 0, 12);
    ctx.quadraticCurveTo(34, 12, 38, -12);
    ctx.closePath();
    ctx.fill();

    // 따뜻한 황금 전골 국물
    ctx.fillStyle = '#ff922b';
    ctx.beginPath();
    ctx.ellipse(0, -12, 35, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 레시피 재료들을 그릇 위에 먹음직스럽게 배치
    const spread = count >= 4 ? 14 : count === 3 ? 17 : 18;
    const startX = -((count - 1) * spread) / 2;
    tray.ingredientColors.forEach((cid, i) => {
      const col = getThemeColor(themeId, cid);
      ctx.save();
      ctx.translate(startX + i * spread, -19 - (i % 2) * 5);
      drawIngredient(ctx, col.ingredient, 13.5);
      ctx.restore();
    });

    // 그릇 앞 테두리
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -12, 37, 9.5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // 4) 주변 반짝이는 황금 별빛 스파클
  const tw1 = 0.5 + 0.5 * Math.sin(elapsedTime * 9);
  const tw2 = 0.5 + 0.5 * Math.sin(elapsedTime * 9 + 2.1);
  drawSparkle(ctx, -56, -24, 5 + tw1 * 4, 0.9, '#fff3bf');
  drawSparkle(ctx, 56, -28, 4.5 + tw2 * 4, 0.9, '#ffffff');
  drawSparkle(ctx, 0, -56, 4 + tw1 * 3.5, 0.85, '#ffd43b');

  // 5) 트레이 하단 완성 요리 이름표 배너 (반투명으로 게임판 가림 최소화)
  const labelText = `${tray.icon} ${tray.name} 완성!`;
  ctx.font = '900 15.5px sans-serif';
  const pillW = Math.max(146, ctx.measureText(labelText).width + 24);
  ctx.fillStyle = 'rgba(11, 16, 36, 0.56)';
  ctx.strokeStyle = 'rgba(255, 212, 59, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-pillW / 2, 20, pillW, 28, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, 0, 34.5);

  ctx.font = '900 15px sans-serif';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(8, 11, 22, 0.65)';
  ctx.strokeText(`+${tray.rewardPoints.toLocaleString()}`, 0, 58);
  ctx.fillStyle = 'rgba(255, 212, 59, 0.92)';
  ctx.fillText(`+${tray.rewardPoints.toLocaleString()}`, 0, 58);

  ctx.restore();
}

const backdropCache = new Map<string, HTMLCanvasElement>();
const MAX_BACKDROP_CACHE = 6;

function getBoardBackdropSprite(themeId: ThemeId, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const layout = computeBoardLayout(height);
  const H = layout.canvasHeight;
  const key = `${themeId}:${H}`;
  const cached = backdropCache.get(key);
  if (cached) return cached;
  if (backdropCache.size >= MAX_BACKDROP_CACHE) {
    const oldestKey = backdropCache.keys().next().value;
    if (oldestKey !== undefined) {
      backdropCache.delete(oldestKey);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = H;
  const bctx = canvas.getContext('2d');
  if (!bctx) return null;

  const bgGrad = bctx.createLinearGradient(0, 0, 0, H);
  if (themeId === 'banchan') {
    bgGrad.addColorStop(0, '#121629');
    bgGrad.addColorStop(0.55, '#0e1326');
    bgGrad.addColorStop(1, '#1b1422');
  } else if (themeId === 'tanghulu') {
    bgGrad.addColorStop(0, '#19122b');
    bgGrad.addColorStop(0.55, '#131126');
    bgGrad.addColorStop(1, '#23132b');
  } else {
    bgGrad.addColorStop(0, '#0b1429');
    bgGrad.addColorStop(0.55, '#091124');
    bgGrad.addColorStop(1, '#101836');
  }
  bctx.fillStyle = bgGrad;
  bctx.fillRect(0, 0, CANVAS_WIDTH, height);

  // 은은한 테마별 엠비언트 글로우
  const topGlow = bctx.createRadialGradient(CANVAS_WIDTH * 0.5, 40, 10, CANVAS_WIDTH * 0.5, 40, 240);
  topGlow.addColorStop(
    0,
    themeId === 'banchan'
      ? 'rgba(255, 146, 43, 0.11)'
      : themeId === 'tanghulu'
        ? 'rgba(255, 77, 148, 0.12)'
        : 'rgba(0, 229, 255, 0.11)',
  );
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  bctx.fillStyle = topGlow;
  bctx.fillRect(0, 0, CANVAS_WIDTH, 280);

  const botGlow = bctx.createRadialGradient(LAUNCHER_X, layout.launcherY, 12, LAUNCHER_X, layout.launcherY, 200);
  botGlow.addColorStop(
    0,
    themeId === 'banchan'
      ? 'rgba(255, 107, 43, 0.12)'
      : themeId === 'tanghulu'
        ? 'rgba(255, 128, 171, 0.12)'
        : 'rgba(181, 55, 255, 0.12)',
  );
  botGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  bctx.fillStyle = botGlow;
  bctx.fillRect(0, H - 240, CANVAS_WIDTH, 240);

  // 테마별 상단 · 하단 주방/매장 배경 + 중앙 워터마크 (어두운 화면에서도 선명히 보이도록 명도·대비 보강)
  bctx.save();
  const counterTopY = layout.deadlineY;
  const wmY = Math.round(H * 0.62);

  if (themeId === 'banchan') {
    // 상단·측면 주방 타일 벽면
    bctx.strokeStyle = 'rgba(255, 224, 178, 0.14)';
    bctx.lineWidth = 1;
    for (let x = 0; x <= CANVAS_WIDTH; x += 40) {
      bctx.beginPath();
      bctx.moveTo(x, 0);
      bctx.lineTo(x, 180);
      bctx.stroke();
    }
    for (let y = 0; y <= 180; y += 30) {
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(CANVAS_WIDTH, y);
      bctx.stroke();
    }

    // 중앙 주방 워터마크: 셰프 모자 + 도마/전골 실루엣
    bctx.save();
    bctx.translate(CANVAS_WIDTH / 2, wmY);
    bctx.strokeStyle = 'rgba(255, 214, 160, 0.24)';
    bctx.fillStyle = 'rgba(255, 196, 130, 0.09)';
    bctx.lineWidth = 2.6;
    // 셰프 모자
    bctx.beginPath();
    bctx.arc(-28, -28, 20, Math.PI * 0.75, Math.PI * 1.9);
    bctx.arc(0, -38, 24, Math.PI * 1.05, Math.PI * 1.95);
    bctx.arc(28, -28, 20, Math.PI * 1.1, Math.PI * 0.25);
    bctx.lineTo(28, 6);
    bctx.lineTo(-28, 6);
    bctx.closePath();
    bctx.fill();
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(-28, -4);
    bctx.lineTo(28, -4);
    bctx.stroke();
    // 하단 쟁반/도마 곡선
    bctx.beginPath();
    bctx.roundRect(-64, 16, 128, 22, 11);
    bctx.fill();
    bctx.stroke();
    bctx.font = '900 12px sans-serif';
    bctx.textAlign = 'center';
    bctx.fillStyle = 'rgba(255, 220, 175, 0.3)';
    bctx.fillText('CHEF KITCHEN', 0, 54);
    bctx.restore();

    // 하단 따뜻한 나무 조리대 카운터
    const woodGrad = bctx.createLinearGradient(0, counterTopY, 0, height);
    woodGrad.addColorStop(0, 'rgba(155, 88, 48, 0.56)');
    woodGrad.addColorStop(0.2, 'rgba(104, 56, 32, 0.62)');
    woodGrad.addColorStop(1, 'rgba(42, 22, 14, 0.82)');
    bctx.fillStyle = woodGrad;
    bctx.fillRect(0, counterTopY, CANVAS_WIDTH, height - counterTopY);

    bctx.fillStyle = 'rgba(255, 198, 135, 0.38)';
    bctx.fillRect(0, counterTopY, CANVAS_WIDTH, 2.5);
  } else if (themeId === 'tanghulu') {
    // 은은한 사선 캔디숍 배경 패턴
    bctx.fillStyle = 'rgba(255, 180, 220, 0.08)';
    for (let i = -height; i < CANVAS_WIDTH + height; i += 64) {
      bctx.beginPath();
      bctx.moveTo(i, 0);
      bctx.lineTo(i + 22, 0);
      bctx.lineTo(i + 22 - height * 0.45, height);
      bctx.lineTo(i - height * 0.45, height);
      bctx.closePath();
      bctx.fill();
    }

    // 중앙 탕후루 견본함(유리 진열 케이스 + 꼬치 3종) 워터마크
    bctx.save();
    bctx.translate(CANVAS_WIDTH / 2, wmY);
    bctx.strokeStyle = 'rgba(255, 180, 225, 0.28)';
    bctx.fillStyle = 'rgba(255, 150, 210, 0.1)';
    bctx.lineWidth = 2.4;
    bctx.beginPath();
    bctx.roundRect(-74, -46, 148, 88, [26, 26, 8, 8]);
    bctx.fill();
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(-66, 24);
    bctx.lineTo(66, 24);
    bctx.stroke();
    for (const sx of [-36, 0, 36]) {
      bctx.beginPath();
      bctx.moveTo(sx, -28);
      bctx.lineTo(sx, 24);
      bctx.stroke();
      for (const sy of [-22, -8, 6]) {
        bctx.beginPath();
        bctx.arc(sx, sy, 7, 0, Math.PI * 2);
        bctx.fill();
        bctx.stroke();
      }
    }
    bctx.font = '900 12px sans-serif';
    bctx.textAlign = 'center';
    bctx.fillStyle = 'rgba(255, 200, 232, 0.34)';
    bctx.fillText('TANGHULU SHOWCASE', 0, 56);
    bctx.restore();

    // 하단 파스텔 진열대
    const shopGrad = bctx.createLinearGradient(0, counterTopY, 0, height);
    shopGrad.addColorStop(0, 'rgba(168, 72, 136, 0.52)');
    shopGrad.addColorStop(1, 'rgba(54, 22, 62, 0.8)');
    bctx.fillStyle = shopGrad;
    bctx.fillRect(0, counterTopY, CANVAS_WIDTH, height - counterTopY);
    bctx.fillStyle = 'rgba(255, 175, 220, 0.4)';
    bctx.fillRect(0, counterTopY, CANVAS_WIDTH, 2.5);
  } else {
    // 중앙 네온 아치 + 바텐더 워터마크: 셰이커 + 마티니 칵테일 잔
    bctx.strokeStyle = 'rgba(0, 229, 255, 0.14)';
    bctx.lineWidth = 1.6;
    for (let r = 90; r <= 270; r += 90) {
      bctx.beginPath();
      bctx.arc(CANVAS_WIDTH / 2, height - 46, r, Math.PI, Math.PI * 2);
      bctx.stroke();
    }

    bctx.save();
    bctx.translate(CANVAS_WIDTH / 2, wmY);
    bctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
    bctx.fillStyle = 'rgba(0, 229, 255, 0.1)';
    bctx.lineWidth = 2.4;
    // 왼쪽 칵테일 셰이커
    bctx.beginPath();
    bctx.moveTo(-48, -14);
    bctx.lineTo(-20, -14);
    bctx.lineTo(-24, 32);
    bctx.lineTo(-44, 32);
    bctx.closePath();
    bctx.fill();
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(-46, -14);
    bctx.lineTo(-40, -28);
    bctx.lineTo(-28, -28);
    bctx.lineTo(-22, -14);
    bctx.rect(-38, -36, 8, 8);
    bctx.stroke();
    // 오른쪽 마티니 잔 + 레몬 슬라이스
    bctx.beginPath();
    bctx.moveTo(6, -24);
    bctx.lineTo(54, -24);
    bctx.lineTo(30, 6);
    bctx.closePath();
    bctx.fill();
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(30, 6);
    bctx.lineTo(30, 32);
    bctx.moveTo(14, 32);
    bctx.lineTo(46, 32);
    bctx.stroke();
    bctx.beginPath();
    bctx.arc(52, -24, 9, -Math.PI * 0.9, Math.PI * 0.35);
    bctx.stroke();
    bctx.font = '900 12px sans-serif';
    bctx.textAlign = 'center';
    bctx.fillStyle = 'rgba(110, 240, 255, 0.34)';
    bctx.fillText('BARTENDER LOUNGE', 0, 52);
    bctx.restore();

    // 하단 바 카운터
    const barGrad = bctx.createLinearGradient(0, counterTopY, 0, height);
    barGrad.addColorStop(0, 'rgba(22, 68, 120, 0.56)');
    barGrad.addColorStop(1, 'rgba(10, 22, 48, 0.84)');
    bctx.fillStyle = barGrad;
    bctx.fillRect(0, counterTopY, CANVAS_WIDTH, height - counterTopY);
    bctx.fillStyle = 'rgba(0, 229, 255, 0.38)';
    bctx.fillRect(0, counterTopY, CANVAS_WIDTH, 2.5);
  }
  bctx.restore();

  backdropCache.set(key, canvas);
  return canvas;
}

export function drawGame(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
  const layout = computeBoardLayout(scene.canvasHeight);
  const H = layout.canvasHeight;
  const launcherY = layout.launcherY;
  const deadlineY = layout.deadlineY;
  const swapPreviewY = layout.swapPreviewY;
  const potY = layout.potY;
  const potRimY = layout.potRimY;

  ctx.clearRect(0, 0, CANVAS_WIDTH, H);
  ctx.save();

  if (scene.shakeTime > 0) {
    const mag = 5;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  const backdrop = getBoardBackdropSprite(scene.themeId, H);
  if (backdrop) {
    ctx.drawImage(backdrop, 0, 0);
  }

  drawUrgencyBackdrop(ctx, scene);

  // 천장 막대 (하강 시 셔터 빗금 + 네온 엣지)
  if (scene.ceilingY > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(22, 14, 38, 0.85)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, scene.ceilingY);
    ctx.beginPath();
    ctx.rect(0, 0, CANVAS_WIDTH, scene.ceilingY);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 46, 147, 0.22)';
    ctx.lineWidth = 6;
    for (let sx = -scene.ceilingY; sx < CANVAS_WIDTH + scene.ceilingY; sx += 22) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + scene.ceilingY, scene.ceilingY);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.strokeStyle = '#ff2e93';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, scene.ceilingY);
  ctx.lineTo(CANVAS_WIDTH, scene.ceilingY);
  ctx.stroke();

  // 데드라인 (양끝 경고 마커 + 은은한 점선)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 59, 92, 0.48)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(10, deadlineY);
  ctx.lineTo(CANVAS_WIDTH - 10, deadlineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 59, 92, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, deadlineY - 5);
  ctx.lineTo(9, deadlineY);
  ctx.lineTo(0, deadlineY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(CANVAS_WIDTH, deadlineY - 5);
  ctx.lineTo(CANVAS_WIDTH - 9, deadlineY);
  ctx.lineTo(CANVAS_WIDTH, deadlineY + 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 그리드 구슬
  const hasHighlight = scene.highlightedCells.size > 0;
  const hasRecipeNeed = scene.recipeNeededColors.size > 0;
  for (let r = 0; r < scene.grid.length; r++) {
    for (let c = 0; c < scene.grid[r].length; c++) {
      const cell = scene.grid[r][c];
      if (!cell) continue;
      const { x, y } = gridToPixel(r, c, scene.ceilingY);
      const isHighlighted = hasHighlight && scene.highlightedCells.has(`${r},${c}`);
      drawVinylBubble(
        ctx,
        scene.themeId,
        x,
        y,
        cell.color,
        null,
        1,
        isHighlighted
          ? {
              elapsedTime: scene.elapsedTime,
              loadPulse: scene.loadPulse,
              phase: r * 0.85 + c * 0.65,
            }
          : undefined,
      );

      if (cell.special === 'hourglass') {
        const hx = x - BUBBLE_RADIUS * 0.56;
        const hy = y - BUBBLE_RADIUS * 0.56;
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#63e6be';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hx, hy, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⏱', hx, hy + 0.5);
        ctx.restore();
      }

      if (hasRecipeNeed && scene.recipeNeededColors.has(cell.color)) {
        const pulse = 0.5 + 0.5 * Math.sin(scene.elapsedTime * 5.2 + r * 0.7 + c * 0.5);
        const ringR = BUBBLE_RADIUS + 0.8;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 212, 59, ${0.58 + pulse * 0.34})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.lineDashOffset = -scene.elapsedTime * 16;
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 우상단 미니 레시피 ★ 배지
        const bx = x + BUBBLE_RADIUS * 0.62;
        const by = y - BUBBLE_RADIUS * 0.62;
        ctx.fillStyle = '#ffd43b';
        ctx.strokeStyle = '#0b1024';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0b1024';
        ctx.font = '900 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', bx, by + 0.4);
        ctx.restore();
      }
    }
  }

  drawAimLine(ctx, scene, launcherY);

  // 발사대 베이스 (현재 발사 볼을 뚜렷하게 강조)
  ctx.save();
  const launcherGlow = ctx.createRadialGradient(
    LAUNCHER_X,
    launcherY,
    18,
    LAUNCHER_X,
    launcherY,
    40,
  );
  launcherGlow.addColorStop(0, 'rgba(0, 229, 255, 0.24)');
  launcherGlow.addColorStop(1, 'rgba(0, 229, 255, 0)');
  ctx.fillStyle = launcherGlow;
  ctx.beginPath();
  ctx.arc(LAUNCHER_X, launcherY, 40, 0, Math.PI * 2);
  ctx.fill();

  // 회전하는 조준 다이얼 링 + 발사 방향 포인터
  ctx.save();
  ctx.translate(LAUNCHER_X, launcherY);
  ctx.rotate(scene.aimAngle + Math.PI / 2);

  ctx.strokeStyle = scene.feverActive ? 'rgba(255, 46, 147, 0.88)' : 'rgba(0, 229, 255, 0.82)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 33, 0, Math.PI * 2);
  ctx.stroke();

  // 아케이드 조준 눈금 4방향
  ctx.strokeStyle = scene.feverActive ? 'rgba(255, 133, 192, 0.55)' : 'rgba(130, 248, 255, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 29, Math.sin(a) * 29);
    ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
    ctx.stroke();
  }

  // 조준 방향 발사 화살표
  ctx.fillStyle = scene.feverActive ? '#ff85c0' : '#00e5ff';
  ctx.beginPath();
  ctx.moveTo(0, -43);
  ctx.lineTo(-7.5, -33);
  ctx.lineTo(7.5, -33);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();

  const currentNeedsRecipe = Boolean(
    scene.currentBall &&
      !scene.currentBall.itemType &&
      scene.recipeNeededColors.has(scene.currentBall.color),
  );
  if (scene.currentBall && !scene.projectile) {
    const ballVisualItem =
      scene.currentBall.fusionType === 'cross_beam' || scene.currentBall.fusionType === 'recipe_laser'
        ? 'laser'
        : scene.currentBall.fusionType === 'recipe_bomb'
          ? 'bomb'
          : scene.currentBall.itemType;
    drawVinylBubble(
      ctx,
      scene.themeId,
      LAUNCHER_X,
      launcherY,
      scene.currentBall.color,
      ballVisualItem,
      1.04,
    );
    if (scene.currentBall.fusionType || scene.sugarCoatedActive || scene.shakerSplashActive) {
      ctx.save();
      const auraColor = scene.currentBall.fusionType
        ? 'rgba(229, 153, 247, 0.95)'
        : scene.sugarCoatedActive
          ? 'rgba(255, 133, 192, 0.92)'
          : 'rgba(92, 236, 255, 0.92)';
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(LAUNCHER_X, launcherY, BUBBLE_RADIUS * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (currentNeedsRecipe) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 3]);
      ctx.lineDashOffset = -scene.elapsedTime * 18;
      ctx.beginPath();
      ctx.arc(LAUNCHER_X, launcherY, BUBBLE_RADIUS * 1.15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.save();
  ctx.font = '900 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = currentNeedsRecipe ? '#ffd43b' : '#00e5ff';
  ctx.fillText('▲ 현재 볼', LAUNCHER_X, launcherY + 37);

  if (currentNeedsRecipe) {
    const tagY = launcherY - BUBBLE_RADIUS - 15;
    ctx.fillStyle = 'rgba(15, 23, 48, 0.88)';
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(LAUNCHER_X - 31, tagY - 9, 62, 18, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd43b';
    ctx.font = '900 12px sans-serif';
    ctx.fillText('★레시피', LAUNCHER_X, tagY);
  }
  ctx.restore();

  // 왼쪽 대기(교체) 볼 — 발사 볼과 구분되는 점선 원 + '🔄 교체'
  if (scene.nextBall) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 48, 0.78)';
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.62)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(SWAP_PREVIEW_X, swapPreviewY - 2, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawVinylBubble(
      ctx,
      scene.themeId,
      SWAP_PREVIEW_X,
      swapPreviewY - 2,
      scene.nextBall.color,
      scene.nextBall.itemType,
      0.55,
    );
    ctx.save();
    ctx.fillStyle = '#ffe066';
    ctx.font = '900 13.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔄 교체', SWAP_PREVIEW_X, swapPreviewY + 29);
    ctx.restore();
  }

  // 골프공 자동 배출기(아이템 그릇 2칸) — 교체 볼과 발사대 사이에 배치, 터치 즉시 장전
  const dispenserXs = [ITEM_SLOT_0_X, ITEM_SLOT_1_X] as const;
  ctx.save();
  // 배출기 레일 베이스 (트레이 → 발사대 방향)
  ctx.fillStyle = 'rgba(12, 18, 38, 0.84)';
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(ITEM_SLOT_0_X - 24, swapPreviewY - 25, 92, 46, 23);
  ctx.fill();
  ctx.stroke();

  // 발사대로 이어지는 자동 공급 레일 라인
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ITEM_SLOT_1_X + 20, swapPreviewY - 2);
  ctx.lineTo(LAUNCHER_X - 34, launcherY);
  ctx.stroke();

  for (let i = 0; i < 2; i++) {
    const sx = dispenserXs[i];
    const sy = swapPreviewY - 2;
    const item = scene.items[i];

    if (item) {
      const pulse = 0.5 + 0.5 * Math.sin(scene.elapsedTime * 6 + i);
      ctx.fillStyle = `rgba(0, 229, 255, ${0.18 + pulse * 0.14})`;
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.72 + pulse * 0.28})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx, sy, ITEM_SLOT_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawVinylBubble(ctx, scene.themeId, sx, sy - 1, 0, item.type, 0.56);
    } else {
      ctx.fillStyle = 'rgba(8, 12, 26, 0.85)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(sx, sy, ITEM_SLOT_RADIUS - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, sx, sy);
    }
  }

  ctx.fillStyle =
    scene.items[0] || scene.items[1] ? '#5cecff' : 'rgba(148, 163, 184, 0.72)';
  ctx.font = '900 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    scene.items[0] || scene.items[1] ? '⚡ 터치 장전' : '아이템 그릇',
    (ITEM_SLOT_0_X + ITEM_SLOT_1_X) / 2,
    swapPreviewY + 29,
  );

  if (scene.canFuseItems) {
    const fx = layout.fusionSlotX;
    const fy = layout.fusionSlotY;
    const pulse = 0.5 + 0.5 * Math.sin(scene.elapsedTime * 7);
    ctx.fillStyle = 'rgba(72, 18, 108, 0.92)';
    ctx.strokeStyle = `rgba(229, 153, 247, ${0.7 + pulse * 0.3})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(fx - 34, fy - 12, 68, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f3d9fa';
    ctx.font = '900 12px sans-serif';
    ctx.fillText('🧪 합체!', fx, fy + 0.5);
  }
  ctx.restore();

  if (scene.isLastOrder) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 46, 147, ${0.45 + 0.35 * Math.sin(scene.elapsedTime * 8)})`;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, CANVAS_WIDTH - 4, H - 4);
    ctx.fillStyle = 'rgba(255, 46, 147, 0.88)';
    ctx.beginPath();
    ctx.roundRect(CANVAS_WIDTH / 2 - 74, Math.max(6, scene.ceilingY + 6), 148, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔔 LAST ORDER ×1.5', CANVAS_WIDTH / 2, Math.max(16, scene.ceilingY + 16));
    ctx.restore();
  }

  if (scene.projectile) {
    const p = scene.projectile;
    const speed = Math.hypot(p.vx, p.vy) || 1;
    const ux = p.vx / speed;
    const uy = p.vy / speed;
    const tailLen = p.itemType === 'laser' ? 68 : 44;
    const tx = p.x - ux * tailLen;
    const ty = p.y - uy * tailLen;
    const trailColor =
      p.itemType === 'bomb'
        ? '#ff5722'
        : p.itemType === 'laser'
          ? '#00e5ff'
          : p.itemType === 'rainbow'
            ? '#ff66c4'
            : (THEMES[scene.themeId].colors[p.color]?.glow ?? '#ffd43b');

    const grad = ctx.createLinearGradient(p.x, p.y, tx, ty);
    grad.addColorStop(0, hexToRgba(trailColor, 0.72));
    grad.addColorStop(1, hexToRgba(trailColor, 0));
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = BUBBLE_RADIUS * 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();

    const projVisualItem =
      p.fusionType === 'cross_beam' || p.fusionType === 'recipe_laser'
        ? 'laser'
        : p.fusionType === 'recipe_bomb'
          ? 'bomb'
          : p.itemType;

    drawVinylBubble(
      ctx,
      scene.themeId,
      p.x,
      p.y,
      p.color,
      projVisualItem,
    );
  }

  // 테마별 하단 용기 2중 레이어 (뒷면 → 낙하물 → 앞면)
  drawVesselBack(ctx, scene.themeId, potY, potRimY, scene.potBounce, scene.feverActive, scene.elapsedTime);

  for (const ball of scene.fallingBalls) {
    drawFallingItem(ctx, scene.themeId, ball);
  }

  drawVesselFront(ctx, scene.themeId, potY, potRimY, scene.potBounce, scene.potCount, scene.feverActive);

  // 김 / 스팀 / 쿨 미스트
  for (const s of scene.steamPuffs) {
    const ratio = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle =
      scene.themeId === 'cocktail'
        ? `rgba(180, 245, 255, ${ratio * 0.25})`
        : scene.themeId === 'tanghulu'
          ? `rgba(255, 220, 240, ${ratio * 0.28})`
          : `rgba(255, 255, 255, ${ratio * 0.28})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const sw of scene.shockwaves) {
    const progress = 1 - Math.max(0, sw.life / sw.maxLife);
    const radius = 10 + (sw.maxRadius - 10) * (1 - Math.pow(1 - progress, 2));
    const alpha = Math.max(0, 1 - progress);
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - progress * 0.65));
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of scene.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const p of scene.popups) {
    const popScale = p.life > 0.8 ? Math.min(1.35, 1 + ((p.life - 0.8) / 0.2) * 0.32) : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.translate(p.x, p.y);
    ctx.scale(popScale, popScale);
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(8, 11, 22, 0.88)';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }

  // 완성된 요리를 실버 트레이에 담아 화면 위로 서빙!
  for (const tray of scene.servingTrays) {
    drawServingTray(ctx, scene.themeId, tray, scene.elapsedTime);
  }

  drawUrgencyOverlay(ctx, scene, deadlineY);

  ctx.restore();
}
