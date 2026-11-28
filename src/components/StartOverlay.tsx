import { useEffect, useState } from 'react';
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
import {
  fetchLeaderboard,
  fetchPlayerRecentRecords,
  fetchPlayerRecipeCollection,
  fetchSeedRanking,
  isSupabaseConfigured,
  type GameRecordRow,
  type LeaderboardEntry,
} from '../lib/supabase';

interface StartOverlayProps {
  config: GameConfig;
  isInvited: boolean;
  playerId: string;
  nickname: string;
  dataRefreshKey: number;
  fullscreenActive: boolean;
  fullscreenSupported: boolean;
  onChangeNickname: (nextName: string) => void;
  onCommitNickname: (nextName: string) => void;
  onToggleFullscreen: () => void;
  onChangeTheme: (themeId: ThemeId) => void;
  onChangeDifficulty: (difficultyId: DifficultyId) => void;
  onChangePlayMode: (playMode: PlayMode) => void;
  onChangeBattleSubMode: (subMode: BattleSubMode) => void;
  onStart: () => void;
  onOpenInviteCard: () => void;
}

type LobbyPanelTab = 'recipes' | 'ranking' | 'history';

const SHORT_BATTLE_LABELS: Record<BattleSubMode, string> = {
  '1v1': '개인전',
  '2v2': '2:2',
  '3v3': '3:3',
  coop: '협동전',
};

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}/${day} ${hh}:${mm}`;
}

export function StartOverlay({
  config,
  isInvited,
  playerId,
  nickname,
  dataRefreshKey,
  fullscreenActive,
  fullscreenSupported,
  onChangeNickname,
  onCommitNickname,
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

  const [activeTab, setActiveTab] = useState<LobbyPanelTab>('recipes');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [seedRanking, setSeedRanking] = useState<LeaderboardEntry[]>([]);
  const [recentRecords, setRecentRecords] = useState<GameRecordRow[]>([]);
  const [recipeCounts, setRecipeCounts] = useState<Record<string, number>>({});
  const [loadingTab, setLoadingTab] = useState(false);

  // 현재 테마 레시피 도감 완성 횟수 불러오기
  useEffect(() => {
    let cancelled = false;
    void fetchPlayerRecipeCollection(playerId, config.themeId).then((counts) => {
      if (!cancelled) setRecipeCounts(counts);
    });
    return () => {
      cancelled = true;
    };
  }, [playerId, config.themeId, dataRefreshKey]);

  // 탭 전환 또는 테마/난도 변경 시 랭킹 / 내 기록 조회
  useEffect(() => {
    if (activeTab === 'recipes') return;
    let cancelled = false;
    setLoadingTab(true);

    if (activeTab === 'ranking') {
      const promises: [Promise<LeaderboardEntry[]>, Promise<LeaderboardEntry[]>] = [
        fetchLeaderboard(config.themeId, config.difficultyId, 10),
        config.seed ? fetchSeedRanking(config.seed, 10) : Promise.resolve([]),
      ];
      void Promise.all(promises).then(([board, seedBoard]) => {
        if (cancelled) return;
        setLeaderboard(board);
        setSeedRanking(seedBoard);
        setLoadingTab(false);
      });
    } else {
      void fetchPlayerRecentRecords(playerId, 15).then((rows) => {
        if (cancelled) return;
        setRecentRecords(rows);
        setLoadingTab(false);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [activeTab, config.themeId, config.difficultyId, config.seed, playerId, dataRefreshKey]);

  const unlockedCount = availableRecipes.filter((r) => (recipeCounts[r.id] ?? 0) > 0).length;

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

        {/* 0. 셰프 닉네임 1줄 입력 */}
        <div className="lobby-inline-row">
          <span className="lobby-inline-label">셰프</span>
          <div className="nickname-row-box">
            <input
              type="text"
              className="nickname-input"
              value={nickname}
              maxLength={16}
              placeholder="닉네임 입력 (최대 16자)"
              aria-label="셰프 닉네임"
              onChange={(e) => onChangeNickname(e.target.value)}
              onBlur={(e) => onCommitNickname(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
            />
            <span
              className={`db-status-chip ${isSupabaseConfigured ? 'online' : 'local'}`}
              title={isSupabaseConfigured ? 'Supabase chef_pop 스키마 연동됨' : '로컬 기록 모드'}
            >
              {isSupabaseConfigured ? '☁️ DB' : '💾 로컬'}
            </span>
          </div>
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

        {/* 4. 하단 카드: 레시피 도감 / 랭킹 / 내 기록 탭 */}
        <section className="recipe-book" aria-label="레시피 및 랭킹">
          <div className="lobby-card-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'recipes'}
              className={`lobby-card-tab${activeTab === 'recipes' ? ' active' : ''}`}
              onClick={() => setActiveTab('recipes')}
            >
              📖 레시피 ({unlockedCount}/{availableRecipes.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ranking'}
              className={`lobby-card-tab${activeTab === 'ranking' ? ' active' : ''}`}
              onClick={() => setActiveTab('ranking')}
            >
              🏆 랭킹
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              className={`lobby-card-tab${activeTab === 'history' ? ' active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              📜 내 기록
            </button>
          </div>

          {activeTab === 'recipes' && (
            <>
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
                {availableRecipes.map((recipe) => {
                  const doneCount = recipeCounts[recipe.id] ?? 0;
                  return (
                    <div
                      key={recipe.id}
                      className={`recipe-book-row${doneCount > 0 ? ' collected' : ''}`}
                    >
                      <div className="recipe-book-dish">
                        <span className="recipe-book-icon">{recipe.icon}</span>
                        <span className="recipe-book-name">{recipe.name}</span>
                        {doneCount > 0 && (
                          <span className="recipe-done-badge">✅ {doneCount}회</span>
                        )}
                        <span className="recipe-book-pts">
                          +{recipe.bonusScore.toLocaleString()}
                        </span>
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
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'ranking' && (
            <div className="rank-panel">
              {config.seed && seedRanking.length > 0 && (
                <div className="rank-block">
                  <div className="rank-block-title">⚔️ 시드 #{config.seed} 대결 순위</div>
                  <div className="rank-list">
                    {seedRanking.map((entry) => (
                      <div
                        key={`seed-${entry.playerId}`}
                        className={`rank-row${entry.playerId === playerId ? ' is-me' : ''}`}
                      >
                        <span className={`rank-no rank-${entry.rankNo}`}>
                          {entry.rankNo === 1
                            ? '🥇'
                            : entry.rankNo === 2
                              ? '🥈'
                              : entry.rankNo === 3
                                ? '🥉'
                                : `${entry.rankNo}위`}
                        </span>
                        <span className="rank-name">
                          {entry.nickname}
                          {entry.playerId === playerId ? ' (나)' : ''}
                        </span>
                        <span className="rank-meta">{theme.vesselIcon}{entry.recipesCompleted}</span>
                        <span className="rank-score">{entry.score.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rank-block">
                <div className="rank-block-title">
                  {theme.icon} {theme.label} · {diff.icon} {diff.label} TOP 10
                </div>

                {!isSupabaseConfigured ? (
                  <div className="rank-empty">
                    Supabase(`chef_pop`) 연동 키가 등록되면 실시간 전체 랭킹이 표시됩니다.
                  </div>
                ) : loadingTab ? (
                  <div className="rank-empty">랭킹 불러오는 중...</div>
                ) : leaderboard.length === 0 ? (
                  <div className="rank-empty">
                    아직 등록된 기록이 없습니다. 첫 1등 주인공이 되어 보세요!
                  </div>
                ) : (
                  <div className="rank-list">
                    {leaderboard.map((entry) => (
                      <div
                        key={entry.playerId}
                        className={`rank-row${entry.playerId === playerId ? ' is-me' : ''}`}
                      >
                        <span className={`rank-no rank-${entry.rankNo}`}>
                          {entry.rankNo === 1
                            ? '🥇'
                            : entry.rankNo === 2
                              ? '🥈'
                              : entry.rankNo === 3
                                ? '🥉'
                                : `${entry.rankNo}위`}
                        </span>
                        <span className="rank-name">
                          {entry.nickname}
                          {entry.playerId === playerId ? ' (나)' : ''}
                        </span>
                        <span className="rank-meta">
                          {theme.vesselIcon}
                          {entry.recipesCompleted} · {entry.maxCombo}C
                        </span>
                        <span className="rank-score">{entry.score.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="rank-panel">
              <div className="rank-block-title">
                📜 {nickname || '내'} 최근 플레이 기록
              </div>
              {loadingTab ? (
                <div className="rank-empty">기록 불러오는 중...</div>
              ) : recentRecords.length === 0 ? (
                <div className="rank-empty">
                  아직 플레이 기록이 없습니다. 첫 요리를 시작해 보세요!
                </div>
              ) : (
                <div className="rank-list">
                  {recentRecords.map((rec) => {
                    const recTheme = THEMES[rec.themeId];
                    const recDiff = DIFFICULTIES[rec.difficultyId];
                    return (
                      <div key={rec.id} className="history-row">
                        <div className="history-left">
                          <span className="history-tags">
                            {recTheme?.icon} {recTheme?.label} · {recDiff?.icon} {recDiff?.label}
                            {rec.playMode === 'battle' ? ` · ⚔️#${rec.seed}` : ''}
                          </span>
                          <span className="history-sub">
                            {recTheme?.vesselIcon} {rec.recipesCompleted}요리 · 최대 {rec.maxCombo}콤보 ·{' '}
                            {formatShortDate(rec.createdAt)}
                          </span>
                        </div>
                        <span className="rank-score">{rec.score.toLocaleString()}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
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
