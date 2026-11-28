import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BattleSubMode, DifficultyId, EndSummary, PlayMode, ThemeId } from '../game/types';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const PLAYER_ID_KEY = 'chef_pop_player_id';
const NICKNAME_KEY = 'chef_pop_nickname';
const LOCAL_HISTORY_KEY = 'chef_pop_local_history';
const LOCAL_COLLECTION_KEY = 'chef_pop_local_collection';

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
  seed: number;
  score: number;
  recipesCompleted: number;
  maxCombo: number;
  playedSeconds: number;
  endReason: string;
  createdAt: string;
}

export interface SubmitRecordResult {
  synced: boolean;
  recordId: number | null;
  playerBestScore: number | null;
  boardRank: number | null;
  seedRank: number | null;
  seedTotalPlayers: number | null;
  errorMessage?: string;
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

function saveLocalHistory(summary: EndSummary): void {
  try {
    const raw = window.localStorage.getItem(LOCAL_HISTORY_KEY);
    const list: GameRecordRow[] = raw ? (JSON.parse(raw) as GameRecordRow[]) : [];
    const next: GameRecordRow = {
      id: Date.now(),
      themeId: summary.themeId,
      difficultyId: summary.difficultyId,
      playMode: summary.playMode,
      battleSubMode: summary.battleSubMode,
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

export async function syncPlayerNickname(profile: PlayerProfile): Promise<boolean> {
  const client = getClient();
  if (!client) return false;

  try {
    const { error } = await client.rpc('upsert_player', {
      p_player_id: profile.id,
      p_nickname: sanitizeNickname(profile.nickname),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function submitGameRecord(
  profile: PlayerProfile,
  summary: EndSummary,
): Promise<SubmitRecordResult> {
  // 오프라인/로컬 폴백을 위해 항상 로컬에도 먼저 저장
  saveLocalHistory(summary);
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
    });

    if (error) {
      return {
        synced: false,
        recordId: null,
        playerBestScore: null,
        boardRank: null,
        seedRank: null,
        seedTotalPlayers: null,
        errorMessage: error.message,
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    return {
      synced: true,
      recordId: typeof row?.record_id === 'number' ? row.record_id : Number(row?.record_id ?? 0) || null,
      playerBestScore: typeof row?.player_best_score === 'number' ? row.player_best_score : null,
      boardRank: typeof row?.board_rank === 'number' ? row.board_rank : null,
      seedRank: typeof row?.seed_rank === 'number' ? row.seed_rank : null,
      seedTotalPlayers: typeof row?.seed_total_players === 'number' ? row.seed_total_players : null,
    };
  } catch (err) {
    return {
      synced: false,
      recordId: null,
      playerBestScore: null,
      boardRank: null,
      seedRank: null,
      seedTotalPlayers: null,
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
        'id, theme_id, difficulty_id, play_mode, battle_sub_mode, seed, score, recipes_completed, max_combo, played_seconds, end_reason, created_at',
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
