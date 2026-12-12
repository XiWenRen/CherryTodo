import { neon } from '@neondatabase/serverless';
import { hashPassword, verifyPassword } from './auth.js';

export interface DBTask {
  id: string;
  userId?: string;
  title: string;
  rawInput?: string;
  category: string;
  priority?: string;
  urgencyScore?: number;
  tags: string[];
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  completed: boolean;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
  notes?: string[];
  cherrySubtasks?: any[];
  isStale?: boolean;
  jevConfidence?: number;
  recurrence?: any;
  recurrenceSeriesId?: string;
  recurrenceOccurrence?: number;
  isRecurrenceHistory?: boolean;
  recurrenceStatus?: 'completed' | 'missed' | 'skipped';
}

export interface AppUserRecord {
  id: string;
  username: string;
  password_hash: string;
  salt: string;
  created_at: number;
}

export interface DBOperationLog {
  id: string;
  userId?: string;
  timestamp: number;
  type: string;
  title: string;
  description: string;
  affectedCount: number;
  taskSnapshots: any[];
}

export interface DBPokemonState {
  userId: string;
  activeThemeId: string;
  unlockState: Record<string, any>;
  progressionState: Record<string, any>;
  updatedAt: number;
}

export interface DBApiToken {
  id: string;
  userId: string;
  name: string;
  tokenPrefix: string;
  createdAt: number;
  lastUsedAt?: number;
}

function getDatabaseUrl(): string | null {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || null;
}

let tableInitialized = false;

export async function ensureTables(sql: any) {
  if (tableInitialized) return;
  try {
    // 1. Users table
    await sql`
      CREATE TABLE IF NOT EXISTS app_users (
        id VARCHAR(128) PRIMARY KEY,
        username VARCHAR(64) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        created_at BIGINT NOT NULL
      );
    `;

    // 2. Tasks table with user_id
    await sql`
      CREATE TABLE IF NOT EXISTS jev_tasks (
        id VARCHAR(128) PRIMARY KEY,
        user_id VARCHAR(128),
        title TEXT NOT NULL,
        raw_input TEXT,
        category VARCHAR(64) NOT NULL,
        priority VARCHAR(32) DEFAULT 'normal',
        urgency_score REAL DEFAULT 0.5,
        tags JSONB DEFAULT '[]'::jsonb,
        due_date TEXT,
        due_date_iso TEXT,
        due_timestamp BIGINT,
        completed BOOLEAN DEFAULT FALSE,
        completed_at BIGINT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        is_stale BOOLEAN DEFAULT FALSE,
        notes JSONB DEFAULT '[]'::jsonb,
        cherry_subtasks JSONB DEFAULT '[]'::jsonb,
        jev_confidence REAL,
        recurrence JSONB,
        recurrence_series_id VARCHAR(128),
        recurrence_occurrence INT,
        is_recurrence_history BOOLEAN DEFAULT FALSE,
        recurrence_status VARCHAR(32)
      );
    `;

    // Ensure user_id, notes, due_timestamp and relaxed priority columns exist
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS user_id VARCHAR(128);`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS notes JSONB DEFAULT '[]'::jsonb;`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS cherry_subtasks JSONB DEFAULT '[]'::jsonb;`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS due_timestamp BIGINT;`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS recurrence JSONB;`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS recurrence_series_id VARCHAR(128);`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS recurrence_occurrence INT;`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS is_recurrence_history BOOLEAN DEFAULT FALSE;`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ADD COLUMN IF NOT EXISTS recurrence_status VARCHAR(32);`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ALTER COLUMN priority DROP NOT NULL;`.catch(() => {});
    await sql`ALTER TABLE jev_tasks ALTER COLUMN priority SET DEFAULT 'normal';`.catch(() => {});

    // Index for fast tenant query and strict isolation
    await sql`
      CREATE INDEX IF NOT EXISTS idx_jev_tasks_user_id ON jev_tasks(user_id);
    `;

    // 3. Operation logs table with user_id
    await sql`
      CREATE TABLE IF NOT EXISTS jev_operation_logs (
        id VARCHAR(128) PRIMARY KEY,
        user_id VARCHAR(128) NOT NULL,
        timestamp BIGINT NOT NULL,
        type VARCHAR(64) NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        affected_count INT DEFAULT 1,
        task_snapshots JSONB DEFAULT '[]'::jsonb
      );
    `;

    // Indices for operation logs
    await sql`
      CREATE INDEX IF NOT EXISTS idx_jev_operation_logs_user_id ON jev_operation_logs(user_id);
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_jev_operation_logs_timestamp ON jev_operation_logs(timestamp DESC);
    `;

    // 4. Pokémon companion unlock & progression state scoped to user_id
    await sql`
      CREATE TABLE IF NOT EXISTS jev_pokemon_state (
        user_id VARCHAR(128) PRIMARY KEY,
        active_theme_id VARCHAR(128) DEFAULT 'poke-pikachu',
        unlock_state JSONB NOT NULL DEFAULT '{}'::jsonb,
        progression_state JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at BIGINT NOT NULL
      );
    `;

    // 5. External Open API personal access tokens scoped to user_id
    await sql`
      CREATE TABLE IF NOT EXISTS jev_api_tokens (
        id VARCHAR(128) PRIMARY KEY,
        user_id VARCHAR(128) NOT NULL,
        name VARCHAR(128) DEFAULT 'Default API Key',
        token_hash TEXT UNIQUE NOT NULL,
        token_prefix VARCHAR(32) NOT NULL,
        created_at BIGINT NOT NULL,
        last_used_at BIGINT
      );
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_jev_api_tokens_user_id ON jev_api_tokens(user_id);
    `;

    tableInitialized = true;
  } catch (err) {
    console.warn('Failed to ensure database tables:', err);
  }
}

export function isCloudDBConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

export function getSqlClient() {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) return null;
  return neon(dbUrl);
}

// ==================== User Authentication Database Methods ====================

export async function registerUser(username: string, password: string): Promise<{ id: string; username: string } | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const cleanUsername = username.trim().toLowerCase();
  const existing = await sql`
    SELECT id FROM app_users WHERE username = ${cleanUsername} LIMIT 1;
  `;

  if (existing.length > 0) {
    throw new Error('用户名已被注册，请尝试其他用户名');
  }

  const userId = `usr_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  const { hash, salt } = hashPassword(password);
  const now = Date.now();

  await sql`
    INSERT INTO app_users (id, username, password_hash, salt, created_at)
    VALUES (${userId}, ${cleanUsername}, ${hash}, ${salt}, ${now});
  `;

  return { id: userId, username: cleanUsername };
}

export async function authenticateUser(username: string, password: string): Promise<{ id: string; username: string } | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const cleanUsername = username.trim().toLowerCase();
  const rows = await sql`
    SELECT id, username, password_hash, salt FROM app_users WHERE username = ${cleanUsername} LIMIT 1;
  `;

  if (rows.length === 0) {
    return null;
  }

  const user = rows[0];
  const isValid = verifyPassword(password, user.password_hash, user.salt);
  if (!isValid) {
    return null;
  }

  return { id: user.id, username: user.username };
}

export async function getUserById(id: string): Promise<{ id: string; username: string } | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const rows = await sql`
    SELECT id, username FROM app_users WHERE id = ${id} LIMIT 1;
  `;

  if (rows.length === 0) return null;
  return { id: rows[0].id, username: rows[0].username };
}

// ==================== Strict Multi-Tenant Tasks Methods ====================

/**
 * Fetch all tasks strictly scoped to a specific user.
 * Cannot access tasks of other users (IDOR prevention).
 */
export async function fetchAllTasksFromDB(userId: string): Promise<DBTask[] | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const rows = await sql`
    SELECT * FROM jev_tasks 
    WHERE (user_id = ${userId} OR user_id IS NULL)
    ORDER BY created_at DESC;
  `;

  return rows.map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    rawInput: r.raw_input || undefined,
    category: r.category,
    priority: r.priority || 'normal',
    urgencyScore: r.urgency_score ?? 0.5,
    tags: Array.isArray(r.tags) ? r.tags : [],
    dueDate: r.due_date || undefined,
    dueDateIso: r.due_date_iso || undefined,
    dueTimestamp: r.due_timestamp ? Number(r.due_timestamp) : undefined,
    completed: Boolean(r.completed),
    completedAt: r.completed_at ? Number(r.completed_at) : undefined,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    isStale: Boolean(r.is_stale),
    notes: Array.isArray(r.notes) ? r.notes : [],
    cherrySubtasks: Array.isArray(r.cherry_subtasks) ? r.cherry_subtasks : [],
    jevConfidence: r.jev_confidence ?? undefined,
    recurrence: r.recurrence || undefined,
    recurrenceSeriesId: r.recurrence_series_id || undefined,
    recurrenceOccurrence: r.recurrence_occurrence !== null && r.recurrence_occurrence !== undefined ? Number(r.recurrence_occurrence) : undefined,
    isRecurrenceHistory: Boolean(r.is_recurrence_history),
    recurrenceStatus: r.recurrence_status || undefined
  }));
}

/**
 * Upsert task strictly scoped to a specific user.
 * Enforces ownership: a user CANNOT overwrite another user's task ID!
 */
export async function upsertTaskToDB(task: DBTask, userId: string): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  const tagsJson = JSON.stringify(task.tags || []);
  const notesJson = JSON.stringify(task.notes || []);
  const cherrySubtasksJson = JSON.stringify(task.cherrySubtasks || []);
  const recurrenceJson = task.recurrence ? JSON.stringify(task.recurrence) : null;
  const priorityVal = task.priority || 'normal';
  const rawInputVal = task.rawInput || task.title || '';
  const titleVal = task.title || '无标题待办';
  const categoryVal = task.category || '即刻完成';
  const completedVal = Boolean(task.completed);
  const isStaleVal = Boolean(task.isStale);
  const isRecurrenceHistoryVal = Boolean(task.isRecurrenceHistory);
  const now = Date.now();
  const createdAtVal = task.createdAt || now;
  const updatedAtVal = task.updatedAt || now;

  // Strict ownership check on conflict: only allow update if user_id matches or was previously unassigned
  await sql`
    INSERT INTO jev_tasks (
      id, user_id, title, raw_input, category, priority, urgency_score, 
      tags, due_date, due_date_iso, due_timestamp, completed, completed_at, 
      created_at, updated_at, is_stale, notes, cherry_subtasks, jev_confidence,
      recurrence, recurrence_series_id, recurrence_occurrence, is_recurrence_history, recurrence_status
    ) VALUES (
      ${task.id}, ${userId}, ${titleVal}, ${rawInputVal}, ${categoryVal}, ${priorityVal}, ${task.urgencyScore ?? 0.5},
      ${tagsJson}::jsonb, ${task.dueDate || null}, ${task.dueDateIso || null}, ${task.dueTimestamp || null}, ${completedVal}, ${task.completedAt || null},
      ${createdAtVal}, ${updatedAtVal}, ${isStaleVal}, ${notesJson}::jsonb, ${cherrySubtasksJson}::jsonb, ${task.jevConfidence || null},
      ${recurrenceJson}::jsonb, ${task.recurrenceSeriesId || null}, ${task.recurrenceOccurrence ?? null}, ${isRecurrenceHistoryVal}, ${task.recurrenceStatus || null}
    )
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      title = EXCLUDED.title,
      raw_input = EXCLUDED.raw_input,
      category = EXCLUDED.category,
      priority = EXCLUDED.priority,
      urgency_score = EXCLUDED.urgency_score,
      tags = EXCLUDED.tags,
      due_date = EXCLUDED.due_date,
      due_date_iso = EXCLUDED.due_date_iso,
      due_timestamp = EXCLUDED.due_timestamp,
      completed = EXCLUDED.completed,
      completed_at = EXCLUDED.completed_at,
      updated_at = EXCLUDED.updated_at,
      is_stale = EXCLUDED.is_stale,
      notes = EXCLUDED.notes,
      cherry_subtasks = EXCLUDED.cherry_subtasks,
      jev_confidence = EXCLUDED.jev_confidence,
      recurrence = EXCLUDED.recurrence,
      recurrence_series_id = EXCLUDED.recurrence_series_id,
      recurrence_occurrence = EXCLUDED.recurrence_occurrence,
      is_recurrence_history = EXCLUDED.is_recurrence_history,
      recurrence_status = EXCLUDED.recurrence_status
    WHERE (jev_tasks.user_id = ${userId} OR jev_tasks.user_id IS NULL);
  `;

  return true;
}

/**
 * Delete task strictly scoped to user_id.
 * If the task belongs to another user, 0 rows are affected (no cross-tenant deletion).
 */
export async function deleteTaskFromDB(id: string, userId: string): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  await sql`
    DELETE FROM jev_tasks 
    WHERE id = ${id} AND user_id = ${userId};
  `;
  return true;
}

/**
 * Batch sync tasks strictly scoped to user_id.
 */
export async function syncBatchTasksToDB(tasks: DBTask[], userId: string): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  for (const t of tasks) {
    await upsertTaskToDB(t, userId);
  }
  return true;
}

// ==================== Strict Multi-Tenant Operation Logs Methods ====================

/**
 * Fetch all operation logs strictly scoped to a specific user.
 * Cannot access operation logs of other users (anti-IDOR).
 */
export async function fetchAllOperationLogsFromDB(userId: string): Promise<DBOperationLog[] | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const rows = await sql`
    SELECT * FROM jev_operation_logs 
    WHERE user_id = ${userId}
    ORDER BY timestamp DESC
    LIMIT 200;
  `;

  return rows.map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    timestamp: Number(r.timestamp),
    type: r.type,
    title: r.title,
    description: r.description,
    affectedCount: Number(r.affected_count ?? 1),
    taskSnapshots: Array.isArray(r.task_snapshots) ? r.task_snapshots : []
  }));
}

/**
 * Insert or update an operation log strictly scoped to a specific user.
 */
export async function insertOperationLogToDB(log: DBOperationLog, userId: string): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  const snapshotsJson = JSON.stringify(log.taskSnapshots || []);

  await sql`
    INSERT INTO jev_operation_logs (
      id, user_id, timestamp, type, title, description, affected_count, task_snapshots
    ) VALUES (
      ${log.id}, ${userId}, ${log.timestamp}, ${log.type}, ${log.title}, ${log.description},
      ${log.affectedCount ?? 1}, ${snapshotsJson}::jsonb
    )
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      type = EXCLUDED.type,
      title = EXCLUDED.title,
      description = EXCLUDED.description,
      affected_count = EXCLUDED.affected_count,
      task_snapshots = EXCLUDED.task_snapshots
    WHERE (jev_operation_logs.user_id = ${userId} OR jev_operation_logs.user_id IS NULL);
  `;

  return true;
}

/**
 * Batch sync operation logs strictly scoped to a specific user.
 */
export async function syncBatchOperationLogsToDB(logs: DBOperationLog[], userId: string): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  for (const log of logs) {
    await insertOperationLogToDB(log, userId);
  }
  return true;
}

/**
 * Clear all operation logs strictly scoped to user_id.
 * If another user calls this, only their own records are deleted.
 */
export async function clearOperationLogsFromDB(userId: string): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  await sql`
    DELETE FROM jev_operation_logs 
    WHERE user_id = ${userId};
  `;
  return true;
}

export async function fetchPokemonStateFromDB(userId: string): Promise<DBPokemonState | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const rows = await sql`
    SELECT user_id, active_theme_id, unlock_state, progression_state, updated_at
    FROM jev_pokemon_state
    WHERE user_id = ${userId}
    LIMIT 1;
  `;
  if (!rows || rows.length === 0) return null;

  const r = rows[0];
  return {
    userId: r.user_id,
    activeThemeId: r.active_theme_id || 'poke-pikachu',
    unlockState: r.unlock_state && typeof r.unlock_state === 'object' ? r.unlock_state : {},
    progressionState: r.progression_state && typeof r.progression_state === 'object' ? r.progression_state : {},
    updatedAt: Number(r.updated_at || 0),
  };
}

export async function upsertPokemonStateToDB(
  state: Omit<DBPokemonState, 'userId'>,
  userId: string
): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  const activeThemeId = state.activeThemeId || 'poke-pikachu';
  const unlockJson = JSON.stringify(state.unlockState || {});
  const progressionJson = JSON.stringify(state.progressionState || {});
  const updatedAt = Number(state.updatedAt) || Date.now();

  await sql`
    INSERT INTO jev_pokemon_state (
      user_id, active_theme_id, unlock_state, progression_state, updated_at
    ) VALUES (
      ${userId}, ${activeThemeId}, ${unlockJson}::jsonb, ${progressionJson}::jsonb, ${updatedAt}
    )
    ON CONFLICT (user_id) DO UPDATE SET
      active_theme_id = EXCLUDED.active_theme_id,
      unlock_state = EXCLUDED.unlock_state,
      progression_state = EXCLUDED.progression_state,
      updated_at = EXCLUDED.updated_at;
  `;

  return true;
}

export async function createApiTokenInDB(
  userId: string,
  name: string,
  tokenHash: string,
  tokenPrefix: string
): Promise<DBApiToken | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const id = `tok_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = Date.now();
  const safeName = (name || 'Default API Key').trim().slice(0, 120) || 'Default API Key';

  await sql`
    INSERT INTO jev_api_tokens (id, user_id, name, token_hash, token_prefix, created_at)
    VALUES (${id}, ${userId}, ${safeName}, ${tokenHash}, ${tokenPrefix}, ${createdAt});
  `;

  return {
    id,
    userId,
    name: safeName,
    tokenPrefix,
    createdAt,
  };
}

export async function listApiTokensFromDB(userId: string): Promise<DBApiToken[]> {
  const sql = getSqlClient();
  if (!sql) return [];

  await ensureTables(sql);

  const rows = await sql`
    SELECT id, user_id, name, token_prefix, created_at, last_used_at
    FROM jev_api_tokens
    WHERE user_id = ${userId}
    ORDER BY created_at DESC;
  `;

  return (rows || []).map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    name: r.name || 'Default API Key',
    tokenPrefix: r.token_prefix,
    createdAt: Number(r.created_at),
    lastUsedAt: r.last_used_at ? Number(r.last_used_at) : undefined,
  }));
}

export async function deleteApiTokenFromDB(tokenId: string, userId: string): Promise<boolean> {
  const sql = getSqlClient();
  if (!sql) return false;

  await ensureTables(sql);

  await sql`
    DELETE FROM jev_api_tokens
    WHERE id = ${tokenId} AND user_id = ${userId};
  `;
  return true;
}

export async function findUserByApiTokenHash(
  tokenHash: string
): Promise<{ userId: string; username: string; tokenId: string } | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const rows = await sql`
    SELECT t.id AS token_id, t.user_id, u.username
    FROM jev_api_tokens t
    JOIN app_users u ON u.id = t.user_id
    WHERE t.token_hash = ${tokenHash}
    LIMIT 1;
  `;
  if (!rows || rows.length === 0) return null;

  const row = rows[0];
  const now = Date.now();
  await sql`
    UPDATE jev_api_tokens
    SET last_used_at = ${now}
    WHERE id = ${row.token_id};
  `.catch(() => {});

  return {
    userId: row.user_id,
    username: row.username,
    tokenId: row.token_id,
  };
}

export async function findUserById(userId: string): Promise<{ id: string; username: string } | null> {
  const sql = getSqlClient();
  if (!sql) return null;

  await ensureTables(sql);

  const rows = await sql`
    SELECT id, username
    FROM app_users
    WHERE id = ${userId}
    LIMIT 1;
  `;
  if (!rows || rows.length === 0) return null;

  return {
    id: rows[0].id,
    username: rows[0].username,
  };
}

