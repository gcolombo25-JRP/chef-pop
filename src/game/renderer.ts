import {
  BUBBLE_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLORS,
  CRITICAL_TIME_SEC,
  DEADLINE_Y,
  LAUNCHER_X,
  LAUNCHER_Y,
  POT_HEIGHT,
  POT_RIM_Y,
  POT_WIDTH,
  POT_X,
  POT_Y,
  SWAP_PREVIEW_X,
  SWAP_PREVIEW_Y,
  URGENT_TIME_SEC,
} from './constants';
import { gridToPixel } from './grid';
import type { FallingBall, IngredientKind, ItemType, RenderScene } from './types';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * 8가지 한식/전골 음식 재료 벡터 일러스트 (고추, 두부, 오이, 배추, 가지, 당근, 새우, 버섯)
 */
function drawIngredient(ctx: CanvasRenderingContext2D, kind: IngredientKind, size: number): void {
  ctx.save();
  const s = size;

  switch (kind) {
    case 'chili': {
      // 홍고추 (살짝 휘어진 선명한 빨간 고추 + 초록 꼭지)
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

      // 고추 표면 광택
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = Math.max(1.6, s * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, -s * 0.12);
      ctx.quadraticCurveTo(s * 0.06, s * 0.24, s * 0.34, s * 0.45);
      ctx.stroke();

      // 초록 꼭지 + 줄기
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
      // 손두부 (입체감 있는 하얀 3D 두부 큐브 + 파 고명)
      // 윗면
      const topGrad = ctx.createLinearGradient(-s * 0.7, -s * 0.55, s * 0.7, 0);
      topGrad.addColorStop(0, '#ffffff');
      topGrad.addColorStop(1, '#dff9ff');
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.lineTo(0, s * 0.16);
      ctx.lineTo(-s * 0.72, -s * 0.2);
      ctx.closePath();
      ctx.fill();

      // 왼쪽 앞면
      ctx.fillStyle = '#e7f5ff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, -s * 0.2);
      ctx.lineTo(0, s * 0.16);
      ctx.lineTo(0, s * 0.68);
      ctx.lineTo(-s * 0.72, s * 0.32);
      ctx.closePath();
      ctx.fill();

      // 오른쪽 앞면 (살짝 시원한 그림자)
      ctx.fillStyle = '#99e9f2';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.16);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.lineTo(s * 0.72, s * 0.32);
      ctx.lineTo(0, s * 0.68);
      ctx.closePath();
      ctx.fill();

      // 두부 모서리 라인
      ctx.strokeStyle = 'rgba(0, 155, 195, 0.42)';
      ctx.lineWidth = Math.max(1.1, s * 0.06);
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, -s * 0.2);
      ctx.lineTo(0, s * 0.16);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.moveTo(0, s * 0.16);
      ctx.lineTo(0, s * 0.68);
      ctx.stroke();

      // 윗면 파 고명 & 깨 포인트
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
      // 아삭한 오이 (초록 오이 몸통 + 단면 씨 포인트)
      ctx.rotate(-0.42);
      const bodyGrad = ctx.createLinearGradient(0, -s * 0.4, 0, s * 0.4);
      bodyGrad.addColorStop(0, '#69f0ae');
      bodyGrad.addColorStop(0.5, '#00c853');
      bodyGrad.addColorStop(1, '#007e33');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(-s * 0.78, -s * 0.34, s * 1.48, s * 0.68, s * 0.34);
      ctx.fill();

      // 오이 세로 줄무늬
      ctx.strokeStyle = 'rgba(185, 255, 205, 0.5)';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.12);
      ctx.lineTo(s * 0.26, -s * 0.12);
      ctx.moveTo(-s * 0.52, s * 0.12);
      ctx.lineTo(s * 0.24, s * 0.12);
      ctx.stroke();

      // 오이 돌기 점
      ctx.fillStyle = '#006024';
      ctx.beginPath();
      ctx.arc(-s * 0.36, -s * 0.22, s * 0.05, 0, Math.PI * 2);
      ctx.arc(-s * 0.08, s * 0.2, s * 0.05, 0, Math.PI * 2);
      ctx.arc(s * 0.12, -s * 0.2, s * 0.05, 0, Math.PI * 2);
      ctx.fill();

      // 오른쪽 절단면 (연두빛 속살 + 씨)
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
      // 황금 알배추 (풍성한 노란 잎 + 아삭한 흰 줄기심)
      // 바깥 황금 배춧잎
      const leafGrad = ctx.createRadialGradient(0, -s * 0.2, s * 0.1, 0, 0, s * 0.85);
      leafGrad.addColorStop(0, '#fff3bf');
      leafGrad.addColorStop(0.55, '#ffd43b');
      leafGrad.addColorStop(1, '#e67700');
      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.74);
      ctx.bezierCurveTo(-s * 0.72, s * 0.56, -s * 0.82, -s * 0.25, -s * 0.42, -s * 0.62);
      ctx.quadraticCurveTo(-s * 0.18, -s * 0.8, 0, -s * 0.64);
      ctx.quadraticCurveTo(s * 0.18, -s * 0.8, s * 0.42, -s * 0.62);
      ctx.bezierCurveTo(s * 0.82, -s * 0.25, s * 0.72, s * 0.56, 0, s * 0.74);
      ctx.closePath();
      ctx.fill();

      // 배추 안쪽 겹잎
      ctx.fillStyle = '#ffec99';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.02, s * 0.42, s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      // 하얀 아삭 배추 줄기 & 잎맥
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.66);
      ctx.quadraticCurveTo(0, s * 0.8, s * 0.24, s * 0.66);
      ctx.lineTo(s * 0.14, -s * 0.12);
      ctx.quadraticCurveTo(0, -s * 0.24, -s * 0.14, -s * 0.12);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(230, 119, 0, 0.35)';
      ctx.lineWidth = Math.max(1.1, s * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.56);
      ctx.lineTo(0, -s * 0.42);
      ctx.moveTo(0, s * 0.2);
      ctx.quadraticCurveTo(-s * 0.26, 0, -s * 0.38, -s * 0.26);
      ctx.moveTo(0, s * 0.2);
      ctx.quadraticCurveTo(s * 0.26, 0, s * 0.38, -s * 0.26);
      ctx.stroke();
      break;
    }

    case 'eggplant': {
      ctx.rotate(-0.28);
      // 보라빛 가지 몸통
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

      // 가지 광택
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = Math.max(1.8, s * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.08);
      ctx.quadraticCurveTo(-s * 0.32, s * 0.28, -s * 0.16, s * 0.48);
      ctx.stroke();

      // 초록 꼭지 캡 + 줄기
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
      // 아삭한 주황 당근 + 초록 잎사귀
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

      // 당근 가로 결 무늬
      ctx.strokeStyle = 'rgba(175, 55, 0, 0.42)';
      ctx.lineWidth = Math.max(1.2, s * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.05);
      ctx.lineTo(s * 0.1, -s * 0.05);
      ctx.moveTo(-s * 0.12, s * 0.22);
      ctx.lineTo(s * 0.16, s * 0.22);
      ctx.moveTo(-s * 0.1, s * 0.46);
      ctx.lineTo(s * 0.06, s * 0.46);
      ctx.stroke();

      // 초록 당근 잎 3갈래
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
      // 탱글한 분홍 새우 (둥글게 말린 몸통 + 줄무늬 + 부채 꼬리)
      // 꼬리 지느러미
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

      // C자 곡선 새우 몸통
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

      // 새우 마디 줄무늬
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(1.4, s * 0.09);
      ctx.lineCap = 'round';
      for (const ang of [-Math.PI * 0.55, -Math.PI * 0.18, Math.PI * 0.18]) {
        ctx.beginPath();
        ctx.moveTo(s * 0.04 + Math.cos(ang) * s * 0.3, s * 0.04 + Math.sin(ang) * s * 0.3);
        ctx.lineTo(s * 0.04 + Math.cos(ang) * s * 0.58, s * 0.04 + Math.sin(ang) * s * 0.58);
        ctx.stroke();
      }

      // 귀여운 눈 & 수염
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
      // 전골용 표고버섯 (통통한 갈색 갓 + 하얀 십자 칼집 + 기둥)
      // 버섯 기둥
      ctx.fillStyle = '#fff4e6';
      ctx.beginPath();
      ctx.roundRect(-s * 0.22, s * 0.06, s * 0.44, s * 0.64, s * 0.14);
      ctx.fill();

      // 갓 아랫면 (크림색 주름)
      ctx.fillStyle = '#f3d9b1';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.12, s * 0.66, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // 표고버섯 갈색 갓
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

      // 전골 표고버섯 상징 하얀 ✚ 칼집 무늬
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
  }

  ctx.restore();
}

/**
 * 반짝이는 4각 별 스파클 그리기
 */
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

/**
 * 음식 재료를 포함한 투명한 비닐공(캡슐 버블) 렌더링
 */
function drawVinylBubble(
  ctx: CanvasRenderingContext2D,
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
  const col = COLORS[colorId] ?? COLORS[0];

  ctx.save();
  ctx.translate(x, y);

  // 0) 장전된 대포알과 매칭되는 2+ 클러스터 전용 발광 오라 & 파동 링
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

    // 새 포탄 장전 직후 퍼져 나가는 반응 링
    if (highlight.loadPulse > 0.02) {
      const expand = 1 - highlight.loadPulse;
      ctx.strokeStyle = `rgba(255, 255, 255, ${highlight.loadPulse * 0.85})`;
      ctx.lineWidth = 2.2 * highlight.loadPulse;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1 + expand * 0.42), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 1) 투명 비닐공 배경 (중앙은 투명하게 비치고 테두리 쪽에 컬러 프레넬 반사)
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

  // 비닐공 내부 살짝 어두운 바닥 음영 (재료가 공 안에 떠 있는 입체감)
  ctx.fillStyle = 'rgba(6, 10, 22, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.45, r * 0.48, r * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2) 비닐공 속 내용물 (음식 재료 또는 특수 아이템)
  if (itemType) {
    ctx.font = `${Math.round(r * 1.15)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icon = itemType === 'bomb' ? '💣' : itemType === 'rainbow' ? '🌈' : '⚡';
    ctx.fillText(icon, 0, 1);
  } else if (highlight) {
    // 2개 이상 연결된 매칭 재료는 신나게 살짝 흔들리며 반짝임!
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

  // 3) 투명 비닐 막 표면 반사 & 하이라이트 (내용물 위를 감싸는 느낌)
  // 상단 왼쪽 주 곡면 광택
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = Math.max(1.6, r * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, Math.PI * 1.12, Math.PI * 1.44);
  ctx.stroke();

  // 작은 타원 비닐 반사점
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.38, r * 0.2, r * 0.1, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();

  // 하단 오른쪽 굴절 반사 호 (투명 플라스틱/비닐 질감 강조)
  ctx.strokeStyle = itemType ? 'rgba(255, 255, 255, 0.42)' : hexToRgba(col.glow, 0.62);
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, Math.PI * 0.12, Math.PI * 0.38);
  ctx.stroke();

  // 4) 투명 비닐공 외곽선 (색 구분 명확화 + 유리/비닐 림)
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

  // 5) 2+ 매칭 클러스터 반짝이 스파클 별 장식
  if (highlight) {
    const twinkleA = Math.max(0, Math.sin(highlight.elapsedTime * 5.8 + highlight.phase));
    const twinkleB = Math.max(0, Math.sin(highlight.elapsedTime * 5.8 + highlight.phase + 2.3));
    drawSparkle(ctx, r * 0.68, -r * 0.64, 5.5 * twinkleA + 1.5, 0.35 + twinkleA * 0.65, '#ffffff');
    drawSparkle(ctx, -r * 0.72, r * 0.56, 4.2 * twinkleB + 1.0, 0.25 + twinkleB * 0.65, '#fff3b0');
  }

  ctx.restore();
}

/**
 * 냄비 속으로 떨어지는 완성품 / 재료 렌더링
 */
function drawFallingItem(ctx: CanvasRenderingContext2D, item: FallingBall): void {
  const col = COLORS[item.color] ?? COLORS[0];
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
    // 완성품: 황금빛 후광 + 하얀 미니 접시 + 요리 재료
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
    aura.addColorStop(0, 'rgba(255, 230, 120, 0.78)');
    aura.addColorStop(0.55, hexToRgba(col.glow, 0.35));
    aura.addColorStop(1, 'rgba(255, 215, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(item.rotation * 0.35);

    // 하얀 요리 접시
    ctx.fillStyle = '#f8f9fa';
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 접시 위 메인 재료
    ctx.save();
    ctx.translate(0, -2);
    drawIngredient(ctx, col.ingredient, 15);
    ctx.restore();

    // 반짝이 별 장식
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(13, -10, 2.5, 0, Math.PI * 2);
    ctx.arc(-13, -8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 공중 낙하 재료: 비닐이 벗겨지며 빙글빙글 냄비로 투하
    ctx.rotate(item.rotation);
    // 얇게 남은 투명 광택 링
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
 * 하단 냄비 뒷면 (내부 국물 + 손잡이 + 보글보글 거품) - 낙하물보다 뒤에 그림
 */
function drawPotBack(
  ctx: CanvasRenderingContext2D,
  potBounce: number,
  feverActive: boolean,
  elapsedTime: number,
): void {
  const halfW = POT_WIDTH / 2;
  const bottomY = POT_Y + POT_HEIGHT / 2;
  const scaleX = 1 + potBounce * 0.14;
  const scaleY = 1 - potBounce * 0.12;

  ctx.save();
  ctx.translate(POT_X, bottomY);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-POT_X, -bottomY);

  // 냄비 아래 화구(불꽃) 은은한 빛
  const glow = ctx.createRadialGradient(POT_X, bottomY - 2, 6, POT_X, bottomY - 2, halfW * 1.15);
  glow.addColorStop(0, feverActive ? 'rgba(255, 46, 147, 0.45)' : 'rgba(255, 130, 30, 0.36)');
  glow.addColorStop(1, 'rgba(255, 90, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(POT_X, bottomY - 1, halfW * 1.12, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 양쪽 냄비 손잡이
  ctx.strokeStyle = '#adb5bd';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(POT_X - halfW - 2, POT_RIM_Y + 13, 10, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(POT_X + halfW + 2, POT_RIM_Y + 13, 10, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  // 냄비 입구 어두운 안쪽 테두리
  ctx.fillStyle = '#2d140c';
  ctx.beginPath();
  ctx.ellipse(POT_X, POT_RIM_Y, halfW, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 보글보글 끓는 황금빛 육수/스프
  const brothGrad = ctx.createRadialGradient(
    POT_X,
    POT_RIM_Y + 1,
    4,
    POT_X,
    POT_RIM_Y + 1,
    halfW - 4,
  );
  brothGrad.addColorStop(0, feverActive ? '#ff87c3' : '#ffd43b');
  brothGrad.addColorStop(0.55, feverActive ? '#ff2e93' : '#ff922b');
  brothGrad.addColorStop(1, feverActive ? '#9c1458' : '#c94a08');
  ctx.fillStyle = brothGrad;
  ctx.beginPath();
  ctx.ellipse(POT_X, POT_RIM_Y + 2, halfW - 5, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 육수 표면 애니메이션 기포
  ctx.strokeStyle = 'rgba(255, 248, 210, 0.75)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const phase = (elapsedTime * 1.4 + i * 0.37) % 1;
    const bx = POT_X + (i - 1) * 20 + Math.sin(elapsedTime * 2 + i) * 3;
    const by = POT_RIM_Y + 2 + (i % 2 === 0 ? -1.5 : 1.5);
    const br = 2 + phase * 4.5;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 냄비 뒷 테두리 금속 림 (상반원)
  ctx.strokeStyle = '#ced4da';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(POT_X, POT_RIM_Y, halfW, 11, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * 하단 냄비 앞면 (몸체 + 앞 테두리 림 + 카운트 배지) - 낙하물보다 앞에 그려 냄비 속으로 쏙 들어가게 함
 */
function drawPotFront(
  ctx: CanvasRenderingContext2D,
  potBounce: number,
  potCount: number,
  feverActive: boolean,
): void {
  const halfW = POT_WIDTH / 2;
  const bottomY = POT_Y + POT_HEIGHT / 2;
  const scaleX = 1 + potBounce * 0.14;
  const scaleY = 1 - potBounce * 0.12;

  ctx.save();
  ctx.translate(POT_X, bottomY);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-POT_X, -bottomY);

  // 냄비 앞쪽 몸체 (둥근 에나멜 코퍼 셰프 냄비)
  const bodyGrad = ctx.createLinearGradient(POT_X - halfW, POT_RIM_Y, POT_X + halfW, bottomY);
  if (feverActive) {
    bodyGrad.addColorStop(0, '#ff4d94');
    bodyGrad.addColorStop(0.45, '#d61f69');
    bodyGrad.addColorStop(1, '#750c3b');
  } else {
    bodyGrad.addColorStop(0, '#ff7b3b');
    bodyGrad.addColorStop(0.45, '#d9480f');
    bodyGrad.addColorStop(1, '#7a1f08');
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(POT_X - halfW, POT_RIM_Y);
  ctx.quadraticCurveTo(POT_X - halfW - 2, bottomY - 2, POT_X - halfW + 18, bottomY);
  ctx.lineTo(POT_X + halfW - 18, bottomY);
  ctx.quadraticCurveTo(POT_X + halfW + 2, bottomY - 2, POT_X + halfW, POT_RIM_Y);
  // 윗 경계를 입구 앞쪽 타원 호로 닫아 국물이 살짝 보이게 함
  ctx.ellipse(POT_X, POT_RIM_Y, halfW, 11, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  // 냄비 몸체 왼쪽 세로 광택
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(POT_X - halfW * 0.56, POT_Y + 4, 7, 15, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // 냄비 앞 테두리 금속 림 (하반원)
  ctx.strokeStyle = '#f1f3f5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(POT_X, POT_RIM_Y, halfW, 11, 0, 0, Math.PI);
  ctx.stroke();

  // 냄비 중앙 라벨 (투입된 요리/재료 개수 표시)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '900 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(potCount > 0 ? `🍲 ${potCount}` : '🍲 POT', POT_X, POT_Y + 7);

  ctx.restore();
}

function drawAimLine(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
  if (!scene.isAiming || scene.projectile) return;

  ctx.save();
  ctx.strokeStyle = scene.feverActive
    ? 'rgba(255, 46, 147, 0.85)'
    : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();

  let x = LAUNCHER_X;
  let y = LAUNCHER_Y;
  let dx = Math.cos(scene.aimAngle);
  let dy = Math.sin(scene.aimAngle);
  ctx.moveTo(x, y);

  const maxLen = scene.feverActive ? 750 : 420;
  let remaining = maxLen;
  let bounces = 0;
  const maxBounces = scene.feverActive ? 2 : 1;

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
  ctx.restore();
}

/**
 * 종료 20초 전부터 화면 가장자리 붉은 위험 비네팅 + 마지막 10초 대형 카운트다운 배경 연출
 */
function drawUrgencyBackdrop(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
  if (!scene.isPlaying || scene.timeLeft > URGENT_TIME_SEC) return;

  const isCritical = scene.timeLeft <= CRITICAL_TIME_SEC;
  const secLeft = Math.max(1, Math.ceil(scene.timeLeft));

  // 마지막 10초: 중앙 배경에 큼지막하게 튀어나오는 반투명 카운트다운 숫자
  if (isCritical) {
    ctx.save();
    const popScale = 1 + scene.urgentPulse * 0.28;
    ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT * 0.56);
    ctx.scale(popScale, popScale);
    ctx.font = '900 132px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(255, 59, 92, ${0.1 + scene.urgentPulse * 0.16})`;
    ctx.fillText(String(secLeft), 0, 0);
    ctx.restore();
  }
}

function drawUrgencyOverlay(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
  if (!scene.isPlaying || scene.timeLeft > URGENT_TIME_SEC) return;

  const urgency = Math.min(1, (URGENT_TIME_SEC - scene.timeLeft) / URGENT_TIME_SEC);
  const isCritical = scene.timeLeft <= CRITICAL_TIME_SEC;
  const heartbeat = 0.5 + 0.5 * Math.sin(scene.elapsedTime * (isCritical ? 11 : 6.5));
  const edgeAlpha =
    (isCritical ? 0.2 : 0.1) + urgency * 0.18 + heartbeat * 0.1 + scene.urgentPulse * 0.16;

  ctx.save();

  // 1) 사방 가장자리 붉은 펄스 비네팅
  const vig = ctx.createRadialGradient(
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    CANVAS_WIDTH * 0.28,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2,
    CANVAS_HEIGHT * 0.68,
  );
  vig.addColorStop(0, 'rgba(255, 25, 65, 0)');
  vig.addColorStop(0.7, `rgba(255, 25, 65, ${edgeAlpha * 0.35})`);
  vig.addColorStop(1, `rgba(255, 20, 60, ${Math.min(0.68, edgeAlpha)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 2) 화면 내부 붉은 네온 경고 테두리 깜빡임
  ctx.strokeStyle = `rgba(255, 59, 92, ${0.35 + heartbeat * 0.4 + scene.urgentPulse * 0.25})`;
  ctx.lineWidth = isCritical ? 6 : 3.5;
  ctx.strokeRect(1.5, 1.5, CANVAS_WIDTH - 3, CANVAS_HEIGHT - 3);

  // 3) 데드라인 바로 위 우측/중앙 재촉 배지
  const badgeAlpha = 0.65 + heartbeat * 0.35;
  ctx.globalAlpha = badgeAlpha;
  ctx.fillStyle = isCritical ? '#ff2a55' : '#ff6b35';
  ctx.font = '900 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    isCritical ? '🚨 LAST SPURT! HURRY! 🚨' : '⏰ HURRY UP! 시간 임박!',
    CANVAS_WIDTH / 2,
    DEADLINE_Y - 6,
  );

  ctx.restore();
}

export function drawGame(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.save();

  if (scene.shakeTime > 0) {
    const mag = 5;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // 종료 10초 대형 배경 카운트다운 워터마크
  drawUrgencyBackdrop(ctx, scene);

  // 천장 막대
  if (scene.ceilingY > 0) {
    ctx.fillStyle = 'rgba(255, 46, 147, 0.15)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, scene.ceilingY);
  }
  ctx.strokeStyle = '#ff2e93';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, scene.ceilingY);
  ctx.lineTo(CANVAS_WIDTH, scene.ceilingY);
  ctx.stroke();

  // 데드라인
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 59, 92, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, DEADLINE_Y);
  ctx.lineTo(CANVAS_WIDTH, DEADLINE_Y);
  ctx.stroke();
  ctx.restore();

  // 그리드 구슬 그리기 (투명 비닐공 + 음식 재료, 2+ 매칭 클러스터는 반짝임·흔들림 반응)
  for (let r = 0; r < scene.grid.length; r++) {
    for (let c = 0; c < scene.grid[r].length; c++) {
      const cell = scene.grid[r][c];
      if (!cell) continue;
      const { x, y } = gridToPixel(r, c, scene.ceilingY);
      const isHighlighted = scene.highlightedCells.has(`${r},${c}`);
      drawVinylBubble(
        ctx,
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
    }
  }

  // 조준선
  drawAimLine(ctx, scene);

  // 발사대 베이스 (오리지널 네온 링)
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(LAUNCHER_X, LAUNCHER_Y, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 현재 구슬 & 다음 구슬
  if (scene.currentBall && !scene.projectile) {
    drawVinylBubble(
      ctx,
      LAUNCHER_X,
      LAUNCHER_Y,
      scene.currentBall.color,
      scene.currentBall.itemType,
    );
  }
  if (scene.nextBall) {
    drawVinylBubble(
      ctx,
      SWAP_PREVIEW_X,
      SWAP_PREVIEW_Y,
      scene.nextBall.color,
      scene.nextBall.itemType,
      0.66,
    );
    ctx.fillStyle = '#8b9bb4';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SWAP', SWAP_PREVIEW_X, SWAP_PREVIEW_Y + 26);
  }

  // 날아가는 탄환 (투명 비닐공)
  if (scene.projectile) {
    drawVinylBubble(
      ctx,
      scene.projectile.x,
      scene.projectile.y,
      scene.projectile.color,
      scene.projectile.itemType,
    );
  }

  // 1) 냄비 뒷면 & 끓는 육수
  drawPotBack(ctx, scene.potBounce, scene.feverActive, scene.elapsedTime);

  // 2) 냄비 속으로 낙하하는 완성품 & 재료 (냄비 앞벽보다 뒤에 그려 입구 안으로 쏙 들어가게 연출)
  for (const ball of scene.fallingBalls) {
    drawFallingItem(ctx, ball);
  }

  // 3) 냄비 앞면 몸체 (입구 아래로 들어간 낙하물을 자연스럽게 가림)
  drawPotFront(ctx, scene.potBounce, scene.potCount, scene.feverActive);

  // 4) 모락모락 올라오는 냄비 김
  for (const s of scene.steamPuffs) {
    const ratio = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = `rgba(255, 255, 255, ${ratio * 0.28})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 파티클 (비닐 터짐 + 냄비 국물 물보라)
  for (const p of scene.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 점수 팝업
  for (const p of scene.popups) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  // 종료 20초 전부터 화면 가장자리 붉은 경고 재촉 오버레이
  drawUrgencyOverlay(ctx, scene);

  ctx.restore();
}
