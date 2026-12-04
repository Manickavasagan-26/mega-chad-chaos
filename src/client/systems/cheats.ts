// Secret cheat codes. Type them any time (the pause screen is easiest).
// Chad lets them slip in his chatter now and then, and roasts you for using them.

export type CheatId = 'mightchad' | 'allofone';

export const CHEAT_CODES: CheatId[] = ['mightchad', 'allofone'];

export type CheatState = { mightchad: boolean; allofone: boolean; used: boolean };

export const ALL_OF_ONE_MULT = 10;

export const CHEAT_ON_LINES: Record<CheatId, string[]> = {
  mightchad: [
    'MIGHTCHAD? You typed a cheat to survive a FOREST. Fine. Nobody can touch us now. Sad, though.',
    'Invincible mode, huh? My mom had to unlock that for me once. I was six.',
  ],
  allofone: [
    'ALLOFONE. Ten times the damage, zero times the dignity. Let us ride.',
    'You really needed x10? I was already overkill. Now I am a war crime against tentacles.',
  ],
};

export const CHEAT_OFF_LINES: Record<CheatId, string> = {
  mightchad: 'Cheat off. Welcome back to the real gym, champ.',
  allofone: 'Back to x1. Now earn it like the rest of us.',
};

/** Chad "accidentally" leaks a code. */
export const CHEAT_HINTS: string[] = [
  'Rumor says typing "mightchad" makes you unkillable. I never needed it. You might.',
  'Psst. "allofone". Ten times the damage. Do not tell my trainer.',
  'Some weaklings type "mightchad" when the dragon gets spicy. Just saying.',
  'Gym secret: type "allofone" and every punch hits like ten. Cheater.',
];

/** Collects typed letters and reports a code once its last letter lands. */
export function createCheatBuffer(onCode: (code: CheatId) => void) {
  let buffer = '';
  return (key: string) => {
    if (key.length !== 1 || !/[a-z]/i.test(key)) return;
    buffer = (buffer + key.toLowerCase()).slice(-16);
    for (const code of CHEAT_CODES) {
      if (buffer.endsWith(code)) {
        buffer = '';
        onCode(code);
      }
    }
  };
}
