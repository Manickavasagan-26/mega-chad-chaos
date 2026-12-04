// Port of Animations/enemys/attacks.js: per-frame attack timelines.
// x is measured toward the target (negative = in front of the enemy).
import type { EnemyKind } from '../config';

export type AttackPose = {
  frame: number;
  travel: number;
  hit: { x: number; y: number; w: number; h: number } | null;
  effect: { id: 'stone' | 'flame'; frame: number; x: number; y: number; w: number; h: number } | null;
  done: boolean;
};

export const attackDuration = (kind: EnemyKind) => (kind === 'dragon-man' ? 2.9 : 1.5);

export function sampleAttack(kind: EnemyKind, t: number): AttackPose {
  const state: AttackPose = { frame: 0, travel: 0, hit: null, effect: null, done: t >= attackDuration(kind) };
  if (t < 0 || state.done) {
    if (kind === 'horse-knight' && state.done) state.travel = 100;
    return state;
  }
  state.frame = t < 0.12 ? 0 : t < 0.48 ? 1 : t < 0.84 ? 2 : t < 1.25 ? 3 : 0;
  if (kind === 'tentacle-alien' && t >= 0.48 && t < 0.84) {
    state.hit = { x: -72, y: -72, w: 76, h: 22 };
  } else if (kind === 'horse-knight') {
    state.travel = 100 * Math.min(1, Math.max(0, (t - 0.48) / 0.36));
    if (t >= 0.48 && t < 0.84) state.hit = { x: -47, y: -71, w: 38, h: 62 };
  } else if (kind === 'cyclops') {
    state.frame = t < 0.08 ? 0 : t < 0.32 ? 1 : t < 0.72 ? 2 : t < 1.26 ? 3 : 0;
    const age = t - 0.72;
    if (age >= 0 && age < 0.76) {
      const x = -45 - 210 * age;
      const y = -106 - 115 * age + 330 * age * age;
      state.effect = { id: 'stone', frame: 0, x, y, w: 24, h: 24 };
      state.hit = { x, y, w: 22, h: 22 };
    }
  } else if (kind === 'dragon-man') {
    state.frame = t < 0.12 ? 0 : t < 0.48 ? 1 : t < 2.48 ? 2 : t < 2.82 ? 3 : 0;
    if (t >= 0.48 && t < 2.48) {
      const w = Math.max(2, Math.round(192 * Math.min(1, (t - 0.48) * 5 + 0.05, (2.48 - t) * 7)));
      const x = -68 - w / 2;
      const y = -108;
      state.effect = { id: 'flame', frame: Math.floor((t - 0.48) * 16) % 8, x, y, w, h: 48 };
      state.hit = { x, y, w, h: 24 };
    }
  }
  return state;
}
