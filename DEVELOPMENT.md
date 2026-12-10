# 🛠️ Developer Guide: Continuing Mega Chad Chaos

Welcome! This guide is for anyone who wants to **keep building this game**. It explains how the code is organized, how the main systems work, and gives step-by-step recipes for common jobs like adding an enemy, a stage, a boss or Level 3.

> New here? Read sections 1 to 3 first. Then jump to [Recipes](#7-recipes-common-jobs) for whatever you want to build.

---

## 📚 Contents

1. [Setup](#1-setup)
2. [The big picture](#2-the-big-picture)
3. [Folder and file guide](#3-folder-and-file-guide)
4. [How the main systems work](#4-how-the-main-systems-work)
5. [Art and assets](#5-art-and-assets)
6. [Server and leaderboard](#6-server-and-leaderboard)
7. [Recipes (common jobs)](#7-recipes-common-jobs)
8. [Testing and debugging](#8-testing-and-debugging)
9. [Publishing to Reddit](#9-publishing-to-reddit)
10. [Gotchas: read before you get stuck](#10-gotchas-read-before-you-get-stuck)
11. [Code style rules](#11-code-style-rules)
12. [Ideas for what to build next](#12-ideas-for-what-to-build-next)

---

## 1. Setup

**You need:**
- [Node.js](https://nodejs.org) **24 or newer**.
- *Optional:* Python 3 with `Pillow`, `numpy` and `scipy`. You only need these to rebuild the art.
- *Optional:* a Reddit account, to test inside Reddit.

```bash
git clone https://github.com/Manickavasagan-26/mega-chad-chaos.git
cd mega-chad-chaos
npm install
npm run local        # opens http://localhost:5173/game.html
```

The local preview runs **without Reddit**. When the `/api` server is missing, the game saves scores in the browser (`localStorage`). Saving a `.ts` file reloads the game.

| Command | What it does |
| --- | --- |
| `npm run local` | Local preview without Reddit (port 5173) |
| `npm run local:build` | Production build, then preview it (port 4173) |
| `npm run type-check` | TypeScript check. **Run before every commit** |
| `npm run lint` | ESLint check |
| `npm run build` | Build the Reddit version into `dist/` |
| `npm run login` | Log in to Devvit (Reddit developer tools) |
| `npm run dev` | Playtest inside your test subreddit (`devvit playtest`) |
| `npm run deploy` | Type-check, lint, then upload to Reddit |
| `npm run launch` | Deploy, then publish |
| `npm run assets` | Rebuild the art. ⚠️ Read [section 5](#5-art-and-assets) first! |

---

## 2. The big picture

The game is a **Phaser 4** app written in **TypeScript**. It is bundled by **Vite** and runs inside a Reddit post through **Devvit Web**. A small **Hono** server stores scores in **Redis**.

```mermaid
flowchart TD
    subgraph Reddit post
      S[splash.html<br/>small card in the feed] -->|tap| G[game.html<br/>full game]
    end
    G --> P[Preloader] --> T[Title] --> PL[Play]
    PL <-->|events| H[Hud]
    PL --> E[End]
    E -->|POST /api/run| SV[Hono server]
    T -->|GET /api/init| SV
    SV --> R[(Redis)]
```

### Scenes (the "chapters" of the game)

| Scene | File | Job |
| --- | --- | --- |
| `Preloader` | `scenes/Preloader.ts` | Loads every image (`preloadAll`) and makes the animations (`createAnims`) |
| `Title` | `scenes/Title.ts` | Menu, How-to-Play popup, stage select (keys 1-5 for stages you have already reached) |
| `Play` | `scenes/Play.ts` | **The whole fight**: world, spawning, combat, bosses, pickups, dialogue triggers |
| `Hud` | `scenes/Hud.ts` | Runs **on top of** Play: health/power bars, dialogue box, banners, pause menu, touch pad |
| `End` | `scenes/End.ts` | Victory / K.O. screen, sends the score, shows the leaderboard |

**Play and Hud talk through events.** Play never draws UI itself. It calls `this.events.emit(...)` and Hud listens:

| Event | Sent by | Meaning |
| --- | --- | --- |
| `say` | `play.say(who, text)` | One chat line. It can be dropped if a cutscene is running |
| `script` | `play.runScript(lines, blocking, onLine?, onDone?)` | A conversation. `blocking = true` freezes the fight until the player clicks through |
| `banner` | `play.events.emit('banner', title, sub, hint)` | Big text in the middle of the screen |
| `bossbar` | `emit('bossbar', visible, name?)` | Show or hide the boss health bar |
| `combo` | `emit('combo', n)` | Combo counter |
| `toast` | `emit('toast', text)` | Small pop-up message |

### One frame of the game (`Play.update`)
Every frame, in this order:
1. Controls are read.
2. Chad, then each enemy, then the boss update.
3. Projectiles, thrown crates, pickups and hazards are checked.
4. The stomp shockwave updates.
5. Spawning runs, then the **mode** is checked (see 4.2).
6. The camera follows.

---

## 3. Folder and file guide

```text
mega-chad-chaos/
├── src/
│   ├── client/                      # the game (runs in the browser / Reddit post)
│   │   ├── config.ts                # ⚙️ ALL tuning numbers + the list of stages (PHASES)
│   │   ├── game.ts / game.html      # starts Phaser, lists the scenes
│   │   ├── splash.ts / splash.html  # the small preview card in the Reddit feed (keep it light!)
│   │   ├── scenes/                  # Preloader, Title, Play, Hud, End
│   │   ├── entities/
│   │   │   ├── Hero.ts              # Chad: movement, attacks, power, Leg Day, crates
│   │   │   ├── Enemy.ts             # one class for all normal enemies (a "mood" machine)
│   │   │   ├── enemyAttacks.ts      # attack timelines per enemy (frame, hit box, effects)
│   │   │   ├── Boss.ts              # Level 1 boss: Dark Giga Chad
│   │   │   └── Hunter.ts            # Level 2 boss: The Hunter
│   │   ├── systems/
│   │   │   ├── assets.ts            # what images load, their frame sizes, all animations
│   │   │   ├── controls.ts          # keyboard + touch → actions (left, punch, legday...)
│   │   │   ├── fx.ts                # sparks, dust, vapor, floating text, warnings
│   │   │   ├── sfx.ts               # all sound + music, made live with WebAudio
│   │   │   ├── cheats.ts            # secret codes
│   │   │   ├── roasts.ts            # picks Chad's lines (random, no repeats)
│   │   │   └── api.ts               # talks to the server (falls back to localStorage)
│   │   └── data/
│   │       ├── chadRoasts.ts        # Chad's joke lists, sorted by situation
│   │       └── script.ts            # boss conversations, taunts, enemy shouts, stage intros
│   ├── server/                      # Hono server (runs on Reddit)
│   │   ├── index.ts                 # mounts /api and /internal
│   │   ├── routes/api.ts            # GET /api/init, POST /api/run (Redis)
│   │   ├── routes/menu.ts           # mod menu: "Create Mega Chad Chaos post"
│   │   ├── routes/triggers.ts       # on app install
│   │   └── core/post.ts             # creates the game post
│   └── shared/api.ts                # request/response types used by client AND server
├── public/assets/                   # every picture the game uses (committed to git)
├── tools/                           # Python art scripts
├── devvit.json                      # Reddit app config: entry points, menu, server, dev subreddit
├── vite.config.ts                   # Reddit build
└── vite.local.config.ts             # local preview build
```

---

## 4. How the main systems work

### 4.1 Stages (`PHASES` in `config.ts`)

Every stage is one object in the `PHASES` array. Its index (0, 1, 2, …) is its stage number in code.

| Field | Meaning |
| --- | --- |
| `id`, `level`, `stage` | Numbers shown to the player ("LEVEL 2 - PHASE 1") |
| `name`, `subtitle`, `difficulty` | Banner text |
| `env` | Background set: `least-jungle`, `medium-jungle`, `deep-jungle`, `mid-mountain`, `snowy-summit` |
| `length` | World width in pixels. The **arena** is the last 1160 px |
| `dmgScale`, `speedScale`, `cooldownScale` | Make enemies hit harder, move faster, attack more often |
| `maxAlive` | Most enemies allowed on screen at once |
| `groups` | `{ at, kinds, side }`: when Chad walks past x = `at`, spawn these enemies |
| `trickle` | *(optional)* `{ everyMs, kinds }`: extra random enemies on a timer while walking |
| `finalWave` | Enemies that drop from the sky when Chad enters the arena |
| `music` | Track number in `sfx.ts` |
| `boss` | *(optional)* `'dark-giga-chad'` or `'hunter'`. No boss = a red door opens instead |

The stage **flows** like this:
1. Walk right through the groups.
2. Enter the arena (the camera locks there).
3. Survive the **final wave**.
4. Either the **door** opens (walk in to reach the next stage), or the **boss** arrives.

### 4.2 Play modes (the stage's state)

`Play.mode` is one of:

`play` → `wave` → `cleared` (door open) → `transition` (next stage)

or, for a boss stage:

`play` → `wave` → `boss-enter` → `boss-intro` → `boss` → `boss-dead` → End screen, or a door if more stages follow.

There is also `dead` when Chad dies. The wave ends only when **nothing is alive and nothing is queued**. Enemies stuck outside the arena are dropped back in automatically (`rescueStragglers`), so they can't block the door.

### 4.3 Damage

All damage numbers are **percent of the target's max health**: 100 = dead.
- **Chad hitting enemies:** melee hits are multiplied by the enemy's `toughness`. Leg Day, projectiles and crates are not.
- **Chad hitting bosses:** melee does half.
- **Enemies hitting Chad:** `attackDamage × phase.dmgScale`.

The cheat `allofone` multiplies Chad's damage by 10. It goes through `Play.dmgMult`.

### 4.4 Chad (`Hero.ts`)

- **States:** `normal`, `attack`, `airkick`, `cast`, `squat`, `legday`, `legland`, … and `cutscene`.
- Every move costs **power** (`HERO.cost`). Power refills slowly (`staminaRegen`). Food refills it fast.
- **Hold detection:**
  - Holding Z or X for `HERO.holdMs` gives a power punch or power kick.
  - Tapping Space jumps right away. If Space is still held after `HERO.legDayHoldMs`, the jump turns into Leg Day.
- Chad's sprite sheets are **160×160**, with his feet at row 152 (origin `0.5, 152/160`).

### 4.5 Enemies (`Enemy.ts` + `enemyAttacks.ts`)

One class handles every normal enemy. Its states are:

`enter` → `chase` → `attack` → back to `chase`, plus `hurt`, `react` (knocked flying), `stunned`, `dying` and `dead`.

- **Attacks are timelines.** `sampleAttack(kind, t)` says, for time `t` seconds into the attack:
  - which frame to show,
  - where the hit box is (`x` is negative = in front of the enemy, `y` is up from the feet),
  - which effect to draw.
- **Charging enemies** (horse knight, goat, crow) also slide forward. That is set in the `CHARGE` table.
- **Sheets:** each sheet is **256×192 per frame**, feet at row 184, and the art **faces left**. The game flips the sprite when the enemy faces right.

### 4.6 Bosses (`Boss.ts`, `Hunter.ts`)

`Play` treats any boss through the same shape:
- **Properties:** `x`, `alive`, `vulnerable`, `container`.
- **Methods:**
  - `hurtbox()`
  - `enter(targetX)`
  - `startFight(now)`
  - `takeDamage(pct, { melee, heavy })`
  - `update(now, dt)`
  - `destroy()`

**Bosses call back into Play:**

| Call | When |
| --- | --- |
| `play.onBossArrived()` | The boss finished walking in. Starts the intro conversation |
| `play.bossStompImpact(x, dmg?, color?)` | A ground shockwave. Jump to dodge |
| `play.bossSummon()` | Calls in helpers (each boss has its own squad) |
| `play.onBossDamaged(before, after)` | Health changed. Triggers taunts at 75 / 50 / 25 / 10% |
| `play.onBossKilled()` / `play.onBossDeathAnimDone()` | Death and ending |

`Play.startBoss()` picks which boss class to create from `phaseDef.boss`.

### 4.7 Dialogue and roasts

**Speakers** are listed in `data/script.ts`:
- `Speaker` is the type, and `SPEAKER_INFO` holds each speaker's name, portrait and colour.
- Portraits are 128×128 PNGs in `public/assets/profiles/`.

**Fixed conversations** also live in `script.ts`: boss intros, taunts, defeats, stage intros and clears, and enemy shouts (`ENEMY_PANIC`).

**Chad's random jokes** live in `data/chadRoasts.ts`. They are sorted into buckets (`RoastEvent`):

| Bucket | When it is used |
| --- | --- |
| `dev`, `story`, `game`, `player` | Background chatter |
| `punch`, `kick`, `jump`, `hit`, … | Moves |
| `combo`, `spam`, `hurt-lots`, `afk`, `low-hp`, `pickup` | Reactions to the player |
| `ENEMY_ROASTS[kind]` | Jokes about each enemy type |

`systems/roasts.ts` picks a random line without repeats (a "shuffle bag"). Sometimes it adds an opener (`OPENERS`) or a closer (`CLOSERS`).

**How often Chad talks:**
- Level 1: a joke every ~9 s (`ambientRoast`).
- Level 2 (`Play.loud`): roughly every 7 s (`fourthWall`), and the cooldowns are shorter.

**House rule:** jokes make fun of what people *do*, never who they *are*.

### 4.8 Controls (`controls.ts`)

`KEYMAP` maps keys to actions. To rebind a key, edit it there.
- Taps are latched from raw `keydown` events, so a very quick tap between two frames is never lost.
- Use `controls.pressed(action)` for "just pressed" and `controls.down(action)` for "held".
- The touch pad (built in `Hud.ts`) feeds the same actions.

### 4.9 Sound (`sfx.ts`)

There are **no audio files**. Everything is made with WebAudio oscillators.
- Sound effects are small methods: `sfx.punch()`, `sfx.stomp()`, …
- Music is a list of `TRACKS`. Each track has a tempo, a wave type and 16-step bass and lead patterns (MIDI note numbers, `0` = rest). Tracks 0-2 are the forests, 3 is boss 1, 4 is the mountain and 5 is boss 2.

---

## 5. Art and assets

**Every image the game uses is committed in `public/assets/`.** To use a new image:
1. Put the PNG there.
2. Register it in `systems/assets.ts`: `SHEETS` for animated sheets (with frame size), `IMAGES` for single images.
3. Add an animation to `ANIMS` if it needs one.

| Folder | Content | Frame size |
| --- | --- | --- |
| `chad/` | Chad's moves | 160×160 |
| `enemies/<kind>/<action>.png` | idle, walk, jump, attack, hit, fly, fall, stand, death | 256×192 |
| `boss/level-1-boss/` | Dark Giga Chad body + aura | 288×320 |
| `boss/level-2-boss/` | The Hunter: idle, axe, kick, hit, death, jump, leap | 400×400 |
| `env/<env>/` | `background.png` + `block.png` (ground tile) | — |
| `objects/`, `effects/` | Props, pickups, hit sparks, dust… | Various |
| `profiles/` | Dialogue portraits | 128×128 |

### ⚠️ The art scripts (`npm run assets`)

`npm run assets` runs three scripts:
- `tools/make_pixel_art.py` draws effects and objects.
- `tools/sync_assets.py` copies the original art library into `public/assets`.
- `tools/prep_level2.py` cleans the Level 2 drafts.

**They read from a folder called `../Animations` next to the repo. That folder is NOT in git.** Also, `sync_assets.py` **deletes `public/assets` first**.

So:
- **Don't have `../Animations`?** Don't run `npm run assets`. Edit and add PNGs in `public/assets` directly.
- **Ran it by mistake?** Restore the art with `git checkout -- public/assets`.
- **Have the art library?** Then the scripts are the source of truth. Put new art in `../Animations` and run `npm run assets`.

What `prep_level2.py` does to raw drawings:
- removes haze,
- cuts each pose apart even when weapons overlap,
- scales all actions to the same size,
- mirrors them to face left,
- lines up feet and body so animations don't wobble.

It's a good tool to reuse for new characters.

---

## 6. Server and leaderboard

| Route | Does |
| --- | --- |
| `GET /api/init` | Returns the Reddit username, their stats and the top-10 leaderboard |
| `POST /api/run` | Saves a finished run. Updates best score, runs, KOs and wins |

**Redis keys:**
- `mcc:leaderboard`: a sorted set of best scores.
- `mcc:user:<name>`: a hash with `best`, `totalKills`, `wins` and `runs`.

The server caps silly values (`MAX_SCORE`, `MAX_KILLS_PER_RUN`). Runs with cheats on are never sent. Request and response types live in `src/shared/api.ts`: change them there and both sides stay in sync.

---

## 7. Recipes (common jobs)

### ⚖️ Make the game easier or harder
Edit `config.ts`:
- `HERO.damage` and `HERO.cost` for Chad.
- `ENEMY[kind]` for each enemy.
- Each phase's `dmgScale`, `maxAlive`, `groups`, `trickle` and `finalWave`.

No other file needs changing.

### 🐺 Add a new enemy
1. **Art:** make 9 sheets in `public/assets/enemies/<kind>/`: `idle`, `walk`, `jump`, `attack`, `hit`, `fly`, `fall`, `stand`, `death`. Use 256×192 frames, facing left, feet on row 184.
2. **Register it:** add `<kind>` to the `EnemyKind` type and to `ENEMY_KINDS` in `config.ts`. Then add its stats to `ENEMY`. Loading and animations are automatic.
3. **Attack:**
   - In `enemyAttacks.ts`, add a branch in `sampleAttack` with frames and a hit box.
   - Set its length in `attackDuration`.
   - If it charges forward, add it to `CHARGE`.
4. **Spawn it:** use it in a phase's `groups`, `trickle`, `finalWave`, or in a boss summon squad (`Play.bossSummon`).
5. **Voice:** add shouts to `ENEMY_PANIC` (`script.ts`) and jokes to `ENEMY_ROASTS` (`chadRoasts.ts`).
6. *(Optional)* For a portrait, add `profiles/<kind>.png`, add the id to `PROFILES` in `assets.ts`, and add a `Speaker` entry.

### 🏞️ Add a new stage
1. Add a `PhaseDef` to `PHASES` in `config.ts`.
2. For a new background, add `env/<name>/background.png` and `block.png`. Then:
   - add `<name>` to the `env` type,
   - add it to `ZONES` in `assets.ts`,
   - if it's a large painted background like the mountains, handle it in `isMountain` or add a similar check. `Play.buildBackdrop` and `End.ts` use it to decide how to draw.
3. Add intro and clear lines to `PHASE_INTRO` and `PHASE_CLEAR` in `script.ts`. They are indexed by stage number.
4. In `Title.ts`, the stage-select hotkeys (`ONE` to `FIVE`) need a new entry for stage 6 and up.

### 🗻 Start Level 3
1. Add new `PHASES` entries with `level: 3` (see "Add a new stage").
2. The Hunter fight currently ends the game. `onBossDeathAnimDone` already opens a door instead when more stages exist. Update `HUNTER_DEFEAT` in `script.ts`: it says "there is no Level 3, yet".
3. Update the "LEVEL 3 only gets made if…" text in `End.ts`.
4. Give the final stage a boss (see the next recipe).
5. The "level up" banner is automatic: `openDoor` shows `LEVEL N UNLOCKED` when the next stage's `level` is higher.

### 👹 Add a new boss
1. Copy `entities/Hunter.ts` as a template. It is a small, self-contained boss with an action loop (`choose()`).
2. Keep the same public shape (section 4.6).
3. Load its sheets in `assets.ts`.
4. Add a new value to `PhaseDef['boss']`.
5. In `Play.ts`:
   - create it in `startBoss()`,
   - widen the `boss` field type (`Boss | Hunter | YourBoss`),
   - pick its intro, taunts, defeat and summon lines where `this.hunting` is used today.
6. Add a speaker for it in `SPEAKER_INFO` and its lines in `script.ts`.
7. *(Optional)* Add a music track in `sfx.ts` and use it in `onBossArrived`.

### 🎤 Add jokes
Add strings to any bucket in `data/chadRoasts.ts`, or a new key to `ENEMY_ROASTS`. Nothing else to wire. To add a whole new bucket:
1. Add its name to `RoastEvent`.
2. Add the list to `ROASTS`.
3. Call `this.pickRoast('<bucket>', this.time.now, true)` or `this.react('<bucket>')` from `Play`.

### 🍗 Add a pickup
1. Add art to `objects/`, then register it in `SHEETS` and `ANIMS` (`obj/<name>`, `obj-<name>`).
2. Add the name to `PickupKind` in `Play.ts`.
3. Handle it in `updatePickups()`. Put its numbers in `PICKUP` in `config.ts`.
4. Place it with `addPickup(x, y, '<name>')`, or add it to the drop chances in `onEnemyKilled`.

### 🎵 Add music
Add a track to `TRACKS` in `sfx.ts`, then use its index in a phase's `music` field or in `sfx.playMusic(n)`.

### ⌨️ Change controls
Edit `KEYMAP` in `controls.ts`. Then update the help text in `Hud.ts` (`showHelp`), the How-to-Play popup in `Title.ts`, and the README.

---

## 8. Testing and debugging

**Before every commit:**
```bash
npm run type-check && npm run lint && npm run build
```

### The dev hook `window.__mcc`
In the **local preview only** (dev mode), the Phaser game is exposed as `window.__mcc`. Open the browser console and try:

```js
// Jump straight to any stage (0-4)
const g = __mcc; g.scene.getScenes(true).forEach(s => s.scene.key !== 'Play' && g.scene.stop(s.scene.key));
g.scene.start('Play', { phase: 4, score: 0, kills: 0, cash: 0, elapsedMs: 0 });

// Grab the Play scene
const p = __mcc.scene.getScene('Play');
p.hero.invincible = true;                 // god mode
p.hero.sprite.x = p.arenaLeft + 300;      // teleport to the arena
p.spawnEnemy('mountain-goat', 'right', false);
p.enemies.forEach(e => e.takeDamage(1000, { dir: 1 }));   // clear the screen
p.boss?.takeDamage(50, {});               // hurt the boss
```

The in-game cheat codes (`mightchad`, `allofone`) also help with testing.

### Automated browser tests
There is no test suite in the repo yet. Playwright works well for this game: start `npm run local`, open the page, and drive it through `window.__mcc` like the snippet above.

---

## 9. Publishing to Reddit

1. `npm run login`. If the browser login shows an error, use `npx devvit login --copy-paste`.
2. Check `dev.subreddit` in `devvit.json`. It is your private test subreddit.
3. `npm run dev` playtests there. On the subreddit, use the mod menu item **"Create Mega Chad Chaos post"** to make a game post.
4. `npm run deploy` uploads a new version. `npm run launch` uploads and publishes.

**Known publishing problems:**
- **Uploads time out or the connection drops:** this is usually the network. Retry. Source maps are turned off in `vite.config.ts` because the large map file made uploads fail.
- **"You must be logged in" after a while:** the login token expired. Log in again.
- **The app was archived:** you can't upload to an archived app. Re-create it with `npx devvit init`. The `name` in `devvit.json` changes, so check it.
- **Keep `splash.html` small.** It shows in the Reddit feed and must load fast. Heavy things belong in `game.html`.

---

## 10. Gotchas: read before you get stuck

- 🧭 **Sprites face LEFT.** Enemy and Hunter art faces left. The code flips it when the character faces right (`setFlipX(facing > 0)`). Mirror new art to match.
- 👣 **Feet must line up.** Each sheet has a fixed feet row (enemies 184 of 192, Chad 152 of 160, the Hunter 396 of 400). If frames are not aligned, the character shakes while walking. `prep_level2.py` and `sync_assets.py` fix this for you.
- 🖥️ **Physics uses `fixedStep: false`** (`game.ts`), so movement is smooth on 120/144 Hz screens. Don't change it back.
- 🌊 **Never spawn during the final wave from timers.** The wave ends only when nothing is alive or queued. The `trickle` spawner is limited to `play` mode on purpose.
- 📦 **The Hunter's cell size (400×400) is fixed** in both `prep_level2.py` (`HUNTER_CELL`) and `Hunter.ts`. Change both together.
- 🧹 **`npm run assets` wipes `public/assets`.** See section 5.
- 🔢 **Damage is a percent, not HP points.**
- 💬 **`say()` can be dropped** while a blocking cutscene runs. Use `runScript([...], false)` when a line must replace whatever is queued (cheat roasts do this).
- 🎨 **Tints:** hit flashes use `setTintMode(Phaser.TintModes.FILL)`. Always reset with `clearTint().setTintMode(MULTIPLY)`.

---

## 11. Code style rules

These come from `AGENTS.md`:
- Prefer `type` aliases over `interface`.
- Prefer named exports. No default exports.
- **Never cast TypeScript types.** Fix the types instead.
- On the client, use `navigateTo` from `@devvit/web/client` instead of `window.location`.
- Use `showToast` / `showForm` instead of `window.alert`.
- No inline `<script>` in HTML files. Use a separate `.ts` file.
- Devvit **Web** only. Ignore any old `@devvit/public-api` / blocks code you find online.
- New menu actions need a matching entry in `devvit.json`.

Also: keep every tuning number in `config.ts`, and keep all text in `data/`.

---

## 12. Ideas for what to build next

- [ ] **Level 3.** New area, new enemies, a new boss (see the recipe above).
- [ ] Community-voted jokes (store votes in Redis, load the winners at `/api/init`).
- [ ] Daily challenge: a fixed random seed per day, with its own leaderboard.
- [ ] Unit tests for `enemyAttacks.ts`, the roast picker and the server routes (`npm run test:unit` runs `src/**/*.test.ts`).
- [ ] Settings menu: volume and key rebinding.
- [ ] Controller support.

**Questions? Ideas? Open an issue.** Happy building, and remember: Chad *will* roast your code. 💪
