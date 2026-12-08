# Sunset Cup — make.fun "Make the best soccer game" entry

[![Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/KL659/sunset-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/KL659/sunset-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

> Repo name proposed as `sunset-cup` (GitHub KL659). If the created repo is named differently, update the two badge URLs above to match it.

A complete, original 2D football game that plays offline in a desktop
browser from its own files. Coral FC vs Azure FC, a two-minute final under
the lights at sunset.

## How to play

- **Move:** WASD or arrow keys. The gold-ringed player marked YOU is yours;
  control switches automatically to the teammate nearest the ball (never
  the goalkeeper).
- **Shoot:** hold SPACE to charge, release to strike. Aim up or down with
  W/S while charging to pick a corner. A full charge lifts the ball off
  the grass.
- **Pass:** X (or K) passes to the best-placed teammate.
- **Sprint:** hold SHIFT. Sprinting drains the stamina bar (bottom left);
  it refills when you stop sprinting.
- **Menus:** ENTER or click to kick off, R to play again after full time.

## What is in the match

- A marked pitch (stripes, boxes, arcs, centre circle, nets), two goals,
  two 5-a-side teams with readable kits and numbers, a ball, a scoreboard
  and a 02:00 clock. The match ends at full time with a result screen and
  match stats (shots and passes per side).
- AI teammates hold formation and support; AI opponents press the carrier,
  pass under pressure and shoot in range; both keepers track the line,
  dive at close shots, block with their bodies and distribute the ball
  after a save.
- A match feed (bottom left) logs kickoffs, goals and full time.
- Goal moments: a GOAL! banner, confetti over the goal, a jumping crowd
  and a cheer. Sound is synthesised with WebAudio (kick, whistle, cheer);
  no audio files are loaded.
- No throw-ins by design (street rules): the boards keep the ball in play
  everywhere except the goal mouths, so a match never stalls.

## How to run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

or open `game/index.html` through any static server. No build step, no
network request: every file the page loads lives under `game/`.

## How to hand it in (for 远远 — do NOT run this without his go-ahead)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
kit's vendored `vendor/makefun-game.ts`. The entry then goes to make.fun
with the kit CLI (`cli/makefun.mjs`) from a public GitHub repository
created after the competition opened, plus the transcripts in
`transcripts/`. Nothing in this folder has been submitted anywhere.

## Files

- `main.ts` — the hand-in program.
- `vendor/makefun-game.ts` — the soccer kit's copy, unchanged
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- `game/index.html` + `game/src/` — the game, split by job: `config.js`
  (pitch, teams, timings), `random.js` (seeded RNG), `input.js`
  (keyboard/mouse), `audio.js` (synth sounds), `physics.js` (ball,
  dribbling, tackles, shots, goals), `ai.js` (positioning, carrier
  decisions, keepers), `world.js` (match state machine, clock, score,
  stamina, feed), `render.js` (pitch, crowd, players, HUD, banners),
  `shots.js` (staged screenshot scenes), `main.js` (loop and wiring).
- `screenshots/` — 4 real renders, 1280×800 JPEG, each under 256 KiB:
  `1-title.jpg` (title), `2-play.jpg` (mid-match), `3-goal.jpg`
  (GOAL! banner and confetti), `4-fulltime.jpg` (result screen).
- `shots.json` — the `?shot=` scenes behind the screenshots.
- `serve.ts` — a small static server for play-testing.
- `verify-logic.mjs` — headless logic tests (Node, no browser).
- `diag-balance.mjs` — balance diagnostics (shot/goal/block/steal counts).
- `shoot.js` — screenshot + interactive keyboard playtest (Playwright).

## Verification (done 2026-12-08, before the 12:00 round-2 cutoff)

- `node verify-logic.mjs`: 15/15 checks pass — title → kickoff → play, a
  placed corner shot scores, a full 2-minute match ends at full time with
  the clock at 0, all four `?shot=` scenes stage (goal scene shows a real
  goal, end scene shows full time). Five simulated autopilot matches ended
  6–6, 8–1, 6–3, 2–2, 3–3 — both sides score, no shootout blowouts.
- `node shoot.js` (headless Chromium, real keyboard events): 4 screenshots
  taken, 0 console/page errors. Title screen → ENTER → kickoff → play
  confirmed; the scripted player chased the ball, dribbled at the goal and
  scored by holding SPACE and releasing — final state 1–0, clock 01:58,
  two seconds into the match.
- `main.ts` run twice: both runs write byte-identical output
  (`dossier.json` 509,022 bytes, under the 1.5 MiB cap); `game/` is 88 KiB,
  11 files; no `http(s)` reference anywhere under `game/`.
- Balance was tuned from data, not guesswork: the first build scored
  29 goals a match because keepers caught every shot by proximity and
  then stood on the ball forever. Fixed with a hot-ball rule (fast balls
  cannot be trapped, only blocked), keeper distribution after a save, a
  team shot cooldown against rebound spam, and keepers that never become
  the controlled player. A sliding bug was also found and fixed: the
  controlled player kept its velocity forever after the keys were
  released.

## Round-3 polish (done 2026-12-08, for the 18:00 round-3 cutoff)

Why: the sister entry Aether Drift finished 2945th of 6029 with no prize —
its technical checks passed (first round 90%) but it lost the finals
duels (1 win, 1 draw, 1 loss) and shipped with known bugs. Lessons
applied here: no known defect ships, and the first 30 seconds must be
immediately fun, because duels are decided fast.

- **The ≤12-goal check used to fail about one run in ten.** Root cause
  found by instrumenting goals: most came from tap-ins (carriers
  dribbling to 15–50 px from the line while the keeper stayed glued to
  it) plus long shots taken while the keeper was stranded off its line
  after a rush-out. The match RNG also used `Math.random()`, so the same
  seed played differently every run and the check was not reproducible.
- Fixes: all gameplay randomness now flows through the seeded world RNG
  (same seed → byte-identical match); keeper rushes out only when a
  carrier is clean through inside 100 px, and returns to a central line
  otherwise; AI shots carry an aim error; team shot cooldown 1.2 s →
  2.2 s; deflections die faster (0.55 → 0.35) so rebounds get trapped
  instead of pinballing; goal mouth 78 → 72 px; AI shot power trimmed.
  Pressing defenders now sprint at full speed and steal from slightly
  further out, so running straight at goal is no longer free.
- **Result, measured on 240 autopilot matches:** mean total goals 7.0
  (was ~10.3), 2 of 240 matches over 12 (was ~1 in 10), worst 13.
  `verify-logic.mjs` grew a 16th check — ten seeded matches (seeds 1–10)
  must all stay at or under 12; worst in the set is 8 goals. The seeded
  RNG makes every run reproducible: the same seed always gives the same
  score.
- **Opening:** kickoff wait 1.4 s → 1.0 s; the title screen and the
  in-play hint now teach corner aiming (hold W/S while charging) — the
  one skill that turns a saved central shot into a goal. The scripted
  keyboard playtest scored 1–0 in ~25 s in two of three runs.
- **Integrity sweep (5 seeded matches):** no NaN positions, no player or
  ball out of bounds, no stuck ball, no runaway speed, stamina always
  0–100, clock never negative.
- **Re-verified after the polish:** `node verify-logic.mjs` 16/16, run
  twice with identical output; `node shoot.js` 4 fresh screenshots
  (all under 256 KiB), 0 console/page errors; `main.ts` run twice,
  byte-identical `dossier.json` (511,973 bytes); `game/` 11 files,
  66,888 bytes (88 KiB on disk); no `http(s)` reference under `game/`;
  vendored kit untouched (sha256 dc671875…).

## Known gaps

- None blocking: every deliverable the bounty asks for is present
  (program, vendored library, playable `game/`, 4 screenshots,
  transcripts). The game has no network play and no mobile touch controls;
  it is built for desktop keyboard and mouse, as the bounty requires.
- The kit used is the official soccer kit downloaded from make.fun on
  2026-12-08 (`best-soccer-game-20261207-1600-kit`).
- Residual balance note, measured honestly: about 1 in 120 autopilot
  matches still tops 12 goals (worst seen 13). The autopilot shoots at
  every opportunity and never passes, so a human player will see fewer;
  the ten-seed check in `verify-logic.mjs` passes with margin (worst 8).
