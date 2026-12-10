// Player stats live in this browser's localStorage. No server, no account.
import type { InitResponse, PlayerStats, RunRequest, RunResponse } from '../../shared/api';

const LOCAL_KEY = 'mega-chad-chaos/local-stats';
const PLAYER = 'YOU';

function localStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) return { best: 0, totalKills: 0, wins: 0, runs: 0, ...(JSON.parse(raw) as Partial<PlayerStats>) };
  } catch {
    // storage blocked or bad JSON: start fresh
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
  const stats = localStats();
  return {
    type: 'init',
    username: PLAYER,
    stats,
    leaderboard: stats.best ? [{ name: PLAYER, score: stats.best }] : [],
  };
}

export async function submitRun(run: RunRequest): Promise<RunResponse> {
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
    leaderboard: [{ name: PLAYER, score: next.best }],
  };
}
