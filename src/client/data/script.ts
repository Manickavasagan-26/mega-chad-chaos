// Hand-written lines: boss conversation, rage-bait at boss health marks,
// enemy panic shouts and phase banter. No real franchise names anywhere.

export type Speaker = 'chad' | 'boss' | 'tentacle-alien' | 'horse-knight' | 'cyclops' | 'dragon-man';

export type ScriptLine = { who: Speaker; text: string };

export const SPEAKER_INFO: Record<Speaker, { name: string; profile: string; color: string }> = {
  chad: { name: 'CHAD', profile: 'profile/chad-revealed', color: '#ffcf4a' },
  boss: { name: 'DARK GIGA CHAD', profile: 'profile/dark-giga-chad', color: '#c78bff' },
  'tentacle-alien': { name: 'TENTACLE', profile: 'profile/tentacle-alien', color: '#f0c7d8' },
  'horse-knight': { name: 'HORSE KNIGHT', profile: 'profile/horse-knight', color: '#c9d6e8' },
  cyclops: { name: 'CYCLOPS', profile: 'profile/cyclops', color: '#b8e0a6' },
  'dragon-man': { name: 'DRAGON MAN', profile: 'profile/dragon-man', color: '#ff9c6b' },
};

export const BOSS_INTRO: ScriptLine[] = [
  { who: 'boss', text: 'So. YOU are the "hero" who emptied my whole forest.' },
  { who: 'chad', text: 'Emptied? I was spotting them. They kept dropping the weight.' },
  { who: 'boss', text: 'I am DARK GIGA CHAD. Forged from every leg day this game ever skipped.' },
  { who: 'chad', text: 'That explains the calves, big guy. Your quads are still buffering.' },
  { who: 'boss', text: 'Kneel, little hoodie, before I stomp you into a loading screen.' },
  { who: 'chad', text: 'Hood down. Let us find out whose pump survives the boss music.' },
];

/** Exchanged when the boss crosses each health mark (percent). */
export const BOSS_TAUNTS: { at: number; lines: ScriptLine[] }[] = [
  {
    at: 75,
    lines: [
      { who: 'chad', text: 'That is it? My warm-up set hits harder, and I skipped it.' },
      { who: 'boss', text: 'Insolent worm! I will crush your protein shaker!' },
    ],
  },
  {
    at: 50,
    lines: [
      { who: 'chad', text: 'Halfway down. You are sweating like a treadmill in January.' },
      { who: 'boss', text: 'MINIONS! Remove this hooded nuisance from my sight!' },
    ],
  },
  {
    at: 25,
    lines: [
      { who: 'chad', text: 'Your aura is flickering, bro. Did you pay the power bill or just flex at it?' },
      { who: 'boss', text: 'I... am... the FINAL boss...' },
    ],
  },
  {
    at: 10,
    lines: [
      { who: 'chad', text: 'Last rep, dark boy. Say goodnight to your gains.' },
      { who: 'boss', text: 'This is not... how the script... was written...' },
    ],
  },
];

export const BOSS_DEFEAT: ScriptLine[] = [
  { who: 'boss', text: 'Impossible... I had... the bigger... sprite sheet...' },
  { who: 'chad', text: 'Nowhere to run. Nowhere to hide. See you tomorrow.' },
];

export const BOSS_STOMP_MISS = [
  'Missed! You stomp like the floor owes you money.',
  'Big boots, zero aim. Classic skipped cardio.',
  'Earthquake? I have had stronger hiccups.',
  'You call that a stomp? My calves just yawned.',
];

export const BOSS_STOMP_HIT = [
  'Okay... THAT one counted as a rep.',
  'Ow. Rude. Still bigger biceps though.',
];

export const BOSS_SUMMON_LINES = [
  'RISE, my minions! Swarm him!',
  'Reinforcements! Somebody distract the hoodie!',
  'Get him! I am... catching my breath!',
];

export const ENEMY_PANIC: Record<string, string[]> = {
  'tentacle-alien': ['RUN!', 'Not the face!', 'He is not even sweating!', 'Mom!!'],
  'horse-knight': ['For the realm... I guess?', 'My shield is decorative!', 'Charge! ...maybe?'],
  cyclops: ['I only have ONE eye for this!', 'Boulder time!', 'I see you. Barely.'],
  'dragon-man': ['FEEL MY FLAME!', 'Do you even... burn?', 'Roasting is MY job!'],
};

export const PHASE_INTRO: string[] = [
  'Day one in the forest. Time to find some cardio partners.',
  'Thicker trees, thicker armor. Good. I needed resistance training.',
  'It is dark in here. Perfect lighting for veins.',
];

export const PHASE_CLEAR: string[] = [
  'Forest one: cleared. Door is open. Gains are permanent.',
  'Knights folded faster than a lawn chair. Onward.',
  'Room is empty. Something big is walking this way...',
];

export const CHAD_HURT = [
  'Ow. That was almost a workout.',
  'Hey! Hands off the hoodie!',
  'Fine. Now I am motivated.',
];

export const CHAD_LOW_HP = 'Okay. Okay. Need rice. Or a banana. Or both.';
