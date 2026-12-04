// Talks to the Devvit server. In the local preview there is no server, so it
// falls back to localStorage and everything still works offline.
import type { InitResponse, PlayerStats, RunRequest, RunResponse } from '../../shared/api';

const LOCAL_KEY = 'mega-chad-chaos/local-stats';

function localStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) return { best: 0, totalKills: 0, wins: 0, runs: 0, ...(JSON.parse(raw) as Partial<PlayerStats>) };
  } catch {
    // storage blocked: ignore
  }
  return { best: 0, totalKills: 0, wins: 0, runs: 0 };
}

function saveLocal(stats: PlayerStats): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(stats));
  } catch {
    // storage blocked: ignore
  }
}

export async function fetchInit(): Promise<InitResponse> {
  try {
    const res = await fetch('/api/init');
    if (res.ok) return (await res.json()) as InitResponse;
  } catch {
    // no server (local preview) or bad JSON: fall through to local
  }
  const stats = localStats();
  return {
    type: 'init',
    username: 'local-chad',
    stats,
    leaderboard: stats.best ? [{ name: 'local-chad', score: stats.best }] : [],
  };
}

export async function submitRun(run: RunRequest): Promise<RunResponse> {
  try {
    const res = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(run),
    });
    if (res.ok) return (await res.json()) as RunResponse;
  } catch {
    // no server (local preview) or bad JSON: fall through to local
  }
  const stats = localStats();
  const newBest = run.score > stats.best;
  const next: PlayerStats = {
    best: Math.max(stats.best, run.score),
    totalKills: stats.totalKills + run.kills,
    wins: stats.wins + (run.won ? 1 : 0),
    runs: stats.runs + 1,
  };
  saveLocal(next);
  return {
    type: 'run',
    newBest,
    stats: next,
    leaderboard: [{ name: 'local-chad', score: next.best }],
  };
}
