// Hand-written lines: boss conversation, rage-bait at boss health marks,
// enemy panic shouts and phase banter. No real franchise names anywhere.

export type Speaker =
  | 'chad' | 'boss' | 'hunter'
  | 'tentacle-alien' | 'horse-knight' | 'cyclops' | 'dragon-man' | 'mountain-goat' | 'guardian-crow';

export type ScriptLine = { who: Speaker; text: string };

export const SPEAKER_INFO: Record<Speaker, { name: string; profile: string; color: string }> = {
  chad: { name: 'CHAD', profile: 'profile/chad-revealed', color: '#ffcf4a' },
  boss: { name: 'DARK GIGA CHAD', profile: 'profile/dark-giga-chad', color: '#c78bff' },
  'tentacle-alien': { name: 'TENTACLE', profile: 'profile/tentacle-alien', color: '#f0c7d8' },
  'horse-knight': { name: 'HORSE KNIGHT', profile: 'profile/horse-knight', color: '#c9d6e8' },
  cyclops: { name: 'CYCLOPS', profile: 'profile/cyclops', color: '#b8e0a6' },
  'dragon-man': { name: 'DRAGON MAN', profile: 'profile/dragon-man', color: '#ff9c6b' },
  hunter: { name: 'THE HUNTER', profile: 'profile/hunter', color: '#9fd8ff' },
  'mountain-goat': { name: 'MOUNTAIN GOAT', profile: 'profile/mountain-goat', color: '#f2efe6' },
  'guardian-crow': { name: 'GUARDIAN CROW', profile: 'profile/guardian-crow', color: '#c7a6ff' },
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
  { who: 'boss', text: 'Impossible... I had... the bigger... muscles... on paper...' },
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
  'mountain-goat': ['BAAA!', 'Get off my mountain!', 'I headbutt rocks for fun!', 'Goats were here first!', 'My horns are not decorative!'],
  'guardian-crow': ['CAW! Trespasser!', 'The summit is sacred!', 'I see you, hoodie!', 'Spear goes brrr!', 'Nevermore... gains!'],
};

export const PHASE_INTRO: string[] = [
  'Day one. The dev calls this a "forest". It is three pictures and a dream. Let us go, player. Try to keep up.',
  'Phase 2. Same trees, darker tint. The dev discovered the color picker. Inspiring.',
  'Deep forest. It is dark so you cannot see the dev\'s placeholder art. Smart, actually. Only smart thing here.',
  'LEVEL 2. The dev drew a whole mountain at 3 a.m. instead of sleeping. Seek help. After this level.',
  'Summit air. Thin oxygen, thick traps. If your phone gets hot, that is my aura.',
];

export const PHASE_CLEAR: string[] = [
  'Cleared. A red door in a forest. The dev ran out of ideas at phase one. Walk in, player.',
  'Knights folded faster than the dev during a group project. Door is open.',
  'Room is empty. Something big is coming. Probably the dev\'s tech debt.',
  'Mid mountain: cleared. Red door on a mountain? Do not ask. The dev copy-pasted it from the forest.',
  'Summit is quiet. Too quiet. Hear that? Somebody is sharpening an axe.',
];

export const CHAD_HURT = [
  'Ow. That was almost a workout.',
  'Hey! Hands off the hoodie!',
  'Fine. Now I am motivated.',
];

export const CHAD_LOW_HP = 'Okay. Okay. Need rice. Or a banana. Or both.';


// ===================================================================== LEVEL 2
// Chad turns it up: way more roasting, and he knows he is in a game.

/** Plays after Dark Giga Chad falls, right before the mountain. */
export const LEVEL_TWO_TEASE: ScriptLine[] = [
  { who: 'chad', text: 'Wait. Credits are not rolling. Player, did you see a credits screen? Me neither.' },
  { who: 'chad', text: 'The dev added a LEVEL 2 during the hackathon. Of course they did. Sleep is for NPCs.' },
  { who: 'chad', text: 'Mountains, goats, a guy with an axe. Hold that keyboard tight, champ. We climb.' },
];

export const HUNTER_INTRO: ScriptLine[] = [
  { who: 'hunter', text: 'So the little hoodie climbed my mountain. Every goat up here answers to ME.' },
  { who: 'chad', text: 'Bro cannot walk. He just hops everywhere like a kangaroo with a mortgage. Player, look at him. LOOK.' },
  { who: 'hunter', text: 'I hunted bears. I hunted yetis. Today I hunt one oversized meme.' },
  { who: 'chad', text: 'Meme? I am THE meme. You are a side quest the dev drew in one evening.' },
  { who: 'hunter', text: 'Enough talk. My axe does not read text.' },
  { who: 'chad', text: 'Good, because this one is skippable. Press Z, player. Let us cook.' },
];

export const HUNTER_TAUNTS: { at: number; lines: ScriptLine[] }[] = [
  {
    at: 75,
    lines: [
      { who: 'chad', text: 'Quarter down. His health bar is shrinking faster than the dev\'s deadline.' },
      { who: 'hunter', text: 'Lucky hits. The mountain is on MY side.' },
    ],
  },
  {
    at: 50,
    lines: [
      { who: 'hunter', text: 'GOATS! CROWS! Rip this hoodie off the summit!' },
      { who: 'chad', text: 'Half health and he calls the petting zoo. Player, you seeing this?' },
    ],
  },
  {
    at: 25,
    lines: [
      { who: 'chad', text: 'Your beard is shaking, bro. Even your beard wants to leave.' },
      { who: 'hunter', text: 'I... have never... lost a hunt...' },
    ],
  },
  {
    at: 10,
    lines: [
      { who: 'chad', text: 'Last rep. Player, do not choke now. The whole subreddit is watching.' },
      { who: 'hunter', text: 'Who are you TALKING to?!' },
    ],
  },
];

export const HUNTER_DEFEAT: ScriptLine[] = [
  { who: 'hunter', text: 'The hunter... became... the hunted...' },
  { who: 'chad', text: 'Cliche last words. The dev must have been tired. Rest well, beard.' },
  { who: 'chad', text: 'Player. You climbed a whole mountain with a keyboard. Fine. I am a little proud. Do not make it weird.' },
  { who: 'chad', text: 'Now listen. THIS is the end of Level 2. There is no Level 3. Yet.' },
  { who: 'chad', text: 'The dev will only build Level 3 if this game HITS. Upvote. Comment. Share it. Make the dev panic-code again.' },
  { who: 'chad', text: 'No upvotes? Then I live on this mountain forever with the goats. Your choice. Choose wisely.' },
];

export const HUNTER_SUMMON_LINES = [
  'GOATS! To me!',
  'Crows! Take his eyes! Or at least his hoodie!',
  'The mountain answers my call!',
];

export const HUNTER_LEAP_MISS = [
  'Missed! You jump like the gravity setting is too high. Because it is. I checked.',
  'Big leap, no landing. Ten out of ten for drama though.',
  'You fly worse than your crows, bro.',
  'Shockwave dodged. Player, that was all you. I just looked good.',
];

export const HUNTER_LEAP_HIT = [
  'Ow. Okay. Player, the SPACE key exists. Biggest key you own. Use it.',
  'That stung. Who designed this boss? Oh right. The dev. Mean.',
];

/**
 * Fourth-wall chatter for level 2. Chad talks straight to the player, the dev,
 * Reddit and the hackathon. These fire on a short timer and on events.
 */
export const FOURTH_WALL: string[] = [
  'Hey, you. Yes, YOU holding the phone. Sit up straight. Posture is gains.',
  'Fun fact: none of this is real. Except my biceps. Those are real in my heart.',
  'If you are reading this instead of fighting, the goats are winning.',
  'Player, you keep staring at the health bar. It will not grow by itself. Neither will you.',
  'Somewhere a judge is watching this hackathon entry. Act cool. Flex on three.',
  'The dev wrote my lines at 2 a.m. You can tell, right? ...Right?',
  'You know you can pause, right? P. I do not pause. I am the pause.',
  'I can hear you smashing Z. Smash with purpose, player.',
  'Upvote this post or I start doing cardio. Nobody wants that.',
  'Imagine scrolling Reddit and finding a man this jacked. You are welcome.',
  'The crows are just tentacle aliens that got a glow up.',
  'Player, blink. You have not blinked in a while. Your eyes need rest days too.',
  'Goats were not in the plan. The dev just really likes goats. We do not judge. We roast.',
  'Sprint with C. Or Shift. The dev could not decide, so you get both.',
  'This text box covers part of the screen. Sorry. Actually no. Read my wisdom.',
  'If you die here I will tell everyone it was your Wi-Fi. Our secret.',
  'The leaderboard is real. Your score is public. Your mom can see it. No pressure.',
  'I see you thinking about closing this. Do not even think about it.',
  'They gave me a Level 2 but not a protein budget. Typical hackathon.',
  'Somebody tell the goats this is a family game. They keep headbutting below the belt.',
  'Food refills power. Meat refills power AND respect.',
  'I am not breaking the fourth wall. I am bench pressing it.',
  'Every time you get hit, a Redditor sighs. Probably.',
  'Hold SPACE for Leg Day. Tap SPACE for a little hop. Hold my protein for emotional support.',
  'The summit has no Wi-Fi. That is why the crows are so angry.',
  'Snow on a mountain? Bold creative choice by the dev. Truly visionary.',
  'Pro tip from a meme: just do not get hit. You are welcome.',
  'This is the final level. Not because the story ends. Because the dev ran out of time.',
  'Want a Level 3? Make this game blow up. Upvote. Comment. Tell your group chat. I need more goats to fight.',
];

/** Extra Chad roasts for Level 2 events. */
export const L2_KILL = [
  'Goat yeeted. Somebody screenshot that for the subreddit.',
  'Crow down. Caw caw, cry more.',
  'Another one off the mountain. Gravity is my spotter.',
  'That was a combo, player. Do not let it go to your head. Let it go to MY head.',
  'Bro respawned just to lose again.',
  'Unsubscribed from that goat.',
];

export const L2_HURT = [
  'Ow! Player, I felt that through the screen.',
  'Who is pressing the buttons? Blink twice if a cat is on the keyboard.',
  'A goat hit me. Delete this footage.',
  'Rude. The dev gave them horns AND attitude.',
  'Okay that one was my fault. Kidding. It was yours.',
];

export const L2_PICKUP_MEAT = [
  'Mountain meat. Protein from the source.',
  'Chef\'s kiss. Power refilled. Unlike the dev\'s sleep schedule.',
  'Meat on a mountain. Do not ask where it came from. Do not ask the goats.',
];

export const L2_HAZARD = [
  'Ice spikes. The dev drew those one tiny square at a time just to hurt me.',
  'Who puts spikes on a hiking trail?! Leave a one-star review.',
  'Cold. Sharp. Kind of like my comebacks.',
];
