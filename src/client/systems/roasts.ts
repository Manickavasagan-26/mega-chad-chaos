// Chad's roast picker (ported from Animations/Dialogue/roast-picker.mjs).
import roastData from '../data/roasts.json';

export type RoastEvent =
  | 'chase' | 'jump' | 'idle' | 'power' | 'lift' | 'throw' | 'hit' | 'stomp' | 'kick' | 'victory' | 'punch';

type Line = { id: string; event: string; theme: number; text: string };

const lines = roastData as Line[];

export function createRoastPicker(cooldownMs = 9000) {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const pool = groups.get(line.event) ?? [];
    pool.push(line);
    groups.set(line.event, pool);
  }
  const used = new Set<string>();
  const recentThemes: number[] = [];
  let nextTime = 0;

  return (event: RoastEvent, nowMs: number, force = false): string | null => {
    const pool = groups.get(event);
    if (!pool?.length || (!force && nowMs < nextTime)) return null;
    let fresh = pool.filter((l) => !used.has(l.id));
    if (!fresh.length) {
      for (const l of pool) used.delete(l.id);
      fresh = pool;
    }
    let choices = fresh;
    for (let length = Math.min(3, recentThemes.length); length > 0; length--) {
      const recent = recentThemes.slice(-length);
      const candidates = fresh.filter((l) => !recent.includes(l.theme));
      if (candidates.length) {
        choices = candidates;
        break;
      }
    }
    const line = choices[Math.floor(Math.random() * choices.length)];
    if (!line) return null;
    used.add(line.id);
    recentThemes.push(line.theme);
    if (recentThemes.length > 3) recentThemes.shift();
    nextTime = nowMs + cooldownMs;
    return line.text;
  };
}
