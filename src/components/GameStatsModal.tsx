import { useEffect, useMemo, useRef, useState } from 'react';
import { DIFFICULTIES, THEMES } from '../game/themes';
import {
  fetchAdminGameStats,
  fetchPlayerAccessDetail,
  type AdminPlayerAccessDetail,
  type AdminPlayerSummary,
  type AdminStatsPayload,
  type StatsGameKind,
  type StatsPeriod,
} from '../lib/supabase';

interface GameStatsModalProps {
  onClose: () => void;
}

type StatsTab = 'period' | 'users' | 'userDetail';
type UserSortKey = 'recent' | 'best' | 'games';

const GAME_OPTIONS: readonly { id: StatsGameKind; label: string; icon: string }[] = [
  { id: 'pac-baby', label: 'pac-baby', icon: '👾' },
  { id: 'chef-pop', label: 'chef-pop', icon: '🍳' },
  { id: 'chef-drop', label: 'chef-drop', icon: '💧' },
];

const PERIOD_OPTIONS: readonly { id: StatsPeriod; label: string }[] = [
  { id: 'today', label: '오늘' },
  { id: '7d', label: '7일' },
  { id: '30d', label: '30일' },
  { id: 'all', label: '전체' },
];

function formatDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

export function GameStatsModal({ onClose }: GameStatsModalProps) {
  const hasPointerDownInsideRef = useRef(false);
  const armClose = () => {
    hasPointerDownInsideRef.current = true;
  };
  const safeClose = () => {
    // 3초 롱프레스 직후 손가락/마우스를 뗄 때 발생하는 click 이벤트로 즉시 닫히는 현상 원천 차단
    if (!hasPointerDownInsideRef.current) return;
    onClose();
  };

  const [gameKind, setGameKind] = useState<StatsGameKind>('chef-pop');
  const [period, setPeriod] = useState<StatsPeriod>('7d');
  const [tab, setTab] = useState<StatsTab>('period');
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [userQuery, setUserQuery] = useState('');
  const [userSort, setUserSort] = useState<UserSortKey>('recent');
  const [selectedUser, setSelectedUser] = useState<AdminPlayerSummary | null>(null);
  const [userDetail, setUserDetail] = useState<AdminPlayerAccessDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSelectedUser(null);
    setUserDetail(null);
    void fetchAdminGameStats(gameKind, period).then((data) => {
      if (cancelled) return;
      setStats(data);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [gameKind, period]);

  const handleSelectUser = (user: AdminPlayerSummary) => {
    setSelectedUser(user);
    setTab('userDetail');
    setDetailLoading(true);
    void fetchPlayerAccessDetail(gameKind, user.playerId).then((detail) => {
      setUserDetail(detail);
      setDetailLoading(false);
    });
  };

  const filteredUsers = useMemo(() => {
    const list = stats?.players ?? [];
    const q = userQuery.trim().toLowerCase();
    const filtered = q
      ? list.filter(
          (p) => p.nickname.toLowerCase().includes(q) || p.playerId.toLowerCase().includes(q),
        )
      : list;
    return [...filtered].sort((a, b) => {
      if (userSort === 'best') return b.bestScore - a.bestScore;
      if (userSort === 'games') return b.totalGames - a.totalGames;
      return a.lastPlayedAt < b.lastPlayedAt ? 1 : -1;
    });
  }, [stats?.players, userQuery, userSort]);

  const abandonRate =
    stats && stats.battleStartedAttempts > 0
      ? Math.round((stats.battleAbandonedAttempts / stats.battleStartedAttempts) * 1000) / 10
      : 0;

  return (
    <div
      className="kakao-modal-backdrop"
      onPointerDown={armClose}
      onClick={safeClose}
    >
      <div className="kakao-modal-sheet stats-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="kakao-modal-top">
          <span className="kakao-modal-title">📊 게임 통계 · 강종/접속 현황</span>
          <button
            type="button"
            className="kakao-close-btn"
            onPointerDown={armClose}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') armClose();
            }}
            onClick={safeClose}
            aria-label="닫기"
          >
            ✕
          </button>
        </div>

        {/* 1. 게임 종류 선택 */}
        <div className="lb-filter-row lb-grid-3">
          {GAME_OPTIONS.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`lb-filter-btn${gameKind === g.id ? ' active' : ''}`}
              onClick={() => setGameKind(g.id)}
            >
              {g.icon} {g.label}
            </button>
          ))}
        </div>

        {/* 2. 조회 기간 & 뷰 탭 */}
        <div className="lb-filter-row lb-grid-4">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`lb-filter-btn${period === p.id ? ' active' : ''}`}
              onClick={() => setPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="stats-tab-row">
          <button
            type="button"
            className={`stats-tab-btn${tab === 'period' ? ' active' : ''}`}
            onClick={() => setTab('period')}
          >
            📈 기간별 현황·통계
          </button>
          <button
            type="button"
            className={`stats-tab-btn${tab === 'users' ? ' active' : ''}`}
            onClick={() => setTab('users')}
          >
            👥 유저 현황 ({stats?.players.length ?? 0})
          </button>
          {selectedUser && (
            <button
              type="button"
              className={`stats-tab-btn${tab === 'userDetail' ? ' active' : ''}`}
              onClick={() => setTab('userDetail')}
            >
              🔎 {selectedUser.nickname}
            </button>
          )}
        </div>

        <div className="stats-body">
          {loading ? (
            <div className="rank-empty">통계 데이터를 불러오는 중...</div>
          ) : !stats ? (
            <div className="rank-empty">데이터를 불러올 수 없습니다.</div>
          ) : !stats.supported ? (
            <div className="stats-notice-box">
              <strong>⚠️ {gameKind} 연동 안내</strong>
              <p>{stats.notice}</p>
            </div>
          ) : tab === 'period' ? (
            <div className="stats-section-stack">
              {stats.notice && <div className="stats-notice-inline">{stats.notice}</div>}

              {/* 핵심 KPI (강종/이탈 포함) */}
              <div className="stats-kpi-grid">
                <div className="stats-kpi-card">
                  <span className="stats-kpi-k">총 판수 / 유저</span>
                  <strong className="stats-kpi-v">
                    {stats.totalGames}판 · {stats.uniqueUsers}명
                  </strong>
                </div>
                <div className="stats-kpi-card">
                  <span className="stats-kpi-k">평균 / 최고점</span>
                  <strong className="stats-kpi-v">
                    {stats.avgScore.toLocaleString()} / {stats.maxScore.toLocaleString()}
                  </strong>
                </div>
                <div className="stats-kpi-card">
                  <span className="stats-kpi-k">평균 생존 · 솔로/대결</span>
                  <strong className="stats-kpi-v">
                    {stats.avgSeconds}초 · {stats.soloGames}:{stats.battleGames}
                  </strong>
                </div>
                <div className="stats-kpi-card warn">
                  <span className="stats-kpi-k">대결 강종/미제출</span>
                  <strong className="stats-kpi-v">
                    {stats.battleAbandonedAttempts}/{stats.battleStartedAttempts} ({abandonRate}%)
                  </strong>
                </div>
              </div>

              {/* 종료 사유 요약 */}
              <div className="stats-sub-card">
                <div className="stats-sub-title">종료 유형 (데드라인 / 시간종료 / 기타)</div>
                <div className="stats-reason-row">
                  <span>💥 데드라인: {stats.deadlineEnds}건</span>
                  <span>⏰ 시간종료: {stats.timeEnds}건</span>
                  <span>🚪 기타: {stats.otherEnds}건</span>
                </div>
              </div>

              {/* 일별 접속/플레이 추이 */}
              <div className="stats-sub-card">
                <div className="stats-sub-title">📅 일별 접속 현황 (KST)</div>
                {stats.daily.length === 0 ? (
                  <div className="stats-empty-mini">해당 기간 기록이 없습니다.</div>
                ) : (
                  <div className="stats-table-wrap">
                    <table className="stats-table">
                      <thead>
                        <tr>
                          <th>날짜</th>
                          <th>판수</th>
                          <th>DAU</th>
                          <th>솔로/대결</th>
                          <th>평균점</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.daily.map((d) => (
                          <tr key={d.date}>
                            <td>{d.date.slice(5)}</td>
                            <td>{d.games}</td>
                            <td>{d.uniqueUsers}</td>
                            <td>
                              {d.soloGames}/{d.battleGames}
                            </td>
                            <td>{d.avgScore.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 테마 · 난이도별 밸런스 */}
              <div className="stats-sub-card">
                <div className="stats-sub-title">🍳 테마 · 난이도별 밸런스</div>
                {stats.byThemeDiff.length === 0 ? (
                  <div className="stats-empty-mini">해당 기간 기록이 없습니다.</div>
                ) : (
                  <div className="stats-table-wrap">
                    <table className="stats-table">
                      <thead>
                        <tr>
                          <th>테마/식성</th>
                          <th>판수</th>
                          <th>평균/중앙</th>
                          <th>평균초</th>
                          <th>데드%</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.byThemeDiff.map((row) => {
                          const t = THEMES[row.themeId];
                          const df = DIFFICULTIES[row.difficultyId];
                          return (
                            <tr key={`${row.themeId}:${row.difficultyId}`}>
                              <td>
                                {t?.icon} {df?.icon} {df?.label}
                              </td>
                              <td>{row.games}</td>
                              <td>
                                {row.avgScore.toLocaleString()} / {row.medianScore.toLocaleString()}
                              </td>
                              <td>{row.avgSeconds}s</td>
                              <td>{row.deadlineRate}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'users' ? (
            <div className="stats-section-stack">
              <div className="stats-user-toolbar">
                <input
                  type="text"
                  className="stats-search-input"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="닉네임 또는 ID 검색..."
                />
                <select
                  className="stats-sort-select"
                  value={userSort}
                  onChange={(e) => setUserSort(e.target.value as UserSortKey)}
                >
                  <option value="recent">최근 접속순</option>
                  <option value="best">최고점순</option>
                  <option value="games">총 판수순</option>
                </select>
              </div>

              <div className="stats-user-hint">유저를 클릭하면 해당 유저의 접속·플레이 현황으로 연결됩니다.</div>

              <div className="stats-user-list">
                {filteredUsers.map((u) => (
                  <button
                    key={u.playerId}
                    type="button"
                    className="stats-user-row"
                    onClick={() => handleSelectUser(u)}
                  >
                    <div className="stats-user-main">
                      <strong>{u.nickname}</strong>
                      <span>
                        최근 {formatDateTime(u.lastPlayedAt)} · {u.totalGames}판 · 🍳{u.totalRecipes}
                      </span>
                    </div>
                    <span className="stats-user-score">{u.bestScore.toLocaleString()}</span>
                  </button>
                ))}
                {filteredUsers.length === 0 && (
                  <div className="stats-empty-mini">조건에 맞는 유저가 없습니다.</div>
                )}
              </div>
            </div>
          ) : (
            <div className="stats-section-stack">
              <button
                type="button"
                className="stats-back-btn"
                onClick={() => setTab('users')}
              >
                ← 유저 목록으로
              </button>

              {detailLoading || !userDetail ? (
                <div className="rank-empty">유저 접속 현황을 불러오는 중...</div>
              ) : (
                <>
                  <div className="stats-kpi-grid">
                    <div className="stats-kpi-card">
                      <span className="stats-kpi-k">닉네임 / 최고점</span>
                      <strong className="stats-kpi-v">
                        {userDetail.player?.nickname ?? selectedUser?.nickname} ·{' '}
                        {(userDetail.player?.bestScore ?? 0).toLocaleString()}
                      </strong>
                    </div>
                    <div className="stats-kpi-card">
                      <span className="stats-kpi-k">가입 / 최근 접속</span>
                      <strong className="stats-kpi-v">
                        {formatDateTime(userDetail.player?.createdAt ?? '')} /{' '}
                        {formatDateTime(userDetail.player?.lastPlayedAt ?? '')}
                      </strong>
                    </div>
                    <div className="stats-kpi-card">
                      <span className="stats-kpi-k">평균점 / 평균초</span>
                      <strong className="stats-kpi-v">
                        {userDetail.avgScore.toLocaleString()} · {userDetail.avgSeconds}s
                      </strong>
                    </div>
                    <div className="stats-kpi-card warn">
                      <span className="stats-kpi-k">대결 강종/미제출</span>
                      <strong className="stats-kpi-v">
                        {userDetail.battleAbandoned}/{userDetail.battleStarted}건
                      </strong>
                    </div>
                  </div>

                  <div className="stats-sub-card">
                    <div className="stats-sub-title">
                      🕒 최근 접속 · 플레이 기록 ({userDetail.records.length}건)
                    </div>
                    {userDetail.records.length === 0 ? (
                      <div className="stats-empty-mini">플레이 기록이 없습니다.</div>
                    ) : (
                      <div className="stats-table-wrap">
                        <table className="stats-table">
                          <thead>
                            <tr>
                              <th>일시</th>
                              <th>테마/식성</th>
                              <th>점수</th>
                              <th>시간</th>
                              <th>종료</th>
                            </tr>
                          </thead>
                          <tbody>
                            {userDetail.records.map((r) => {
                              const t = THEMES[r.themeId];
                              const df = DIFFICULTIES[r.difficultyId];
                              return (
                                <tr key={r.id}>
                                  <td>{formatDateTime(r.createdAt)}</td>
                                  <td>
                                    {t?.icon} {df?.icon}
                                    {r.playMode === 'battle' ? '⚔️' : ''}
                                  </td>
                                  <td>{r.score.toLocaleString()}</td>
                                  <td>{r.playedSeconds}s</td>
                                  <td>{r.endReason || '-'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn-secondary btn-lb-close"
          onPointerDown={armClose}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') armClose();
          }}
          onClick={safeClose}
        >
          통계 닫기
        </button>
      </div>
    </div>
  );
}
