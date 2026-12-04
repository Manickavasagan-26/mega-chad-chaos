export type LeaderboardEntry = {
  name: string;
  score: number;
};

export type PlayerStats = {
  best: number;
  totalKills: number;
  wins: number;
  runs: number;
};

export type InitResponse = {
  type: 'init';
  username: string;
  stats: PlayerStats;
  leaderboard: LeaderboardEntry[];
};

export type RunRequest = {
  score: number;
  kills: number;
  phase: number;
  won: boolean;
  timeMs: number;
};

export type RunResponse = {
  type: 'run';
  newBest: boolean;
  stats: PlayerStats;
  leaderboard: LeaderboardEntry[];
};
