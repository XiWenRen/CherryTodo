import {
  fetchPokemonStateFromDB,
  upsertPokemonStateToDB,
  isCloudDBConfigured,
} from '../db.js';
import { extractUserIdFromReq } from '../auth.js';

export async function handlePokemonStateRequest(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const isConfigured = isCloudDBConfigured();
  const userId = extractUserIdFromReq(req);

  try {
    if (req.method === 'GET') {
      if (!isConfigured) {
        return res.status(200).json({
          configured: false,
          source: 'local_storage',
          state: null,
        });
      }

      if (!userId) {
        return res.status(401).json({
          configured: true,
          authenticated: false,
          error: '请先登录后同步宝可梦数据',
          state: null,
        });
      }

      const state = await fetchPokemonStateFromDB(userId);
      return res.status(200).json({
        configured: true,
        authenticated: true,
        source: 'vercel_postgres',
        state,
      });
    }

    if (req.method === 'POST') {
      if (!isConfigured) {
        return res.status(200).json({
          configured: false,
          success: true,
          source: 'local_storage',
        });
      }

      if (!userId) {
        return res.status(401).json({ error: '请先登录' });
      }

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
      body = body || {};

      const updatedAt = typeof body.updatedAt === 'number' ? body.updatedAt : Date.now();
      await upsertPokemonStateToDB(
        {
          activeThemeId: typeof body.activeThemeId === 'string' ? body.activeThemeId : 'poke-pikachu',
          unlockState: body.unlockState && typeof body.unlockState === 'object' ? body.unlockState : {},
          progressionState: body.progressionState && typeof body.progressionState === 'object' ? body.progressionState : {},
          updatedAt,
        },
        userId
      );

      return res.status(200).json({
        configured: true,
        success: true,
        updatedAt,
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err: any) {
    console.error('API /api/pokemon-state error:', err);
    return res.status(500).json({ error: err?.message || 'Pokemon state DB error' });
  }
}
