# Mega Chad Chaos

A pixel-art brawler for Reddit (Devvit Web + Phaser 4). Chad hunts his way through three
forests, then fights Dark Giga Chad.

## Run it

| What | Command |
| --- | --- |
| Install | `npm install` |
| Local preview (no Reddit needed) | `npm run local`, then open http://localhost:5173/game.html |
| Local production build + preview | `npm run local:build` |
| Rebuild art and copy assets | `npm run assets` (Python 3 + Pillow) |
| Type check | `npm run type-check` |
| Devvit login | `npm run login` |
| Playtest on your test subreddit | `npm run dev` (runs `devvit playtest`) |
| Upload | `npm run deploy` |

The local preview has no server. Scores and stats fall back to `localStorage`.
On Reddit, they are stored in Redis: per-user best score, lifetime KOs, wins, and a top-10 leaderboard.

## Controls

| Key | Action |
| --- | --- |
| Left / Right | Move. You can keep moving and turn while punching or kicking |
| Up | Jump. Next to a crate: lift it |
| C + Left/Right | Sprint (drains power) |
| Z | Punch. Mash to alternate jab and cross. The 4th punch fires an energy fist if you have power |
| Hold Z | Power punch (10%) |
| X | Kick. Mash to alternate legs. The 3rd kick fires an energy kick if you have power |
| Hold X | Power kick (15%, pierces) |
| X in the air | Jump kick |
| Space | Tap: jump. Hold: the jump becomes the Leg Day leap: squat, high jump, ground quake (50% to enemies, 25% to the boss) |
| Z while carrying | Throw the crate |
| S | Flex: stuns 2 to 4 enemies on screen |
| P / Esc, M, H | Pause, mute, help |

Touch devices get an on-screen pad.

## Cheat codes

Type a code any time; the pause screen is easiest. Typing it again turns it off.
Chad leaks the codes now and then, and roasts you when you use them.

- `mightchad`: invincible, endless power
- `allofone`: x10 damage

Runs with a cheat switched on are not posted to the leaderboard.

## Pickups

- Rice: +50% HP, +25% power
- Banana: +50% power, +25% HP
- Cash: score
- Golden dumbbell: big score bonus

## Phases

1. Peaceful Forest (medium): tentacles, a few horse knights.
2. Medium Forest (hard): knights common, one cyclops.
3. Deep Forest (very hard): every enemy type, including dragons. Then the boss.

Each phase ends with a locked final wave. Clear it to open the red door. In phase 3 the boss arrives instead.

**Level 2** opens after Dark Giga Chad falls:

4. Mid Mountain (brutal): mountain goats charge with their horns. Level 1 enemies only trickle in.
5. Snowy Summit (insane): spear-wielding guardian crows plus goats, with a few level 1 enemies. Then **The Hunter**: he hops, swings an axe, kicks, and leaps across the arena. His landing sends out a shockwave, so jump it. He also calls in goats and crows.

Level 2 adds ice spikes, rock and snow ledges, and mountain meat (+35% HP and power). Chad roasts much more here and talks to the player, the dev and Reddit every few seconds.

The Level 2 art drafts live in `../Animations` subfolders. `tools/prep_level2.py` cleans them: it removes the haze, re-cuts the frames, matches the scale and aligns the feet. `npm run assets` runs it automatically. The new pixel objects are drawn in `tools/make_pixel_art.py`.
Every boss step shakes the ground. He looks down at Chad, then stomps. The stomp wave does 50% damage
unless you jump over it. He also summons reinforcements.

All numbers live in `src/client/config.ts`.

## Layout

- `src/client/scenes`: Preloader, Title, Play, Hud, End
- `src/client/entities`: Hero, Enemy (with the attack timelines ported from `Animations/enemys/attacks.js`), Boss
- `src/client/systems`: assets, controls (keyboard + touch), effects, WebAudio sound and music, roast picker, API client
- `src/server`: Hono routes for `/api/init` and `/api/run`
- `tools/make_pixel_art.py`: generates the new sprites into `../Animations/Effects` and `../Animations/Objects`
- `tools/sync_assets.py`: copies `../Animations` into `public/assets` and repacks sheets wider than 4096 px
