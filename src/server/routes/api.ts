import { Hono } from 'hono';
import { redis, reddit } from '@devvit/web/server';
import type {
  InitResponse,
  LeaderboardEntry,
  PlayerStats,
  RunRequest,
  RunResponse,
} from '../../shared/api';

type ErrorResponse = {
  status: 'error';
  message: string;
};

const LEADERBOARD_KEY = 'mcc:leaderboard';
const userKey = (name: string) => `mcc:user:${name}`;

// Sanity caps so a tampered client cannot post absurd numbers.
const MAX_SCORE = 2_000_000;
const MAX_KILLS_PER_RUN = 500;

export const api = new Hono();

async function readStats(name: string): Promise<PlayerStats> {
  const raw = await redis.hGetAll(userKey(name));
  return {
    best: Number(raw.best ?? 0),
    totalKills: Number(raw.totalKills ?? 0),
    wins: Number(raw.wins ?? 0),
    runs: Number(raw.runs ?? 0),
  };
}

async function readLeaderboard(): Promise<LeaderboardEntry[]> {
  const rows = await redis.zRange(LEADERBOARD_KEY, 0, 9, {
    by: 'rank',
    reverse: true,
  });
  return rows.map((row) => ({ name: row.member, score: row.score }));
}

async function currentUser(): Promise<string> {
  return (await reddit.getCurrentUsername()) ?? 'anonymous';
}

api.get('/init', async (c) => {
  try {
    const username = await currentUser();
    const [stats, leaderboard] = await Promise.all([
      readStats(username),
      readLeaderboard(),
    ]);
    return c.json<InitResponse>({ type: 'init', username, stats, leaderboard });
  } catch (error) {
    console.error('API init error', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Could not load player data' },
      400
    );
  }
});

api.post('/run', async (c) => {
  try {
    const body = await c.req.json<RunRequest>();
    const score = Math.max(0, Math.min(MAX_SCORE, Math.floor(Number(body.score) || 0)));
    const kills = Math.max(0, Math.min(MAX_KILLS_PER_RUN, Math.floor(Number(body.kills) || 0)));
    const won = body.won === true;

    const username = await currentUser();
    const key = userKey(username);
    const before = await readStats(username);
    const newBest = score > before.best;

    await redis.hIncrBy(key, 'runs', 1);
    if (kills > 0) await redis.hIncrBy(key, 'totalKills', kills);
    if (won) await redis.hIncrBy(key, 'wins', 1);
    if (newBest && username !== 'anonymous') {
      await redis.hSet(key, { best: String(score) });
      await redis.zAdd(LEADERBOARD_KEY, { member: username, score });
    }

    const [stats, leaderboard] = await Promise.all([
      readStats(username),
      readLeaderboard(),
    ]);
    return c.json<RunResponse>({ type: 'run', newBest, stats, leaderboard });
  } catch (error) {
    console.error('API run error', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Could not save run' },
      400
    );
  }
});
