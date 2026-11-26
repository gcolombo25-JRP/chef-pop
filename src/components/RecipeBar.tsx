import type { RecipeSnapshot } from '../game/types';

interface RecipeBarProps {
  recipe: RecipeSnapshot | null;
}

export function RecipeBar({ recipe }: RecipeBarProps) {
  if (!recipe) {
    return (
      <div className="recipe-bar recipe-bar-idle">
        <span className="recipe-idle-text">🍲 주문서 대기 중 — 재료를 냄비에 모아 요리를 완성하세요!</span>
      </div>
    );
  }

  return (
    <div className={`recipe-bar${recipe.justCompletedName ? ' celebrate' : ''}`}>
      <div className="recipe-title-group">
        <span className="recipe-icon">{recipe.icon}</span>
        <span className="recipe-name">{recipe.name}</span>
        <span className="recipe-bonus">+{recipe.bonusScore.toLocaleString()}</span>
        <span className="recipe-bonus-extra">+50%</span>
      </div>

      <div className="recipe-chips">
        {recipe.items.map((item) => {
          const done = item.current >= item.required;
          return (
            <span
              key={item.colorId}
              className={`recipe-chip${done ? ' done' : ''}`}
              style={{ borderColor: done ? '#00ff87' : item.fill }}
            >
              <span className="recipe-dot" style={{ backgroundColor: item.fill }} />
              <span>{item.name}</span>
              <span className="recipe-count">
                {done ? '✓' : `${item.current}/${item.required}`}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
