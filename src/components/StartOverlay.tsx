import {
  BATTLE_SUB_MODES,
  DIFFICULTIES,
  DIFFICULTY_LIST,
  THEMES,
  THEME_LIST,
  getActiveColors,
  getAvailableRecipes,
} from '../game/themes';
import type { BattleSubMode, DifficultyId, GameConfig, PlayMode, ThemeId } from '../game/types';

interface StartOverlayProps {
  config: GameConfig;
  isInvited: boolean;
  fullscreenActive: boolean;
  fullscreenSupported: boolean;
  onToggleFullscreen: () => void;
  onChangeTheme: (themeId: ThemeId) => void;
  onChangeDifficulty: (difficultyId: DifficultyId) => void;
  onChangePlayMode: (playMode: PlayMode) => void;
  onChangeBattleSubMode: (subMode: BattleSubMode) => void;
  onStart: () => void;
  onOpenInviteCard: () => void;
}

const SHORT_BATTLE_LABELS: Record<BattleSubMode, string> = {
  '1v1': '개인전',
  '2v2': '2:2',
  '3v3': '3:3',
  coop: '협동전',
};

export function StartOverlay({
  config,
  isInvited,
  fullscreenActive,
  fullscreenSupported,
  onToggleFullscreen,
  onChangeTheme,
  onChangeDifficulty,
  onChangePlayMode,
  onChangeBattleSubMode,
  onStart,
  onOpenInviteCard,
}: StartOverlayProps) {
  const theme = THEMES[config.themeId];
  const diff = DIFFICULTIES[config.difficultyId];
  const activeColors = getActiveColors(config.themeId, config.difficultyId);
  const availableRecipes = getAvailableRecipes(config.themeId, config.difficultyId);

  return (
    <div className="start-screen">
      <div className="start-scroll-body">
        <div className="start-header">
          <div className="start-header-row">
            <span className="title-badge">스냅팝 90 · 셰프 에디션</span>
            {fullscreenSupported && (
              <button
                type="button"
                className="fs-pill-btn"
                onClick={onToggleFullscreen}
                title={fullscreenActive ? '전체화면 해제' : '전체화면 켜기'}
              >
                {fullscreenActive ? '🗗 축소' : '⛶ 전체화면'}
              </button>
            )}
            {isInvited && config.seed && (
              <span className="invite-seed-badge">⚔️ 시드 #{config.seed}</span>
            )}
          </div>
          <h1 className="game-title">스냅팝 90</h1>
        </div>

        {/* 1. 테마 + 선택사항 같은 줄 */}
        <div className="lobby-inline-row">
          <span className="lobby-inline-label">테마</span>
          <div className="lobby-pill-row lobby-grid-4">
            {THEME_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`lobby-pill${config.themeId === t.id ? ' active' : ''}`}
                onClick={() => onChangeTheme(t.id)}
              >
                <span className="pill-emoji">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
            <button
              type="button"
              className="lobby-pill disabled"
              disabled
              title="추후 업데이트 예정"
            >
              <span className="pill-emoji">◐</span>
              <span>자석</span>
            </button>
          </div>
        </div>

        {/* 2. 식성 + 선택사항 같은 줄 */}
        <div className="lobby-inline-group">
          <div className="lobby-inline-row">
            <span className="lobby-inline-label">식성</span>
            <div className="lobby-pill-row lobby-grid-4">
              {DIFFICULTY_LIST.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`lobby-pill diff-${d.id}${config.difficultyId === d.id ? ' active' : ''}`}
                  onClick={() => onChangeDifficulty(d.id)}
                >
                  <span className="pill-emoji">{d.icon}</span>
                  <span>{d.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="lobby-inline-meta">{diff.description}</div>
        </div>

        {/* 3. 방식 + 선택사항 같은 줄 */}
        <div className="lobby-inline-group">
          <div className="lobby-inline-row">
            <span className="lobby-inline-label">방식</span>
            <div className="lobby-pill-row lobby-grid-2">
              <button
                type="button"
                className={`lobby-pill lobby-pill-mode${config.playMode === 'solo' ? ' active' : ''}`}
                onClick={() => onChangePlayMode('solo')}
              >
                <span className="pill-emoji">🧘</span>
                <span>혼자 연습</span>
              </button>
              <button
                type="button"
                className={`lobby-pill lobby-pill-mode${config.playMode === 'battle' ? ' active battle' : ''}`}
                onClick={() => onChangePlayMode('battle')}
              >
                <span className="pill-emoji">🏆</span>
                <span>대결 게임</span>
              </button>
            </div>
          </div>

          {config.playMode === 'battle' && (
            <div className="lobby-inline-row lobby-submode-inline">
              <span className="lobby-inline-label lobby-sub-arrow">➔</span>
              <div className="lobby-pill-row lobby-grid-4">
                {BATTLE_SUB_MODES.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    className={`lobby-sub-pill${config.battleSubMode === sub.id ? ' active' : ''}`}
                    onClick={() => onChangeBattleSubMode(sub.id)}
                  >
                    {sub.icon} {SHORT_BATTLE_LABELS[sub.id]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 4. 선택된 테마 & 난도의 요리 레시피 도감 */}
        <section className="recipe-book" aria-label="요리 레시피 메뉴판">
          <div className="recipe-book-header">
            <span className="recipe-book-title">
              {theme.icon} {theme.label} 레시피 ({availableRecipes.length}종)
            </span>
            <span className="recipe-book-sub">완성 시 +50% 보너스</span>
          </div>

          <div className="ingredient-legend">
            {activeColors.map((col) => (
              <span key={col.id} className="legend-pill" style={{ borderColor: col.fill }}>
                <span className="recipe-dot" style={{ backgroundColor: col.fill }} />
                {col.name}
              </span>
            ))}
          </div>

          <div className="recipe-book-list">
            {availableRecipes.map((recipe) => (
              <div key={recipe.id} className="recipe-book-row">
                <div className="recipe-book-dish">
                  <span className="recipe-book-icon">{recipe.icon}</span>
                  <span className="recipe-book-name">{recipe.name}</span>
                  <span className="recipe-book-pts">+{recipe.bonusScore.toLocaleString()}</span>
                </div>
                <div className="recipe-book-combo">
                  {recipe.requirements.map((req, idx) => {
                    const col = theme.colors[req.colorId] ?? theme.colors[0];
                    return (
                      <span key={req.colorId} className="combo-part">
                        {idx > 0 && <span className="combo-plus">+</span>}
                        <span className="combo-pill" style={{ borderColor: col.fill }}>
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
      </div>

      {/* 하단 고정 대형 액션 버튼 */}
      <div className="start-footer">
        <div className={`cta-row${config.playMode === 'battle' ? ' dual' : ''}`}>
          <button type="button" className="btn-primary btn-cta-main" onClick={onStart}>
            🔥 요리 시작하기
          </button>
          {config.playMode === 'battle' && (
            <button type="button" className="btn-kakao" onClick={onOpenInviteCard}>
              📩 카톡 초청장
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
