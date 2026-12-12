import crypto from 'crypto';
import {
  createApiTokenInDB,
  deleteApiTokenFromDB,
  fetchAllTasksFromDB,
  fetchPokemonStateFromDB,
  findUserByApiTokenHash,
  findUserById,
  isCloudDBConfigured,
  listApiTokensFromDB,
  type DBTask,
} from '../db.js';
import { extractUserIdFromReq } from '../auth.js';

export function hashApiToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateApiToken(): {
  rawToken: string;
  tokenHash: string;
  tokenPrefix: string;
} {
  const rawToken = `ctd_${crypto.randomBytes(24).toString('hex')}`;
  return {
    rawToken,
    tokenHash: hashApiToken(rawToken),
    tokenPrefix: `${rawToken.slice(0, 12)}...`,
  };
}

function parseJsonBody(req: any): Record<string, any> {
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  } else if (Buffer.isBuffer(body)) {
    try {
      body = JSON.parse(body.toString('utf-8'));
    } catch {
      body = {};
    }
  }
  return body && typeof body === 'object' ? body : {};
}

function setOpenApiCors(res: any, methods: string) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key');
}

export async function handleOpenTokensRequest(req: any, res: any) {
  setOpenApiCors(res, 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const isConfigured = isCloudDBConfigured();
  const userId = extractUserIdFromReq(req);

  if (!isConfigured) {
    return res.status(200).json({
      configured: false,
      authenticated: false,
      tokens: [],
      message: '未配置云端数据库，暂无法生成个人 API Key。',
    });
  }

  if (!userId) {
    return res.status(401).json({
      configured: true,
      authenticated: false,
      error: '请先登录后管理您的 Open API Key',
      tokens: [],
    });
  }

  try {
    if (req.method === 'GET') {
      const tokens = await listApiTokensFromDB(userId);
      return res.status(200).json({
        configured: true,
        authenticated: true,
        tokens,
      });
    }

    if (req.method === 'POST') {
      const body = parseJsonBody(req);
      const name = typeof body.name === 'string' ? body.name : 'Default API Key';
      const { rawToken, tokenHash, tokenPrefix } = generateApiToken();
      const meta = await createApiTokenInDB(userId, name, tokenHash, tokenPrefix);
      return res.status(200).json({
        configured: true,
        ok: true,
        token: rawToken,
        meta,
      });
    }

    if (req.method === 'DELETE') {
      const body = parseJsonBody(req);
      const id = req.query?.id || body.id;
      if (!id || typeof id !== 'string') {
        return res.status(400).json({ error: 'Missing token id' });
      }
      await deleteApiTokenFromDB(id, userId);
      return res.status(200).json({ configured: true, ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err: any) {
    console.error('API /api/open/tokens error:', err);
    return res.status(500).json({ error: err?.message || 'Open API token error' });
  }
}

async function resolveOpenApiUser(
  req: any
): Promise<{ userId: string; username: string; authMethod: 'api_key' | 'jwt' } | null> {
  const xApiKey = req.headers?.['x-api-key'] || req.headers?.['X-API-Key'];
  const authHeader = req.headers?.authorization || req.headers?.Authorization;

  let candidateApiKey: string | null = null;
  if (typeof xApiKey === 'string' && xApiKey.trim()) {
    candidateApiKey = xApiKey.trim();
  } else if (typeof authHeader === 'string') {
    const m = authHeader.match(/^Bearer\s+(ctd_[A-Za-z0-9]+)$/i);
    if (m) {
      candidateApiKey = m[1].trim();
    }
  }

  if (candidateApiKey) {
    const found = await findUserByApiTokenHash(hashApiToken(candidateApiKey));
    if (!found) return null;
    return {
      userId: found.userId,
      username: found.username,
      authMethod: 'api_key',
    };
  }

  const jwtUserId = extractUserIdFromReq(req);
  if (!jwtUserId) return null;
  const user = await findUserById(jwtUserId);
  return {
    userId: jwtUserId,
    username: user?.username || 'user',
    authMethod: 'jwt',
  };
}

function buildTaskSummary(tasks: DBTask[], now: number) {
  const visibleTasks = tasks.filter((t) => !(t.isRecurrenceHistory && !t.completed));
  const total = visibleTasks.length;
  let completed = 0;
  let active = 0;
  let overdue = 0;
  let totalFocusSessions = 0;
  let totalFocusMinutes = 0;

  const byCategory: Record<string, { total: number; active: number; completed: number }> = {
    即刻完成: { total: 0, active: 0, completed: 0 },
    近期完成: { total: 0, active: 0, completed: 0 },
    规划待办: { total: 0, active: 0, completed: 0 },
  };

  for (const t of visibleTasks) {
    if (!byCategory[t.category]) {
      byCategory[t.category] = { total: 0, active: 0, completed: 0 };
    }
    const cat = byCategory[t.category];
    cat.total += 1;

    if (t.completed) {
      completed += 1;
      cat.completed += 1;
    } else {
      active += 1;
      cat.active += 1;
      if (t.dueTimestamp && t.dueTimestamp < now) {
        overdue += 1;
      }
    }

    if (Array.isArray(t.cherrySubtasks)) {
      totalFocusSessions += t.cherrySubtasks.length;
      for (const sub of t.cherrySubtasks) {
        if (sub && typeof sub.durationMinutes === 'number') {
          totalFocusMinutes += sub.durationMinutes;
        }
      }
    }
  }

  return {
    total,
    active,
    completed,
    overdue,
    completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    byCategory,
    totalFocusSessions,
    totalFocusMinutes,
  };
}

export async function handleOpenTasksRequest(req: any, res: any) {
  setOpenApiCors(res, 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed. Use GET.' });
  }

  if (!isCloudDBConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Cloud database is not configured on this server.',
    });
  }

  try {
    const authUser = await resolveOpenApiUser(req);
    if (!authUser) {
      return res.status(401).json({
        ok: false,
        error: 'Unauthorized. Provide X-API-Key (ctd_...) or Authorization: Bearer <token>.',
      });
    }

    const now = Date.now();
    const query = req.query || {};
    const statusFilter =
      query.status === 'active' || query.status === 'completed' ? query.status : 'all';
    const categoryFilter = typeof query.category === 'string' ? query.category.trim() : '';
    const tagFilter = typeof query.tag === 'string' ? query.tag.trim() : '';
    const qFilter = typeof query.q === 'string' ? query.q.trim().toLowerCase() : '';
    const overdueOnly = query.overdue === 'true' || query.overdue === '1';
    const includePokemon = query.includePokemon !== 'false' && query.includePokemon !== '0';
    const rawLimit = Number(query.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(500, Math.floor(rawLimit)) : 200;

    const [rawAllTasks, pokemonState] = await Promise.all([
      fetchAllTasksFromDB(authUser.userId),
      includePokemon ? fetchPokemonStateFromDB(authUser.userId) : Promise.resolve(null),
    ]);
    const allTasks = rawAllTasks ?? [];

    const summary = buildTaskSummary(allTasks, now);

    let filtered = allTasks.filter((t) => !(t.isRecurrenceHistory && !t.completed));
    if (statusFilter === 'active') {
      filtered = filtered.filter((t) => !t.completed);
    } else if (statusFilter === 'completed') {
      filtered = filtered.filter((t) => t.completed);
    }

    if (categoryFilter) {
      filtered = filtered.filter((t) => t.category === categoryFilter);
    }

    if (tagFilter) {
      filtered = filtered.filter((t) => Array.isArray(t.tags) && t.tags.includes(tagFilter));
    }

    if (overdueOnly) {
      filtered = filtered.filter((t) => !t.completed && Boolean(t.dueTimestamp && t.dueTimestamp < now));
    }

    if (qFilter) {
      filtered = filtered.filter((t) => {
        const hay = [
          t.title,
          t.rawInput || '',
          ...(Array.isArray(t.tags) ? t.tags : []),
          ...(Array.isArray(t.notes) ? t.notes : []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(qFilter);
      });
    }

    const totalMatched = filtered.length;
    const tasks = filtered.slice(0, limit);

    let companion: Record<string, any> | null = null;
    if (includePokemon && pokemonState) {
      const activeThemeId = pokemonState.activeThemeId || 'poke-pikachu';
      const activeRecord = pokemonState.progressionState?.records?.[activeThemeId] || null;
      companion = {
        activeThemeId,
        unlockedCount: Array.isArray(pokemonState.unlockState?.unlockedIds)
          ? pokemonState.unlockState.unlockedIds.length
          : 0,
        unlockedIds: pokemonState.unlockState?.unlockedIds || [],
        activeProgress: activeRecord,
        updatedAt: pokemonState.updatedAt,
      };
    }

    return res.status(200).json({
      ok: true,
      generatedAt: now,
      user: {
        id: authUser.userId,
        username: authUser.username,
        authMethod: authUser.authMethod,
      },
      summary,
      companion,
      filters: {
        status: statusFilter,
        category: categoryFilter || null,
        tag: tagFilter || null,
        q: qFilter || null,
        overdue: overdueOnly,
        limit,
      },
      totalMatched,
      count: tasks.length,
      tasks,
    });
  } catch (err: any) {
    console.error('API /api/open/tasks error:', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Open API error' });
  }
}
