// Chad's hand-written roast lines (replaces the old 1000-line roasts.json).
// Targets: the dev, the game itself, the other characters and the player.
// Rules: Gen Z voice, plain words (no tech jargon), brutal but never mean about
// who someone is. Roast choices, not people. Pre-planned pools, picked at random
// without repeats, and sometimes wrapped in a random opener/closer.

export type RoastEvent =
  // moves
  | 'chase' | 'jump' | 'idle' | 'power' | 'lift' | 'throw' | 'hit' | 'stomp' | 'kick' | 'punch' | 'victory'
  // ambient targets
  | 'dev' | 'story' | 'game' | 'player'
  // player behaviour
  | 'combo' | 'spam' | 'hurt-lots' | 'afk' | 'low-hp' | 'pickup';

export const OPENERS = [
  'Bro.', 'Ngl,', 'Lowkey,', 'Fr fr,', 'Not gonna lie,', 'Bestie,', 'Okay so', 'Be so for real,', 'Chat,', 'Ayo,',
  'Hear me out:', 'Storytime:',
];

export const CLOSERS = [
  'No cap.', 'Skill issue.', 'L + ratio.', 'Touch grass.', 'It is giving broke.', 'Respectfully.', 'Cry about it.',
  'I said what I said.', 'Rent free.', 'Caught in 4K.', 'Mid.', 'Delulu.', 'Slay. Not you. Me.', 'Be fr.',
];

export const ROASTS: Record<RoastEvent, string[]> = {
  // ------------------------------------------------------------ the dev
  dev: [
    'The dev made this in one weekend and honestly? It shows. Every tree is crying.',
    'The dev said "it works on my computer" and went to sleep. Legend behaviour. Villain behaviour.',
    'The dev balanced these enemies by vibes. Zero math. Pure delusion.',
    'The sound effects are beeps. BEEPS. The dev went full 1985 and called it a style.',
    'The dev entered a hackathon with this. The confidence is the strongest thing in the game. Stronger than me. Almost.',
    'The dev tested this game exactly once. On easy. With cheats on. Then said "perfect".',
    'The dev wrote my lines at 3 a.m. That is why I am like this. Blame them.',
    'The dev drew my abs with more care than they plan their whole week.',
    'The dev gave the tentacle guy six arms and still forgot to give him a reason to live.',
    'Dev logic: "the game is too easy". Also dev: dies in phase one.',
    'The dev spent more time naming folders than studying for exams. Priorities: elite.',
    'The dev called this a "brawler". Bro, it is a man in a hoodie arguing with a forest.',
    'Fun fact: the dev cannot do one push-up. They drew me out of pure jealousy.',
    'The dev watched one meme and built a whole game around it. Imagine the damage with two memes.',
    'The dev thinks "balance" is something you do on one leg. It shows.',
    'Every enemy here has the dev\'s exact energy: loud, confused, and running at the wrong time.',
  ],
  // ------------------------------------------------- the build (dev sessions)
  story: [
    'True story: the dev told their AI helper to talk in "caveman mode". The dev. Asked a robot. To be a caveman.',
    'The dev\'s favourite line while making this: "give the command, I do it myself." Then asked "what next?" Four times.',
    'The dev clicked "Sign in" and Reddit said "Internal Server Error". Even Reddit needed a minute before letting this game in.',
    'The dev archived their OWN game by accident. Then asked to upload it again "from first". Speedrun of losing your homework.',
    'The upload failed so many times the dev started taking it personally. The upload button was the real final boss.',
    'The dev said Leg Day killed the boss in one hit. It did. Because the dev had the x10 cheat on. Then blamed ME.',
    'The dev complained the jump was a few milliseconds late. Bro feels milliseconds but not deadlines.',
    'My walk used to shake. I walked like a phone on vibrate for a whole day. The dev called it "a small issue".',
    'The dev typed "roosting" instead of "roasting". So technically I am a chicken now. Cluck. Respectfully.',
    'The dev got this idea scrolling Instagram memes. Most people scroll and laugh. This one scrolled and made ME. Scary.',
    'The dev asked for "x10 roasting". You asked for this, dev. Hold still.',
    'The dev typed "stop all the task, I do it myself". Came back ten minutes later. Classic main character moment.',
    'The dev named the crow "Gaudian". The crow is now having an identity crisis on a mountain.',
    'The dev wanted a cover picture. Then a video. Then a GIF. Then smaller. Then wider. The robot asked for a holiday.',
    'The dev fought a "file must be under 3 MB" rule harder than I fought the final boss.',
    'The dev asked "where do I find my game in the community?" Bro lost his own game. On his own page.',
    'Sprint used to be Shift. Then the dev wanted C. Now it is both. Commitment issues, but make it a control scheme.',
    'Leg Day was too slow. Then the jump was too slow. Then it was perfect. Goldilocks with a keyboard.',
    'The dev said "power recharges too fast, game too easy". Bro nerfed ME. His own creation. Betrayal arc.',
    'The dev made a whole folder just for the first boss. Organizing files instead of sleeping. Living the dream.',
    'First hackathon, student, no sleep, and they still spent an hour making a goat look angry. Respect the priorities.',
    'The dev wrote "Enviroment" on a folder. One letter missing. Just like the hours of sleep. Missing.',
    'The dev said "the hardest part was uploading". Not the game. Not the art. The upload. Iconic.',
    'Everyone else at this hackathon built tools that help people. The dev built me. You are welcome, world.',
  ],
  // ------------------------------------------------------------ the game
  game: [
    'This forest has one bush and a LOT of confidence. Same bush. Fifth time. I counted.',
    'The music is one song on loop. I know every note. I hear it in my sleep. I do not sleep.',
    'A red door in the middle of a forest. Nobody questioned this. Nobody.',
    'Enemies drop cash when they die. This economy is a crime and I am the bank.',
    'Rice heals half your health. Doctors hate this one trick.',
    'The how-to-play screen? You skipped it. I saw you. Everybody skips it. The dev cried.',
    'This is a game. On Reddit. At this hour. You could be sleeping. Think about your choices.',
    'The final boss is just me in dark mode. The dev ran out of ideas AND colours.',
    'Graphics so retro my eyes asked to go back to 1995.',
    'Mushrooms are banned in this forest. Legal reasons. Do not ask.',
    'The cheat codes are hidden in my dialogue. The dev thinks that is clever. It is not. Okay it is a little.',
    'A whole game and the only thing with real backstory is my hoodie.',
  ],
  // ------------------------------------------------------------ the player
  player: [
    'You good? You have been walking like your brain is still loading.',
    'Player, real question: is that your main hand or are you using your elbow?',
    'You play like the tutorial is still running.',
    'I can feel you holding the arrow key like it owes you money.',
    'Be honest. You are playing this in class. Your teacher is right behind you.',
    'You have the reaction time of a phone update at 2%.',
    'Bro is button mashing with the confidence of a CEO and the skill of an intern.',
    'Player, drink water. Your gameplay looks thirsty.',
    'Imagine having a hero this jacked and STILL playing like that.',
    'Who taught you to fight? A cereal box?',
    'You are not the main character. I am. You are the remote control.',
    'Hey. Yes you. Sit up. Your posture is giving shrimp.',
    'Quick poll: are you winning, or just existing loudly?',
    'You missed that punch so hard the enemy felt sorry for you.',
    'Upvote this post and I will roast you 10 percent gentler. Maybe. Probably not.',
    'Comment your score. I will be disappointed in all of them equally.',
    'You blinked. I saw it. That is where your health went.',
  ],
  // ------------------------------------------------------------ moves
  chase: [
    'Sprinting like the dev sprinting to finish before the hackathon deadline. Too late, bro.',
    'Zoomies activated. Brain not.',
    'Running past enemies is not a strategy. It is cardio with extra steps.',
    'You sprint like there is a prize. There is not. Calm down.',
  ],
  jump: [
    'Jump. Wow. The one thing the dev got right on the first try. Actually the fourth.',
    'That jump had the energy of a Monday morning.',
    'Air time so mid even gravity yawned.',
    'You jump like you are scared of the floor. Fair. The floor is suspicious.',
  ],
  idle: [
    'Hello? Player? Did you leave to watch TikTok? I can tell.',
    'Standing still. Wow. Cyclops-level strategy.',
    'Not moving in a fighting game. The disrespect. The audacity. The vibe.',
    'I am flexing alone in a forest because you left. This is your fault.',
    'Bro paused the vibes, not the game.',
  ],
  afk: [
    'Hello? Player? Did you leave to watch TikTok? I can tell.',
    'Okay you clearly left. I will tell the enemies you are shy.',
    'You went to get snacks without me. Unforgivable. Bring rice.',
  ],
  power: [
    'Flex check. Unlike this game, this actually works first try.',
    'Look at these veins. Better planning than the whole game.',
    'Power move. Something the player has never done in real life.',
  ],
  lift: [
    'Lifting a crate. Heavier than the dev\'s to-do list, lighter than my ego.',
    'Crate acquired. Finally someone in this game carrying something besides me carrying you.',
  ],
  throw: [
    'YEET. Special delivery for whoever designed these enemies.',
    'Crate thrown. Better aim than the dev\'s life choices.',
  ],
  hit: [
    'Ow. Okay, who balanced this? The dev? Figures.',
    'I took that hit because YOU did not dodge. Group project energy.',
    'That hurt my pride more than my health. Both are your fault.',
    'Player, the jump button exists. It is SPACE. The biggest key on the board.',
  ],
  stomp: [
    'Leg day! The only day the dev skipped.',
    'Earthquake. Somewhere the dev just spilled their energy drink.',
  ],
  kick: [
    'Kick. Cleaner than the dev\'s room.',
    'Sweep. Like the dev sweeps problems under the rug.',
    'Kicked so hard they got sent back to the drawing board. Literally. The dev has to redraw them.',
    'That kick was louder than the dev\'s keyboard at 3 a.m.',
    'Kick landed. Player did something right. Screenshot it, it will not happen again.',
  ],
  punch: [
    'Jab jab. Like the dev\'s typing: fast, wrong, and loud.',
    'Punch landed. First thing in this game to arrive on time.',
    'That punch had more impact than the dev\'s entire résumé.',
    'One punch. Zero thoughts. Peak gameplay.',
    'Bonk. Straight to enemy jail.',
  ],
  victory: [
    'Another one deleted. Like the dev\'s group chat messages after midnight.',
    'Down bad. Down permanently.',
    'That enemy had three moves of personality and lost all three.',
    'Ratio\'d by a hoodie.',
    'Come back? With this budget? Not a chance.',
    'Gone. Reduced to atoms. Reduced to a meme.',
  ],
  // ------------------------------------------------------------ player behaviour
  combo: [
    'Combo! Look at you, doing the bare minimum loudly.',
    'Nice combo. My grandma does that with the TV remote.',
    'Combo going up. Your grades still not.',
    'Oh you are COOKING now. Barely. Microwave level.',
  ],
  spam: [
    'Stop smashing Z, the key has feelings. And a family.',
    'Button mashing is not a personality, bestie.',
    'Your keyboard just asked me for help. Blink twice, keyboard.',
  ],
  'hurt-lots': [
    'You are getting farmed. By a TENTACLE. Log off.',
    'Three hits in a row? You are not playing, you are being played.',
    'Player, are you okay? Blink twice if your cat is holding the keyboard.',
    'Bro is a punching bag with a hoodie. Dodge. Please. I am begging.',
  ],
  'low-hp': [
    'Low health because SOMEONE did not pick up the rice. Look at me. Look at the rice.',
    'I am dying and the dev did not even add dramatic slow motion. Cheap.',
    'If I go down, I am haunting your search history.',
  ],
  pickup: [
    'Food. The only thing in this game with actual nutrition.',
    'Banana acquired. Brain food for the brain the player is missing.',
    'Rice. The dev\'s entire diet during this hackathon.',
  ],
};

/** Roasts aimed at the other characters, by enemy kind. */
export const ENEMY_ROASTS: Record<string, string[]> = {
  'tentacle-alien': [
    'Tentacle guy has six arms and still cannot land a hit. Couldn\'t be me. I have two and they both work.',
    'Calamari with anxiety.',
    'This alien flew across the galaxy to get folded by a hoodie. Tragic.',
  ],
  'horse-knight': [
    'Horse knight is half horse, half knight, zero threat.',
    'Bro brought a shield to a flex fight.',
    'That armor is cosplay. I can see the cardboard.',
  ],
  cyclops: [
    'Cyclops has one eye and zero aim. That is why he throws like that.',
    'Big guy, small plan, one eye. Triple threat of L.',
    'He throws rocks because he cannot afford a personality.',
  ],
  'dragon-man': [
    'Dragon man breathes fire and his hottest take is "please don\'t hit me".',
    'Spicy lizard. Mild threat.',
    'He is roasting ME? Bro thinks he is the main character.',
  ],
  'mountain-goat': [
    'Goat. G.O.A.T. Greatest Of All Time at losing to me.',
    'This goat headbutts rocks for fun and still lost to a hoodie.',
    'Goat came down the mountain to catch these hands. Delivery complete.',
  ],
  'guardian-crow': [
    'A crow with a spear. The dev really said "what if bird, but angry".',
    'Caw caw, cry more.',
    'Crow guards the summit like the dev guards their sleep schedule. Badly.',
  ],
  boss: [
    'Dark Giga Chad is just me with a dark mode filter. Knockoff.',
    'He is the final boss of skipping leg day. Look at those calves.',
  ],
};
