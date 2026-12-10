import { memo } from 'react';
import { THEMES } from '../game/themes';
import type { RecipeSnapshot, ThemeId } from '../game/types';
import { IngredientIcon } from './IngredientIcon';

interface RecipeBarProps {
  themeId: ThemeId;
  recipe: RecipeSnapshot | null;
  showLobbyBtn: boolean;
  isPaused: boolean;
  fullscreenSupported: boolean;
  fullscreenActive: boolean;
  onToggleFullscreen: () => void;
  onTogglePause: () => void;
}

export const RecipeBar = memo(function RecipeBar({
  themeId,
  recipe,
  showLobbyBtn,
  isPaused,
  fullscreenSupported,
  fullscreenActive,
  onToggleFullscreen,
  onTogglePause,
}: RecipeBarProps) {
  const theme = THEMES[themeId];

  if (!recipe) {
    return (
      <div className="recipe-bar recipe-bar-idle">
        <div className="recipe-top-row">
          <span className="recipe-idle-text">
            {theme.vesselIcon} {theme.subtitle}
          </span>
          <div className="recipe-actions-group">
            {showLobbyBtn && fullscreenSupported && (
              <button
                type="button"
                className="lobby-mini-btn"
                onClick={onToggleFullscreen}
                title={fullscreenActive ? '전체화면 해제' : '전체화면 켜기'}
                aria-label={fullscreenActive ? '전체화면 해제' : '전체화면 켜기'}
              >
                {fullscreenActive ? '🗗' : '⛶'}
              </button>
            )}
            {showLobbyBtn && (
              <button
                type="button"
                className="lobby-mini-btn pause-mini-btn"
                onClick={onTogglePause}
                title={isPaused ? '계속 하기' : '잠깐 멈춤'}
                aria-label={isPaused ? '계속 하기' : '잠깐 멈춤'}
              >
                {isPaused ? '▶️' : '⏸️'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`recipe-bar${recipe.justCompletedName ? ' celebrate' : ''}`}>
      {/* 윗줄: 제시(추천) 요리명 + 보상 + 우측 전체화면/로비 버튼 */}
      <div className="recipe-top-row">
        <div className="recipe-title-group">
          <span className="recipe-icon">{recipe.icon}</span>
          <span className="recipe-name">{recipe.name}</span>
          {recipe.isVip && (
            <span className="vip-badge">
              👑 VIP {recipe.vipTimeLeftSec ?? 0}s
            </span>
          )}
          <span className="recipe-bonus">+{recipe.bonusScore.toLocaleString()}</span>
          <span className="recipe-bonus-extra">+50%</span>
        </div>

        <div className="recipe-actions-group">
          {showLobbyBtn && fullscreenSupported && (
            <button
              type="button"
              className="lobby-mini-btn"
              onClick={onToggleFullscreen}
              title={fullscreenActive ? '전체화면 해제' : '전체화면 켜기'}
              aria-label={fullscreenActive ? '전체화면 해제' : '전체화면 켜기'}
            >
              {fullscreenActive ? '🗗' : '⛶'}
            </button>
          )}
          {showLobbyBtn && (
            <button
              type="button"
              className="lobby-mini-btn pause-mini-btn"
              onClick={onTogglePause}
              title={isPaused ? '계속 하기' : '잠깐 멈춤'}
              aria-label={isPaused ? '계속 하기' : '잠깐 멈춤'}
            >
              {isPaused ? '▶️' : '⏸️'}
            </button>
          )}
        </div>
      </div>

      {/* 아랫줄: 제시 요리 바로 밑에 레시피 재료 배치 (완료=선명 / 부족=흐리게) */}
      <div className="recipe-bottom-row">
        <span className="recipe-sub-label">레시피</span>
        <div className="recipe-chips">
          {recipe.items.map((item) => {
            const done = item.current >= item.required;
            const remain = Math.max(0, item.required - item.current);
            const colDef = theme.colors[item.colorId] ?? theme.colors[0];
            const isGoldenNext = !done && recipe.goldenNextColorId === item.colorId;
            return (
              <span
                key={item.colorId}
                className={`recipe-chip${done ? ' done' : ' missing'}${isGoldenNext ? ' golden-next' : ''}`}
                style={{ borderColor: done ? '#00ff87' : isGoldenNext ? '#ffd43b' : item.fill }}
                title={
                  done
                    ? `${item.name} 완료`
                    : isGoldenNext
                      ? `${item.name} 먼저 넣으면 황금순서 +30%!`
                      : `${item.name} ${remain}개 더 필요`
                }
              >
                {isGoldenNext && <span className="golden-order-tag">✨1st</span>}
                <IngredientIcon kind={colDef.ingredient} size={18} />
                <span className="recipe-chip-name">{item.name}</span>
                <span className={`recipe-count${done ? ' done' : ' missing'}`}>
                  {done ? '✓' : `${item.current}/${item.required}`}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
});
