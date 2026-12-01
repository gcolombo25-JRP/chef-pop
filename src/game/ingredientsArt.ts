import type { IngredientKind } from './types';

/**
 * 3개 테마 × 8종 = 총 24가지 음식/과일/칵테일 재료 벡터 일러스트
 * 오프스크린 캔버스 스프라이트 캐싱으로 매 프레임 벡터/그라데이션 재계산 방지
 */
const SPRITE_PAD_RATIO = 1.35;
const SPRITE_BASE_SIZE = 36;
const SPRITE_PIXEL_RATIO = 2;
const ingredientSpriteCache = new Map<IngredientKind, HTMLCanvasElement>();

function getIngredientSprite(kind: IngredientKind): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = ingredientSpriteCache.get(kind);
  if (cached) return cached;

  const halfLogical = SPRITE_BASE_SIZE * SPRITE_PAD_RATIO;
  const dim = Math.ceil(halfLogical * 2 * SPRITE_PIXEL_RATIO);
  const canvas = document.createElement('canvas');
  canvas.width = dim;
  canvas.height = dim;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;

  sctx.setTransform(SPRITE_PIXEL_RATIO, 0, 0, SPRITE_PIXEL_RATIO, 0, 0);
  sctx.translate(halfLogical, halfLogical);
  drawIngredientUncached(sctx, kind, SPRITE_BASE_SIZE);
  ingredientSpriteCache.set(kind, canvas);
  return canvas;
}

export function drawIngredient(
  ctx: CanvasRenderingContext2D,
  kind: IngredientKind,
  size: number,
): void {
  if (size <= SPRITE_BASE_SIZE * 1.5) {
    const sprite = getIngredientSprite(kind);
    if (sprite) {
      const half = size * SPRITE_PAD_RATIO;
      ctx.drawImage(sprite, -half, -half, half * 2, half * 2);
      return;
    }
  }
  drawIngredientUncached(ctx, kind, size);
}

function drawIngredientUncached(
  ctx: CanvasRenderingContext2D,
  kind: IngredientKind,
  size: number,
): void {
  ctx.save();
  const s = size;

  switch (kind) {
    // ==========================================
    // 1. 밥반찬 (8종)
    // ==========================================
    case 'chili': {
      ctx.rotate(-0.18);
      const grad = ctx.createLinearGradient(-s * 0.5, -s * 0.4, s * 0.6, s * 0.6);
      grad.addColorStop(0, '#ff7b8a');
      grad.addColorStop(0.4, '#ff2644');
      grad.addColorStop(1, '#a80c24');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, -s * 0.42);
      ctx.bezierCurveTo(s * 0.42, -s * 0.36, s * 0.52, s * 0.22, s * 0.64, s * 0.62);
      ctx.quadraticCurveTo(s * 0.68, s * 0.78, s * 0.46, s * 0.72);
      ctx.bezierCurveTo(-s * 0.2, s * 0.58, -s * 0.62, s * 0.08, -s * 0.4, -s * 0.32);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = Math.max(1.6, s * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, -s * 0.12);
      ctx.quadraticCurveTo(s * 0.06, s * 0.24, s * 0.34, s * 0.45);
      ctx.stroke();

      ctx.fillStyle = '#2ee57a';
      ctx.beginPath();
      ctx.ellipse(-s * 0.26, -s * 0.38, s * 0.22, s * 0.13, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#18a854';
      ctx.lineWidth = Math.max(1.6, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.44);
      ctx.quadraticCurveTo(-s * 0.42, -s * 0.7, -s * 0.18, -s * 0.76);
      ctx.stroke();
      break;
    }

    case 'tofu': {
      // 윗면: 뽀얀 순백색 두부
      const topGrad = ctx.createLinearGradient(-s * 0.7, -s * 0.55, s * 0.7, 0);
      topGrad.addColorStop(0, '#ffffff');
      topGrad.addColorStop(1, '#f8f9fa');
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.lineTo(0, s * 0.16);
      ctx.lineTo(-s * 0.72, -s * 0.2);
      ctx.closePath();
      ctx.fill();

      // 왼쪽면: 밝은 아이보리 화이트
      ctx.fillStyle = '#f1f3f5';
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, -s * 0.2);
      ctx.lineTo(0, s * 0.16);
      ctx.lineTo(0, s * 0.68);
      ctx.lineTo(-s * 0.72, s * 0.32);
      ctx.closePath();
      ctx.fill();

      // 오른쪽면: 은은한 두부 크림 그레이 (푸른빛 제거)
      ctx.fillStyle = '#dee2e6';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.16);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.lineTo(s * 0.72, s * 0.32);
      ctx.lineTo(0, s * 0.68);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(134, 142, 150, 0.55)';
      ctx.lineWidth = Math.max(1.1, s * 0.06);
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, -s * 0.2);
      ctx.lineTo(0, s * 0.16);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.moveTo(0, s * 0.16);
      ctx.lineTo(0, s * 0.68);
      ctx.stroke();

      ctx.fillStyle = '#20c997';
      ctx.beginPath();
      ctx.ellipse(-s * 0.14, -s * 0.22, s * 0.14, s * 0.08, -0.3, 0, Math.PI * 2);
      ctx.ellipse(s * 0.14, -s * 0.18, s * 0.12, s * 0.07, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.arc(0, -s * 0.3, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cucumber': {
      ctx.rotate(-0.42);
      const bodyGrad = ctx.createLinearGradient(0, -s * 0.4, 0, s * 0.4);
      bodyGrad.addColorStop(0, '#69f0ae');
      bodyGrad.addColorStop(0.5, '#00c853');
      bodyGrad.addColorStop(1, '#007e33');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-s * 0.78, -s * 0.34, s * 1.48, s * 0.68, s * 0.34);
      ctx.fill();

      ctx.strokeStyle = 'rgba(185, 255, 205, 0.5)';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.12);
      ctx.lineTo(s * 0.26, -s * 0.12);
      ctx.moveTo(-s * 0.52, s * 0.12);
      ctx.lineTo(s * 0.24, s * 0.12);
      ctx.stroke();

      ctx.fillStyle = '#d3f9d8';
      ctx.strokeStyle = '#00a144';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.beginPath();
      ctx.ellipse(s * 0.48, 0, s * 0.24, s * 0.31, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8ce99a';
      ctx.beginPath();
      ctx.arc(s * 0.44, -s * 0.09, s * 0.05, 0, Math.PI * 2);
      ctx.arc(s * 0.54, 0, s * 0.05, 0, Math.PI * 2);
      ctx.arc(s * 0.44, s * 0.09, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cabbage': {
      // 겉잎: 싱싱한 초록~연두 배추잎
      const leafGrad = ctx.createRadialGradient(0, -s * 0.2, s * 0.1, 0, 0, s * 0.85);
      leafGrad.addColorStop(0, '#94f26b');
      leafGrad.addColorStop(0.55, '#37b24d');
      leafGrad.addColorStop(1, '#1e6f31');
      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.74);
      ctx.bezierCurveTo(-s * 0.74, s * 0.56, -s * 0.84, -s * 0.25, -s * 0.42, -s * 0.64);
      ctx.quadraticCurveTo(-s * 0.18, -s * 0.82, 0, -s * 0.64);
      ctx.quadraticCurveTo(s * 0.18, -s * 0.82, s * 0.42, -s * 0.64);
      ctx.bezierCurveTo(s * 0.84, -s * 0.25, s * 0.74, s * 0.56, 0, s * 0.74);
      ctx.closePath();
      ctx.fill();

      // 속잎: 연한 노란빛 연두 배추 속
      ctx.fillStyle = '#d8f5a2';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.04, s * 0.42, s * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();

      // 뽀얀 흰색 배추 줄기 밑동
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.66);
      ctx.quadraticCurveTo(0, s * 0.8, s * 0.24, s * 0.66);
      ctx.lineTo(s * 0.14, -s * 0.1);
      ctx.quadraticCurveTo(0, -s * 0.22, -s * 0.14, -s * 0.1);
      ctx.closePath();
      ctx.fill();

      // 잎맥 디테일
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.56);
      ctx.lineTo(0, -s * 0.26);
      ctx.moveTo(0, s * 0.24);
      ctx.lineTo(-s * 0.28, -s * 0.02);
      ctx.moveTo(0, s * 0.24);
      ctx.lineTo(s * 0.28, -s * 0.02);
      ctx.stroke();
      break;
    }

    case 'eggplant': {
      ctx.rotate(-0.28);
      const grad = ctx.createRadialGradient(-s * 0.2, s * 0.05, s * 0.1, 0, s * 0.2, s * 0.88);
      grad.addColorStop(0, '#e2a8ff');
      grad.addColorStop(0.42, '#a435f0');
      grad.addColorStop(1, '#581394');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, -s * 0.46);
      ctx.bezierCurveTo(-s * 0.56, -s * 0.05, -s * 0.62, s * 0.72, 0, s * 0.76);
      ctx.bezierCurveTo(s * 0.62, s * 0.72, s * 0.56, -s * 0.05, s * 0.22, -s * 0.46);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = Math.max(1.8, s * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.08);
      ctx.quadraticCurveTo(-s * 0.32, s * 0.28, -s * 0.16, s * 0.48);
      ctx.stroke();

      ctx.fillStyle = '#2ee57a';
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, -s * 0.3);
      ctx.quadraticCurveTo(0, -s * 0.66, s * 0.34, -s * 0.3);
      ctx.lineTo(s * 0.18, -s * 0.16);
      ctx.lineTo(0, -s * 0.32);
      ctx.lineTo(-s * 0.18, -s * 0.16);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#18a854';
      ctx.lineWidth = Math.max(1.5, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.48);
      ctx.quadraticCurveTo(s * 0.05, -s * 0.76, s * 0.24, -s * 0.78);
      ctx.stroke();
      break;
    }

    case 'carrot': {
      ctx.rotate(0.42);
      const grad = ctx.createLinearGradient(-s * 0.35, -s * 0.4, s * 0.35, s * 0.75);
      grad.addColorStop(0, '#ffa94d');
      grad.addColorStop(0.5, '#ff7b1c');
      grad.addColorStop(1, '#c94a00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, -s * 0.26);
      ctx.quadraticCurveTo(0, -s * 0.44, s * 0.36, -s * 0.26);
      ctx.quadraticCurveTo(s * 0.24, s * 0.34, 0, s * 0.8);
      ctx.quadraticCurveTo(-s * 0.24, s * 0.34, -s * 0.36, -s * 0.26);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(175, 55, 0, 0.42)';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.05);
      ctx.lineTo(s * 0.1, -s * 0.05);
      ctx.moveTo(-s * 0.12, s * 0.22);
      ctx.lineTo(s * 0.16, s * 0.22);
      ctx.stroke();

      ctx.strokeStyle = '#2ee57a';
      ctx.lineWidth = Math.max(1.8, s * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.34);
      ctx.quadraticCurveTo(-s * 0.28, -s * 0.62, -s * 0.34, -s * 0.76);
      ctx.moveTo(0, -s * 0.34);
      ctx.lineTo(0, -s * 0.84);
      ctx.moveTo(0, -s * 0.34);
      ctx.quadraticCurveTo(s * 0.28, -s * 0.62, s * 0.34, -s * 0.76);
      ctx.stroke();
      break;
    }

    case 'shrimp': {
      ctx.fillStyle = '#ff3b7f';
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.44);
      ctx.lineTo(-s * 0.68, s * 0.28);
      ctx.lineTo(-s * 0.56, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, s * 0.48);
      ctx.lineTo(-s * 0.52, s * 0.76);
      ctx.lineTo(-s * 0.24, s * 0.74);
      ctx.closePath();
      ctx.fill();

      const grad = ctx.createRadialGradient(s * 0.1, -s * 0.1, s * 0.1, 0, 0, s * 0.82);
      grad.addColorStop(0, '#ffd6ec');
      grad.addColorStop(0.45, '#ff6eb8');
      grad.addColorStop(1, '#d62478');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s * 0.04, s * 0.04, s * 0.62, -Math.PI * 0.92, Math.PI * 0.62, false);
      ctx.arc(s * 0.06, s * 0.08, s * 0.25, Math.PI * 0.62, -Math.PI * 0.88, true);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(1.4, s * 0.09);
      ctx.lineCap = 'round';
      for (const ang of [-Math.PI * 0.55, -Math.PI * 0.18, Math.PI * 0.18]) {
        ctx.beginPath();
        ctx.moveTo(s * 0.04 + Math.cos(ang) * s * 0.3, s * 0.04 + Math.sin(ang) * s * 0.3);
        ctx.lineTo(s * 0.04 + Math.cos(ang) * s * 0.58, s * 0.04 + Math.sin(ang) * s * 0.58);
        ctx.stroke();
      }

      ctx.fillStyle = '#1a0a14';
      ctx.beginPath();
      ctx.arc(-s * 0.34, -s * 0.24, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-s * 0.36, -s * 0.27, s * 0.035, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mushroom': {
      ctx.fillStyle = '#fff4e6';
      ctx.beginPath();
      ctx.roundRect(-s * 0.22, s * 0.06, s * 0.44, s * 0.64, s * 0.14);
      ctx.fill();

      ctx.fillStyle = '#f3d9b1';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.12, s * 0.66, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      const capGrad = ctx.createRadialGradient(-s * 0.2, -s * 0.32, s * 0.1, 0, -s * 0.1, s * 0.8);
      capGrad.addColorStop(0, '#f0be82');
      capGrad.addColorStop(0.5, '#b86b2c');
      capGrad.addColorStop(1, '#6e380e');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.1);
      ctx.bezierCurveTo(-s * 0.78, -s * 0.68, s * 0.78, -s * 0.68, s * 0.72, s * 0.1);
      ctx.quadraticCurveTo(0, s * 0.22, -s * 0.72, s * 0.1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fff4e6';
      ctx.lineWidth = Math.max(2.0, s * 0.15);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.44);
      ctx.lineTo(0, -s * 0.04);
      ctx.moveTo(-s * 0.24, -s * 0.24);
      ctx.lineTo(s * 0.24, -s * 0.24);
      ctx.stroke();
      break;
    }

    // ==========================================
    // 2. 탕후루 (8종: 딸기·블루베리·샤인머스캣·귤·포도·파인애플·체리·땅콩)
    // ==========================================
    case 'strawberry': {
      const grad = ctx.createRadialGradient(-s * 0.2, -s * 0.1, s * 0.1, 0, s * 0.15, s * 0.88);
      grad.addColorStop(0, '#ff8599');
      grad.addColorStop(0.45, '#ff2449');
      grad.addColorStop(1, '#a60a25');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.78);
      ctx.bezierCurveTo(-s * 0.72, s * 0.34, -s * 0.74, -s * 0.42, 0, -s * 0.42);
      ctx.bezierCurveTo(s * 0.74, -s * 0.42, s * 0.72, s * 0.34, 0, s * 0.78);
      ctx.closePath();
      ctx.fill();

      // 딸기 씨
      ctx.fillStyle = '#ffe066';
      for (const [sx, sy] of [
        [-0.28, -0.05],
        [0, -0.12],
        [0.28, -0.05],
        [-0.18, 0.24],
        [0.18, 0.24],
        [0, 0.48],
      ]) {
        ctx.beginPath();
        ctx.ellipse(s * sx, s * sy, s * 0.05, s * 0.08, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 초록 꼭지
      ctx.fillStyle = '#2ee57a';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.24);
      ctx.lineTo(-s * 0.42, -s * 0.48);
      ctx.lineTo(-s * 0.14, -s * 0.56);
      ctx.lineTo(0, -s * 0.72);
      ctx.lineTo(s * 0.14, -s * 0.56);
      ctx.lineTo(s * 0.42, -s * 0.48);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'blueberry': {
      const grad = ctx.createRadialGradient(-s * 0.24, -s * 0.22, s * 0.1, 0, 0, s * 0.8);
      grad.addColorStop(0, '#99e2ff');
      grad.addColorStop(0.42, '#228be6');
      grad.addColorStop(1, '#123a82');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, s * 0.06, s * 0.68, 0, Math.PI * 2);
      ctx.fill();

      // 블루베리 왕관 홈
      ctx.fillStyle = '#0b1e4a';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.48, s * 0.28, s * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#74c0fc';
      ctx.lineWidth = Math.max(1.3, s * 0.08);
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.5);
      ctx.lineTo(-s * 0.1, -s * 0.64);
      ctx.lineTo(0, -s * 0.48);
      ctx.lineTo(s * 0.1, -s * 0.64);
      ctx.lineTo(s * 0.24, -s * 0.5);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.26, -s * 0.04, s * 0.16, s * 0.09, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shinemuscat': {
      // 샤인머스캣 청포도 송이 (영롱한 연두 알갱이 6알)
      const berries: readonly [number, number][] = [
        [-0.32, -0.24],
        [0, -0.26],
        [0.32, -0.24],
        [-0.18, 0.12],
        [0.18, 0.12],
        [0, 0.46],
      ];
      for (const [bx, by] of berries) {
        const g = ctx.createRadialGradient(
          s * (bx - 0.08),
          s * (by - 0.08),
          s * 0.04,
          s * bx,
          s * by,
          s * 0.28,
        );
        g.addColorStop(0, '#e8ffbe');
        g.addColorStop(0.5, '#5ce65c');
        g.addColorStop(1, '#12943e');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s * bx, s * by, s * 0.26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#18a854';
      ctx.lineWidth = Math.max(1.6, s * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.48);
      ctx.quadraticCurveTo(s * 0.12, -s * 0.72, s * 0.3, -s * 0.74);
      ctx.stroke();
      break;
    }

    case 'tangerine': {
      const grad = ctx.createRadialGradient(-s * 0.22, -s * 0.18, s * 0.1, 0, s * 0.08, s * 0.8);
      grad.addColorStop(0, '#fff3a1');
      grad.addColorStop(0.45, '#ffc414');
      grad.addColorStop(1, '#e67700');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.12, s * 0.74, s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      // 귤 잎사귀
      ctx.fillStyle = '#2ee57a';
      ctx.beginPath();
      ctx.ellipse(s * 0.24, -s * 0.52, s * 0.28, s * 0.13, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18a854';
      ctx.beginPath();
      ctx.arc(0, -s * 0.42, s * 0.09, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.3, -s * 0.06, s * 0.18, s * 0.1, -0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'grape': {
      const berries: readonly [number, number][] = [
        [-0.32, -0.24],
        [0, -0.26],
        [0.32, -0.24],
        [-0.18, 0.12],
        [0.18, 0.12],
        [0, 0.46],
      ];
      for (const [bx, by] of berries) {
        const g = ctx.createRadialGradient(
          s * (bx - 0.08),
          s * (by - 0.08),
          s * 0.04,
          s * bx,
          s * by,
          s * 0.28,
        );
        g.addColorStop(0, '#f0c4ff');
        g.addColorStop(0.5, '#9c36e8');
        g.addColorStop(1, '#4c0f82');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s * bx, s * by, s * 0.26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#2ee57a';
      ctx.lineWidth = Math.max(1.6, s * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.48);
      ctx.quadraticCurveTo(-s * 0.18, -s * 0.72, -s * 0.36, -s * 0.64);
      ctx.stroke();
      break;
    }

    case 'pineapple': {
      // 귤과 확실히 구별되도록 풍성한 진초록·청록 왕관 잎을 크게 강조한 파인애플!
      // 뒷쪽 양옆 초록 잎사귀 (넓게 펼쳐진 열대 왕관)
      ctx.fillStyle = '#0ca678';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.14);
      ctx.lineTo(-s * 0.72, -s * 0.52);
      ctx.lineTo(-s * 0.3, -s * 0.44);
      ctx.lineTo(-s * 0.48, -s * 0.84);
      ctx.lineTo(-s * 0.12, -s * 0.56);
      ctx.lineTo(0, -s * 0.94);
      ctx.lineTo(s * 0.12, -s * 0.56);
      ctx.lineTo(s * 0.48, -s * 0.84);
      ctx.lineTo(s * 0.3, -s * 0.44);
      ctx.lineTo(s * 0.72, -s * 0.52);
      ctx.closePath();
      ctx.fill();

      // 앞쪽 밝은 에메랄드-라임 잎 하이라이트
      ctx.fillStyle = '#20e39b';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.16);
      ctx.lineTo(-s * 0.46, -s * 0.56);
      ctx.lineTo(-s * 0.16, -s * 0.46);
      ctx.lineTo(0, -s * 0.86);
      ctx.lineTo(s * 0.16, -s * 0.46);
      ctx.lineTo(s * 0.46, -s * 0.56);
      ctx.closePath();
      ctx.fill();

      // 파인애플 황금-청록 테두리 몸통 (아래쪽으로 내려 왕관 비중 강조)
      const grad = ctx.createRadialGradient(-s * 0.16, s * 0.18, s * 0.08, 0, s * 0.32, s * 0.62);
      grad.addColorStop(0, '#ffe066');
      grad.addColorStop(0.55, '#f59f00');
      grad.addColorStop(1, '#b85a00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.32, s * 0.52, s * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();

      // 선명한 파인애플 다이아몬드 격자 무늬 + 초록 테두리
      ctx.strokeStyle = '#099268';
      ctx.lineWidth = Math.max(1.4, s * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, s * 0.32, s * 0.52, s * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(110, 40, 0, 0.55)';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, s * 0.06);
      ctx.lineTo(s * 0.32, s * 0.6);
      ctx.moveTo(s * 0.32, s * 0.06);
      ctx.lineTo(-s * 0.32, s * 0.6);
      ctx.moveTo(-s * 0.42, s * 0.34);
      ctx.lineTo(s * 0.06, s * 0.76);
      ctx.moveTo(s * 0.42, s * 0.34);
      ctx.lineTo(-s * 0.06, s * 0.76);
      ctx.stroke();
      break;
    }

    case 'cherry': {
      // 쌍둥이 체리 줄기
      ctx.strokeStyle = '#2ee57a';
      ctx.lineWidth = Math.max(1.6, s * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, s * 0.14);
      ctx.quadraticCurveTo(-s * 0.1, -s * 0.5, s * 0.1, -s * 0.64);
      ctx.quadraticCurveTo(s * 0.28, -s * 0.3, s * 0.34, s * 0.18);
      ctx.stroke();

      // 두 알의 윤기나는 체리
      for (const [cx, cy] of [
        [-0.32, 0.32],
        [0.32, 0.36],
      ]) {
        const g = ctx.createRadialGradient(
          s * (cx - 0.1),
          s * (cy - 0.12),
          s * 0.05,
          s * cx,
          s * cy,
          s * 0.36,
        );
        g.addColorStop(0, '#ffb3df');
        g.addColorStop(0.4, '#ff2e88');
        g.addColorStop(1, '#9c0949');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s * cx, s * cy, s * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'peanut': {
      // 고소한 땅콩 (8자 허리 곡선 + 설탕 글레이즈 광택)
      ctx.rotate(-0.48);
      const grad = ctx.createLinearGradient(0, -s * 0.72, 0, s * 0.72);
      grad.addColorStop(0, '#f5d0a1');
      grad.addColorStop(0.5, '#d48d46');
      grad.addColorStop(1, '#8c4f18');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -s * 0.32, s * 0.38, Math.PI * 0.9, Math.PI * 2.1);
      ctx.quadraticCurveTo(s * 0.24, 0, s * 0.42, s * 0.32);
      ctx.arc(0, s * 0.34, s * 0.42, 0, Math.PI);
      ctx.quadraticCurveTo(-s * 0.24, 0, -s * 0.38, -s * 0.32);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 245, 220, 0.55)';
      ctx.lineWidth = Math.max(1.4, s * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, -s * 0.46);
      ctx.lineTo(-s * 0.12, -s * 0.18);
      ctx.moveTo(-s * 0.18, s * 0.18);
      ctx.lineTo(-s * 0.14, s * 0.48);
      ctx.stroke();
      break;
    }

    // ==========================================
    // 3. 칵테일 (8종: 테킬라·보드카·진·위스키·브랜디·럼·베리시럽·진저토닉)
    // ==========================================
    case 'tequila': {
      // 붉은 선라이즈 테킬라 병 + 황금 아가베 라벨
      ctx.fillStyle = '#d91e3a';
      ctx.beginPath();
      ctx.roundRect(-s * 0.44, -s * 0.18, s * 0.88, s * 0.9, s * 0.2);
      ctx.fill();
      ctx.fillStyle = '#ff5c74';
      ctx.fillRect(-s * 0.16, -s * 0.62, s * 0.32, s * 0.48);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(-s * 0.2, -s * 0.74, s * 0.4, s * 0.15);
      // 중앙 태양 라벨
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.roundRect(-s * 0.32, s * 0.05, s * 0.64, s * 0.42, s * 0.08);
      ctx.fill();
      ctx.fillStyle = '#ff3b5c';
      ctx.beginPath();
      ctx.arc(0, s * 0.26, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'vodka': {
      // 크리스탈 아이스 보드카 슬림 보틀
      const grad = ctx.createLinearGradient(-s * 0.36, 0, s * 0.36, 0);
      grad.addColorStop(0, '#99f3ff');
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(1, '#00b4d8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-s * 0.36, -s * 0.22, s * 0.72, s * 0.94, s * 0.16);
      ctx.fill();
      ctx.fillRect(-s * 0.14, -s * 0.68, s * 0.28, s * 0.5);
      ctx.fillStyle = '#0096c7';
      ctx.fillRect(-s * 0.17, -s * 0.76, s * 0.34, s * 0.13);
      // 크리스탈 V 마크
      ctx.strokeStyle = '#0077b6';
      ctx.lineWidth = Math.max(1.8, s * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, s * 0.08);
      ctx.lineTo(0, s * 0.42);
      ctx.lineTo(s * 0.18, s * 0.08);
      ctx.stroke();
      break;
    }

    case 'gin': {
      // 에메랄드 보태니컬 진 병 + 주니퍼 잎
      const grad = ctx.createLinearGradient(-s * 0.4, 0, s * 0.4, 0);
      grad.addColorStop(0, '#8cffc7');
      grad.addColorStop(0.5, '#00d46a');
      grad.addColorStop(1, '#007a3d');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-s * 0.42, -s * 0.18, s * 0.84, s * 0.9, s * 0.18);
      ctx.fill();
      ctx.fillRect(-s * 0.15, -s * 0.64, s * 0.3, s * 0.5);
      ctx.fillStyle = '#e6fcf5';
      ctx.fillRect(-s * 0.18, -s * 0.74, s * 0.36, s * 0.14);
      // 화이트 보태니컬 라벨 + 잎
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.arc(0, s * 0.26, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#00b85c';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.26, s * 0.14, s * 0.08, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'whisky': {
      // 온더락 위스키 글라스 + 각얼음
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.strokeStyle = '#fff3bf';
      ctx.lineWidth = Math.max(1.6, s * 0.1);
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.5);
      ctx.lineTo(s * 0.56, -s * 0.5);
      ctx.lineTo(s * 0.46, s * 0.68);
      ctx.lineTo(-s * 0.46, s * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 앰버 골드 위스키 원액
      const liq = ctx.createLinearGradient(0, -s * 0.1, 0, s * 0.64);
      liq.addColorStop(0, '#ffd43b');
      liq.addColorStop(1, '#d9480f');
      ctx.fillStyle = liq;
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.05);
      ctx.lineTo(s * 0.5, -s * 0.05);
      ctx.lineTo(s * 0.43, s * 0.63);
      ctx.lineTo(-s * 0.43, s * 0.63);
      ctx.closePath();
      ctx.fill();

      // 각얼음 큐브
      ctx.save();
      ctx.rotate(0.2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.roundRect(-s * 0.22, -s * 0.22, s * 0.42, s * 0.42, s * 0.08);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'brandy': {
      // 브랜디 스니프터 잔 (둥근 보라·와인빛 잔)
      ctx.strokeStyle = '#f3d9fa';
      ctx.lineWidth = Math.max(1.8, s * 0.11);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.28);
      ctx.lineTo(0, s * 0.68);
      ctx.moveTo(-s * 0.34, s * 0.7);
      ctx.lineTo(s * 0.34, s * 0.7);
      ctx.stroke();

      ctx.fillStyle = 'rgba(243, 217, 250, 0.25)';
      ctx.beginPath();
      ctx.arc(0, -s * 0.14, s * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const liq = ctx.createRadialGradient(-s * 0.15, -s * 0.05, s * 0.06, 0, s * 0.06, s * 0.5);
      liq.addColorStop(0, '#e599f7');
      liq.addColorStop(0.55, '#9c36b5');
      liq.addColorStop(1, '#5f1875');
      ctx.fillStyle = liq;
      ctx.beginPath();
      ctx.arc(0, -s * 0.14, s * 0.47, 0.15, Math.PI - 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'rum': {
      // 카리브해 선셋 오렌지 럼 보틀
      const grad = ctx.createLinearGradient(-s * 0.44, 0, s * 0.44, 0);
      grad.addColorStop(0, '#ffc078');
      grad.addColorStop(0.5, '#f76707');
      grad.addColorStop(1, '#9c3600');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.24, s * 0.52, s * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-s * 0.16, -s * 0.62, s * 0.32, s * 0.52);
      ctx.fillStyle = '#fff4e6';
      ctx.fillRect(-s * 0.2, -s * 0.74, s * 0.4, s * 0.14);

      // 다이아몬드 럼 라벨
      ctx.fillStyle = '#fff4e6';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(s * 0.26, s * 0.24);
      ctx.lineTo(0, s * 0.48);
      ctx.lineTo(-s * 0.26, s * 0.24);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'berrysyrup': {
      // 핑크 베리/그레나딘 시럽 보틀 + 체리 장식
      const grad = ctx.createRadialGradient(-s * 0.16, 0, s * 0.08, 0, s * 0.2, s * 0.68);
      grad.addColorStop(0, '#ffcce8');
      grad.addColorStop(0.5, '#ff4da6');
      grad.addColorStop(1, '#a61e5c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-s * 0.4, -s * 0.18, s * 0.8, s * 0.88, s * 0.28);
      ctx.fill();
      ctx.fillRect(-s * 0.14, -s * 0.62, s * 0.28, s * 0.48);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-s * 0.17, -s * 0.74, s * 0.34, s * 0.14);
      // 하트 포인트
      ctx.fillStyle = '#fff0f6';
      ctx.beginPath();
      ctx.arc(-s * 0.1, s * 0.22, s * 0.11, 0, Math.PI * 2);
      ctx.arc(s * 0.1, s * 0.22, s * 0.11, 0, Math.PI * 2);
      ctx.lineTo(0, s * 0.44);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'tonic': {
      // 구리 머그 진저토닉 (모스코 뮬 / 진토닉 믹서 + 탄산 거품)
      const mug = ctx.createLinearGradient(-s * 0.46, 0, s * 0.46, 0);
      mug.addColorStop(0, '#f3cb99');
      mug.addColorStop(0.45, '#d68238');
      mug.addColorStop(1, '#7a3e0d');
      ctx.fillStyle = mug;
      ctx.beginPath();
      ctx.roundRect(-s * 0.48, -s * 0.32, s * 0.84, s * 0.96, s * 0.16);
      ctx.fill();

      // 머그 손잡이
      ctx.strokeStyle = '#f3cb99';
      ctx.lineWidth = Math.max(2.0, s * 0.14);
      ctx.beginPath();
      ctx.arc(s * 0.36, s * 0.16, s * 0.24, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();

      // 톡 쏘는 탄산 거품
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-s * 0.24, -s * 0.44, s * 0.16, 0, Math.PI * 2);
      ctx.arc(0, -s * 0.5, s * 0.2, 0, Math.PI * 2);
      ctx.arc(s * 0.2, -s * 0.42, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}
