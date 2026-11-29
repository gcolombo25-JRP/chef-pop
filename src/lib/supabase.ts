import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BattleDurationMinutes,
  BattleMaxAttempts,
  BattleRules,
  BattleScoringMode,
  BattleSubMode,
  BattleTeam,
  DifficultyId,
  EndSummary,
  GameConfig,
  PlayMode,
  ThemeId,
} from '../game/types';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const PLAYER_ID_KEY = 'chef_pop_player_id';
const NICKNAME_KEY = 'chef_pop_nickname';
const LOCAL_HISTORY_KEY = 'chef_pop_local_history';
const LOCAL_COLLECTION_KEY = 'chef_pop_local_collection';
const LOCAL_ROOM_ATTEMPTS_KEY = 'chef_pop_local_room_attempts';

const CHEF_POP_SCHEMA = 'chef_pop';

let cachedClient: SupabaseClient<any, typeof CHEF_POP_SCHEMA> | null = null;

function getClient(): SupabaseClient<any, typeof CHEF_POP_SCHEMA> | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      db: { schema: CHEF_POP_SCHEMA },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

export interface PlayerProfile {
  id: string;
  nickname: string;
}

export interface LeaderboardEntry {
  rankNo: number;
  playerId: string;
  nickname: string;
  score: number;
  recipesCompleted: number;
  maxCombo: number;
  createdAt: string;
}

export interface GameRecordRow {
  id: number;
  themeId: ThemeId;
  difficultyId: DifficultyId;
  playMode: PlayMode;
  battleSubMode: BattleSubMode;
  roomCode?: string | null;
  seed: number;
  score: number;
  recipesCompleted: number;
  maxCombo: number;
  playedSeconds: number;
  endReason: string;
  createdAt: string;
}

export interface BattleRoomInfo {
  roomCode: string;
  seed: number;
  themeId: ThemeId;
  difficultyId: DifficultyId;
  battleSubMode: BattleSubMode;
  maxAttempts: BattleMaxAttempts;
  scoringMode: BattleScoringMode;
  durationMinutes: BattleDurationMinutes;
  hostNickname: string;
  status: 'open' | 'closed';
  isExpired: boolean;
  startsAt: string;
  expiresAt: string;
  detailsPrunedAt: string | null;
}

export interface BattleRoomPlayerEntry {
  rankNo: number;
  playerId: string;
  nickname: string;
  team: BattleTeam | null;
  countedScore: number;
  bestScore: number;
  avgScore: number;
  lastScore: number;
  attemptsUsed: number;
  attemptsCompleted: number;
  recipesCompleted: number;
  maxCombo: number;
  lastSubmittedAt: string | null;
}

export interface BattleTeamSummary {
  capacity: number;
  red: { count: number; sumScore: number; avgScore: number };
  blue: { count: number; sumScore: number; avgScore: number };
  winner: 'red' | 'blue' | 'draw' | 'pending';
}

export interface BattleCoopSummary {
  totalScore: number;
  totalRecipes: number;
  participantCount: number;
  tier: string;
  nextTarget: number;
}

export interface BattleRoomScoreboard {
  room: BattleRoomInfo;
  players: BattleRoomPlayerEntry[];
  teams: BattleTeamSummary | null;
  coop: BattleCoopSummary | null;
}

export interface StartAttemptResult {
  ok: boolean;
  attemptId: number | null;
  attemptNo: number;
  maxAttempts: BattleMaxAttempts;
  remainingAfter: number;
  assignedTeam: BattleTeam | null;
  expiresAt: string | null;
  rejectReason: string | null;
}

export interface SubmitRecordResult {
  synced: boolean;
  recordId: number | null;
  playerBestScore: number | null;
  boardRank: number | null;
  seedRank: number | null;
  seedTotalPlayers: number | null;
  roomAccepted: boolean;
  roomRejectReason: string | null;
  roomCountedScore: number | null;
  roomRank: number | null;
  roomTotalPlayers: number | null;
  errorMessage?: string;
}

export function describeRejectReason(reason: string | null | undefined): string {
  switch (reason) {
    case 'ROOM_EXPIRED':
      return '⏰ 이 대결방은 마감 시간이 지나 결과만 열람할 수 있습니다.';
    case 'ATTEMPTS_EXHAUSTED':
      return '🚫 이 대결방의 허용 도전 횟수를 모두 사용했습니다.';
    case 'TEAM_FULL':
      return '⚔️ 선택한 팀의 정원이 가득 찼습니다. 반대 팀을 선택해 주세요.';
    case 'ROOM_NOT_FOUND':
      return '⚠️ 대결방 정보를 찾을 수 없습니다.';
    default:
      return '⚠️ 대결방 입장에 실패했습니다.';
  }
}

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function sanitizeNickname(raw: string): string {
  const trimmed = raw.trim().slice(0, 16);
  return trimmed.length > 0 ? trimmed : '익명 셰프';
}

export function getOrCreatePlayerProfile(): PlayerProfile {
  try {
    let id = window.localStorage.getItem(PLAYER_ID_KEY);
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
      id = generateUuidV4();
      window.localStorage.setItem(PLAYER_ID_KEY, id);
    }
    let nickname = window.localStorage.getItem(NICKNAME_KEY);
    if (!nickname || !nickname.trim()) {
      const suffix = id.slice(0, 4).toUpperCase();
      nickname = `셰프_${suffix}`;
      window.localStorage.setItem(NICKNAME_KEY, nickname);
    }
    return { id, nickname: sanitizeNickname(nickname) };
  } catch {
    return { id: generateUuidV4(), nickname: '익명 셰프' };
  }
}

export function saveNicknameLocally(nickname: string): string {
  const clean = sanitizeNickname(nickname);
  try {
    window.localStorage.setItem(NICKNAME_KEY, clean);
  } catch {
    // ignore storage errors
  }
  return clean;
}

// 오프라인/로컬 폴백 시에도 방별 도전 횟수 제한을 동일하게 적용하기 위한 로컬 카운터
function getLocalRoomAttempts(roomCode: string): number {
  try {
    const raw = window.localStorage.getItem(LOCAL_ROOM_ATTEMPTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    return map[roomCode] ?? 0;
  } catch {
    return 0;
  }
}

function incrementLocalRoomAttempts(roomCode: string): number {
  try {
    const raw = window.localStorage.getItem(LOCAL_ROOM_ATTEMPTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const next = (map[roomCode] ?? 0) + 1;
    map[roomCode] = next;
    window.localStorage.setItem(LOCAL_ROOM_ATTEMPTS_KEY, JSON.stringify(map));
    return next;
  } catch {
    return 1;
  }
}

function saveLocalHistory(summary: EndSummary, roomCode?: string): void {
  try {
    const raw = window.localStorage.getItem(LOCAL_HISTORY_KEY);
    const list: GameRecordRow[] = raw ? (JSON.parse(raw) as GameRecordRow[]) : [];
    const next: GameRecordRow = {
      id: Date.now(),
      themeId: summary.themeId,
      difficultyId: summary.difficultyId,
      playMode: summary.playMode,
      battleSubMode: summary.battleSubMode,
      roomCode: roomCode ?? null,
      seed: summary.seed,
      score: summary.finalScore,
      recipesCompleted: summary.stats.recipesCompleted,
      maxCombo: summary.stats.maxCombo,
      playedSeconds: summary.playedSeconds,
      endReason: summary.reason,
      createdAt: new Date().toISOString(),
    };
    const merged = [next, ...list].slice(0, 20);
    window.localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalHistory(): GameRecordRow[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GameRecordRow[]) : [];
  } catch {
    return [];
  }
}

function saveLocalRecipeCollection(themeId: ThemeId, recipeIds: readonly string[]): void {
  if (recipeIds.length === 0) return;
  try {
    const raw = window.localStorage.getItem(LOCAL_COLLECTION_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    for (const recipeId of recipeIds) {
      const key = `${themeId}:${recipeId}`;
      map[key] = (map[key] ?? 0) + 1;
    }
    window.localStorage.setItem(LOCAL_COLLECTION_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalRecipeCollection(themeId: ThemeId): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(LOCAL_COLLECTION_KEY);
    if (!raw) return {};
    const map = JSON.parse(raw) as Record<string, number>;
    const prefix = `${themeId}:`;
    const result: Record<string, number> = {};
    for (const [k, v] of Object.entries(map)) {
      if (k.startsWith(prefix)) {
        result[k.slice(prefix.length)] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export interface NicknameSyncResult {
  ok: boolean;
  nickname: string;
  duplicate?: boolean;
  message?: string;
}

export async function syncPlayerNickname(profile: PlayerProfile): Promise<NicknameSyncResult> {
  const clean = sanitizeNickname(profile.nickname);
  const client = getClient();
  if (!client) {
    return { ok: true, nickname: clean };
  }
  try {
    const { data, error } = await client.rpc('upsert_player', {
      p_player_id: profile.id,
      p_nickname: clean,
    });
    if (error) {
      return { ok: false, nickname: clean, message: '닉네임 저장 중 오류가 발생했습니다.' };
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row && row.ok === false && row.reason === 'DUPLICATE_NICKNAME') {
      return {
        ok: false,
        duplicate: true,
        nickname: row.nickname ? String(row.nickname) : clean,
        message: '이미 사용 중인 닉네임입니다. 다른 이름을 입력해 주세요.',
      };
    }
    return {
      ok: true,
      nickname: row?.nickname ? String(row.nickname) : clean,
    };
  } catch {
    return { ok: false, nickname: clean, message: '네트워크 오류로 저장하지 못했습니다.' };
  }
}

export async function createBattleRoom(
  profile: PlayerProfile,
  config: GameConfig,
  roomCode: string,
  seed: number,
): Promise<BattleRoomInfo | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const { data, error } = await client.rpc('create_battle_room', {
      p_room_code: roomCode,
      p_seed: seed,
      p_theme_id: config.themeId,
      p_difficulty_id: config.difficultyId,
      p_battle_sub_mode: config.battleSubMode,
      p_max_attempts: config.battleRules.maxAttempts,
      p_scoring_mode: config.battleRules.scoringMode,
      p_duration_minutes: config.battleRules.durationMinutes,
      p_host_player_id: profile.id,
      p_host_nickname: sanitizeNickname(profile.nickname),
    });
    if (error || !data) return null;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    const expiresAt = String(row.expires_at);
    return {
      roomCode: String(row.room_code),
      seed: Number(row.seed),
      themeId: row.theme_id as ThemeId,
      difficultyId: row.difficulty_id as DifficultyId,
      battleSubMode: row.battle_sub_mode as BattleSubMode,
      maxAttempts: Number(row.max_attempts) as BattleMaxAttempts,
      scoringMode: row.scoring_mode as BattleScoringMode,
      durationMinutes: Number(row.duration_minutes) as BattleDurationMinutes,
      hostNickname: String(row.host_nickname ?? '방장'),
      status: row.status === 'closed' ? 'closed' : 'open',
      isExpired: row.status === 'closed' || new Date(expiresAt).getTime() <= Date.now(),
      startsAt: String(row.starts_at),
      expiresAt,
      detailsPrunedAt: row.details_pruned_at ? String(row.details_pruned_at) : null,
    };
  } catch {
    return null;
  }
}

export async function fetchBattleRoomScoreboard(
  roomCode: string,
): Promise<BattleRoomScoreboard | null> {
  const client = getClient();
  if (!client || !roomCode) return null;

  try {
    const { data, error } = await client.rpc('get_battle_room_scoreboard', {
      p_room_code: roomCode,
    });
    if (error || !data) return null;
    return data as BattleRoomScoreboard;
  } catch {
    return null;
  }
}

export async function startBattleAttempt(
  roomCode: string,
  profile: PlayerProfile,
  rules: BattleRules,
  team?: BattleTeam,
): Promise<StartAttemptResult> {
  const client = getClient();
  if (!client) {
    // 오프라인/로컬 폴백에서도 도전 횟수 규칙을 로컬에서 공정하게 적용
    const used = getLocalRoomAttempts(roomCode);
    if (rules.maxAttempts > 0 && used >= rules.maxAttempts) {
      return {
        ok: false,
        attemptId: null,
        attemptNo: used,
        maxAttempts: rules.maxAttempts,
        remainingAfter: 0,
        assignedTeam: team ?? null,
        expiresAt: null,
        rejectReason: 'ATTEMPTS_EXHAUSTED',
      };
    }
    const nextNo = incrementLocalRoomAttempts(roomCode);
    return {
      ok: true,
      attemptId: null,
      attemptNo: nextNo,
      maxAttempts: rules.maxAttempts,
      remainingAfter: rules.maxAttempts === 0 ? 999 : Math.max(0, rules.maxAttempts - nextNo),
      assignedTeam: team ?? null,
      expiresAt: null,
      rejectReason: null,
    };
  }

  try {
    const { data, error } = await client.rpc('start_battle_attempt', {
      p_room_code: roomCode,
      p_player_id: profile.id,
      p_nickname: sanitizeNickname(profile.nickname),
      p_team: team ?? null,
    });

    if (error || !data) {
      return {
        ok: false,
        attemptId: null,
        attemptNo: 0,
        maxAttempts: rules.maxAttempts,
        remainingAfter: 0,
        assignedTeam: team ?? null,
        expiresAt: null,
        rejectReason: error?.message ?? 'RPC_ERROR',
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    return {
      ok: Boolean(row?.ok),
      attemptId: row?.attempt_id != null ? Number(row.attempt_id) : null,
      attemptNo: Number(row?.attempt_no ?? 0),
      maxAttempts: Number(row?.max_attempts ?? rules.maxAttempts) as BattleMaxAttempts,
      remainingAfter: Number(row?.remaining_after ?? 0),
      assignedTeam: (row?.assigned_team as BattleTeam | null) ?? null,
      expiresAt: row?.expires_at ? String(row.expires_at) : null,
      rejectReason: row?.reject_reason ? String(row.reject_reason) : null,
    };
  } catch (err) {
    return {
      ok: false,
      attemptId: null,
      attemptNo: 0,
      maxAttempts: rules.maxAttempts,
      remainingAfter: 0,
      assignedTeam: team ?? null,
      expiresAt: null,
      rejectReason: err instanceof Error ? err.message : 'NETWORK_ERROR',
    };
  }
}

export async function submitGameRecord(
  profile: PlayerProfile,
  summary: EndSummary,
  battleContext?: {
    roomCode?: string;
    attemptId?: number | null;
    team?: BattleTeam;
  },
): Promise<SubmitRecordResult> {
  saveLocalHistory(summary, battleContext?.roomCode);
  saveLocalRecipeCollection(summary.themeId, summary.completedRecipeIds);

  const client = getClient();
  if (!client) {
    return {
      synced: false,
      recordId: null,
      playerBestScore: summary.bestScore,
      boardRank: null,
      seedRank: null,
      seedTotalPlayers: null,
      roomAccepted: false,
      roomRejectReason: null,
      roomCountedScore: null,
      roomRank: null,
      roomTotalPlayers: null,
      errorMessage: 'Supabase 환경변수가 아직 설정되지 않았습니다 (로컬 저장됨)',
    };
  }

  try {
    const { data, error } = await client.rpc('submit_game_record', {
      p_player_id: profile.id,
      p_nickname: sanitizeNickname(profile.nickname),
      p_theme_id: summary.themeId,
      p_difficulty_id: summary.difficultyId,
      p_play_mode: summary.playMode,
      p_battle_sub_mode: summary.battleSubMode,
      p_seed: summary.seed,
      p_score: summary.finalScore,
      p_recipes_completed: summary.stats.recipesCompleted,
      p_max_combo: summary.stats.maxCombo,
      p_popped_count: summary.stats.popped,
      p_dropped_count: summary.stats.dropped,
      p_played_seconds: summary.playedSeconds,
      p_end_reason: summary.reason,
      p_completed_recipe_ids: [...summary.completedRecipeIds],
      p_room_code: battleContext?.roomCode ?? null,
      p_attempt_id: battleContext?.attemptId ?? null,
      p_team: battleContext?.team ?? null,
    });

    if (error) {
      return {
        synced: false,
        recordId: null,
        playerBestScore: null,
        boardRank: null,
        seedRank: null,
        seedTotalPlayers: null,
        roomAccepted: false,
        roomRejectReason: null,
        roomCountedScore: null,
        roomRank: null,
        roomTotalPlayers: null,
        errorMessage: error.message,
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    return {
      synced: true,
      recordId:
        typeof row?.record_id === 'number' ? row.record_id : Number(row?.record_id ?? 0) || null,
      playerBestScore: typeof row?.player_best_score === 'number' ? row.player_best_score : null,
      boardRank: typeof row?.board_rank === 'number' ? row.board_rank : null,
      seedRank: typeof row?.seed_rank === 'number' ? row.seed_rank : null,
      seedTotalPlayers: typeof row?.seed_total_players === 'number' ? row.seed_total_players : null,
      roomAccepted: Boolean(row?.room_accepted),
      roomRejectReason: row?.room_reject_reason ? String(row.room_reject_reason) : null,
      roomCountedScore:
        typeof row?.room_counted_score === 'number' ? row.room_counted_score : null,
      roomRank: typeof row?.room_rank === 'number' ? row.room_rank : null,
      roomTotalPlayers:
        typeof row?.room_total_players === 'number' ? row.room_total_players : null,
    };
  } catch (err) {
    return {
      synced: false,
      recordId: null,
      playerBestScore: null,
      boardRank: null,
      seedRank: null,
      seedTotalPlayers: null,
      roomAccepted: false,
      roomRejectReason: null,
      roomCountedScore: null,
      roomRank: null,
      roomTotalPlayers: null,
      errorMessage: err instanceof Error ? err.message : '네트워크 오류',
    };
  }
}

export async function fetchLeaderboard(
  themeId: ThemeId,
  difficultyId: DifficultyId,
  limit = 10,
): Promise<LeaderboardEntry[]> {
  const client = getClient();
  if (!client) return [];

  try {
    const { data, error } = await client.rpc('get_leaderboard', {
      p_theme_id: themeId,
      p_difficulty_id: difficultyId,
      p_limit: limit,
    });
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      rankNo: Number(row.rank_no),
      playerId: String(row.player_id),
      nickname: String(row.nickname),
      score: Number(row.score),
      recipesCompleted: Number(row.recipes_completed),
      maxCombo: Number(row.max_combo),
      createdAt: String(row.created_at),
    }));
  } catch {
    return [];
  }
}

export async function fetchSeedRanking(seed: number, limit = 20): Promise<LeaderboardEntry[]> {
  const client = getClient();
  if (!client || !seed) return [];

  try {
    const { data, error } = await client.rpc('get_seed_ranking', {
      p_seed: seed,
      p_limit: limit,
    });
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      rankNo: Number(row.rank_no),
      playerId: String(row.player_id),
      nickname: String(row.nickname),
      score: Number(row.score),
      recipesCompleted: Number(row.recipes_completed),
      maxCombo: Number(row.max_combo),
      createdAt: String(row.created_at),
    }));
  } catch {
    return [];
  }
}

export async function fetchPlayerRecentRecords(
  playerId: string,
  limit = 15,
): Promise<GameRecordRow[]> {
  const local = loadLocalHistory();
  const client = getClient();
  if (!client) return local;

  try {
    const { data, error } = await client
      .from('game_records')
      .select(
        'id, theme_id, difficulty_id, play_mode, battle_sub_mode, room_code, seed, score, recipes_completed, max_combo, played_seconds, end_reason, created_at',
      )
      .eq('player_id', playerId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error || !Array.isArray(data)) return local;

    return data.map((row) => ({
      id: Number(row.id),
      themeId: row.theme_id as ThemeId,
      difficultyId: row.difficulty_id as DifficultyId,
      playMode: row.play_mode as PlayMode,
      battleSubMode: row.battle_sub_mode as BattleSubMode,
      roomCode: row.room_code ? String(row.room_code) : null,
      seed: Number(row.seed),
      score: Number(row.score),
      recipesCompleted: Number(row.recipes_completed),
      maxCombo: Number(row.max_combo),
      playedSeconds: Number(row.played_seconds),
      endReason: String(row.end_reason ?? ''),
      createdAt: String(row.created_at),
    }));
  } catch {
    return local;
  }
}

export async function fetchDifficultyAverageScore(
  themeId: ThemeId,
  difficultyId: DifficultyId,
): Promise<number | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('game_records')
      .select('score')
      .eq('theme_id', themeId)
      .eq('difficulty_id', difficultyId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !Array.isArray(data) || data.length < 5) return null;
    const sum = data.reduce((acc, row) => acc + Number(row.score ?? 0), 0);
    return Math.round(sum / data.length);
  } catch {
    return null;
  }
}

export async function fetchPlayerRecipeCollection(
  playerId: string,
  themeId: ThemeId,
): Promise<Record<string, number>> {
  const local = loadLocalRecipeCollection(themeId);
  const client = getClient();
  if (!client) return local;

  try {
    const { data, error } = await client
      .from('recipe_collection')
      .select('recipe_id, completed_count')
      .eq('player_id', playerId)
      .eq('theme_id', themeId);

    if (error || !Array.isArray(data)) return local;

    const merged: Record<string, number> = { ...local };
    for (const row of data) {
      const id = String(row.recipe_id);
      const count = Number(row.completed_count ?? 0);
      merged[id] = Math.max(merged[id] ?? 0, count);
    }
    return merged;
  } catch {
    return local;
  }
}
