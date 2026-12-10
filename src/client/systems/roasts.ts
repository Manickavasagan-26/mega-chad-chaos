// Chad's roast picker. Lines come from data/chadRoasts.ts (hand-written pools).
// Each pool is a shuffle bag, so nothing repeats until the pool is used up, and a
// line sometimes gets a random opener or closer so it lands a bit differently.
import { CLOSERS, OPENERS, ROASTS, type RoastEvent } from '../data/chadRoasts';

export type { RoastEvent };

const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

/** Shuffle bag over a list: random order, no repeats until it runs out. */
export function createBag(lines: readonly string[]) {
  let bag: string[] = [];
  let last = '';
  return (): string | null => {
    if (!lines.length) return null;
    if (!bag.length) {
      bag = [...lines].sort(() => Math.random() - 0.5);
      // never the same line twice in a row across refills
      if (bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop() ?? '');
    }
    last = bag.pop() ?? '';
    return last;
  };
}

/** Wrap a line with a random Gen Z opener/closer now and then. */
export function spice(line: string): string {
  const r = Math.random();
  if (r < 0.2) return `${pick(OPENERS)} ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
  if (r < 0.4) return `${line} ${pick(CLOSERS)}`;
  return line;
}

export function createRoastPicker(cooldownMs = 9000) {
  const bags = new Map<RoastEvent, () => string | null>();
  let nextTime = 0;
  return (event: RoastEvent, nowMs: number, force = false): string | null => {
    if (!force && nowMs < nextTime) return null;
    let bag = bags.get(event);
    if (!bag) {
      bag = createBag(ROASTS[event]);
      bags.set(event, bag);
    }
    const line = bag();
    if (!line) return null;
    nextTime = nowMs + cooldownMs;
    return spice(line);
  };
}
