import { COLORS } from '../game/constants';
import { RECIPES } from '../game/recipes';

interface StartOverlayProps {
  onStart: () => void;
}

export function StartOverlay({ onStart }: StartOverlayProps) {
  return (
    <div className="overlay start-overlay">
      <div className="title-badge">한식 전골 레시피 에디션 (v1.2)</div>
      <h1 className="game-title">스냅팝 90</h1>
      <p className="game-sub">
        90초 동안 8가지 재료를 터뜨려 냄비에 담고
        <br />
        주문서 요리를 완성해 보너스를 획득하세요!
      </p>

      <div className="rule-card rule-card-compact">
        • <strong>조준/발사</strong>: 드래그 조준 후 발사 · 발사대 터치 시 <strong>SWAP</strong>
        <br />• <strong>제시된 요리 완성</strong>: 주문서 요리를 완성하면{' '}
        <strong>+50% 추가 보너스!</strong> (공중 낙하 2.5배 · 4콤보 피버 2배)
      </div>

      {/* 요리명 & 재료조합 도감 */}
      <section className="recipe-book" aria-label="요리 레시피 메뉴판">
        <div className="recipe-book-header">
          <span className="recipe-book-title">📜 요리 레시피 ({RECIPES.length}종)</span>
          <span className="recipe-book-sub">재료 {COLORS.length}종 조합</span>
        </div>

        <div className="ingredient-legend">
          {COLORS.map((col) => (
            <span
              key={col.id}
              className="legend-pill"
              style={{ borderColor: col.fill }}
            >
              <span className="recipe-dot" style={{ backgroundColor: col.fill }} />
              {col.name}
            </span>
          ))}
        </div>

        <div className="recipe-book-list">
          {RECIPES.map((recipe) => (
            <div key={recipe.id} className="recipe-book-row">
              <div className="recipe-book-dish">
                <span className="recipe-book-icon">{recipe.icon}</span>
                <span className="recipe-book-name">{recipe.name}</span>
                <span className="recipe-book-pts">+{recipe.bonusScore.toLocaleString()}</span>
              </div>
              <div className="recipe-book-combo">
                {recipe.requirements.map((req, idx) => {
                  const col = COLORS[req.colorId] ?? COLORS[0];
                  return (
                    <span key={req.colorId} className="combo-part">
                      {idx > 0 && <span className="combo-plus">+</span>}
                      <span
                        className="combo-pill"
                        style={{ borderColor: col.fill }}
                      >
                        <span className="recipe-dot" style={{ backgroundColor: col.fill }} />
                        {col.name}
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <button type="button" className="btn-primary" onClick={onStart}>
        게임 시작하기
      </button>
    </div>
  );
}
