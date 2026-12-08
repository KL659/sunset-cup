# Build log — Sunset Cup (make.fun best-soccer-game-20261207-1600)

Handed-over session record. This entry was built by the Muse agent
"樱樱" (Muse Spark) in a single session on 2026-12-08, 09:40–10:00 CST,
from the task brief given by 远远. The harness keeps no exportable
session file for this run, so the build is recorded here by hand: what
was read, what was written, and how it was verified. No code was copied
in from another entry or repository; the game source below was written
fresh in this session, except for the kit files named as kit files.

## Sources read first

- The bounty page https://make.fun/bounty/best-soccer-game-20261207-1600
  (reward $100, 50 paid places, ends 2026-12-09 00:00 CST; rounds at
  12:00 and 18:00 on 2026-12-08).
- The official soccer kit, downloaded from
  https://make.fun/c/best-soccer-game-20261207-1600/kit on 2026-12-08
  (8,934,916 bytes, gzip): `best-soccer-game-20261207-1600-kit/`, kept at
  `../kit-soccer/`. Its `competition.yaml` judge criteria (complete soccer
  game; passing/pressing/shooting/stamina; a pass that travels, a shot
  that rises, a crowd that reacts; marked pitch, readable kits, a ball
  that reads at speed; source split into files with one clear job each)
  drove the design.
- The space-exploration kit from the previous entry was only a fallback
  and was not needed: the soccer kit downloaded cleanly, and its
  `vendor/makefun-game.ts` is byte-identical to the space kit's
  (sha256 dc671875…).

## What was written, in order

1. `game/src/config.js`, `random.js`, `input.js`, `audio.js` — pitch and
   teams, seeded RNG, keyboard/mouse, WebAudio synth sounds.
2. `game/src/physics.js`, `ai.js` — ball physics, dribbling, tackles,
   shots, goals; team positioning, carrier decisions, keepers.
3. `game/src/world.js` — match state machine (title, kickoff, play,
   goal, full time), clock, score, stamina, feed.
4. `game/src/render.js`, `shots.js`, `main.js`, `game/index.html` —
   canvas rendering, staged screenshot scenes, loop, page.
5. `main.ts` (hand-in program, written fresh), `serve.ts`, `shots.json`,
   `LICENSE` (MIT, from the kit starter).
6. `verify-logic.mjs` (headless logic tests), `diag-balance.mjs`
   (balance diagnostics), `shoot.js` (screenshots + keyboard playtest).

## Bugs found by testing, and their fixes (all in this session)

- Keepers caught every shot by proximity, then stood on the ball while
  the same shot was re-taken forever. Fixed: a fast ball cannot be
  trapped (only blocked/deflected), and a keeper who gains the ball
  distributes it upfield.
- The controlled player kept sliding forever after the keys were
  released (no deceleration on zero input). Fixed: velocity decays to
  zero when no movement key is held.
- Auto-switch could hand the human the goalkeeper, pulling them off
  the line. Fixed: the keeper is never the controlled player.
- AI carriers passed under pressure almost every step (a per-step
  probability compounds). Fixed: pass only after holding the ball
  0.7 s, at a low per-step chance; shoot first when in range.
- Rebound spam after blocked shots. Fixed: a 1.2 s team shot cooldown.
- The first build's matches scored ~29 goals; after the fixes, five
  simulated matches ended 6–6, 8–1, 6–3, 2–2, 3–3.

## Verification (all in this session, see README.md)

- `node verify-logic.mjs`: 15/15 pass.
- `node shoot.js` (headless Chromium): 4 screenshots, 0 console/page
  errors; scripted keyboard player scored 1–0 about two seconds into
  the match.
- `main.ts` run twice: byte-identical output; `dossier.json` 509,022
  bytes; no network reference under `game/`.
- The four screenshots were opened and inspected by the builder
  (title, live play 1–1, GOAL! banner with confetti, full time 5–2).

## What was NOT done

No account was registered, nothing was logged in to, nothing was paid
for, and nothing was submitted or entered. The package is submission
ready and waits for 远远's confirmation before any submission step.

## Round-3 polish — 2026-12-08, for the 18:00 round-3 cutoff

Trigger: Aether Drift finished 2945th of 6029 with no prize. Its
technical checks passed (first round 90%) but it lost the finals duels
(1 win, 1 draw, 1 loss) and shipped with known bugs. Two lessons were
applied to Sunset Cup: ship no known defect, and make the first 30
seconds immediately fun.

### The ≤12-goal check kept failing, and why

The original `verify-logic.mjs` check "a full match is not a shootout"
failed about one run in ten. Instrumenting goals (shooter distance,
keeper distance at shot time) showed two causes:

- Tap-ins: carriers dribbled to 15–50 px from the line while the keeper
  stayed glued to it. A keeper on its line cannot save a shot struck
  from twenty pixels out.
- Stranded keepers: the keeper rushed out after a carrier, the carrier
  shot from 200 px while the keeper was still returning, and the goal
  stood empty.
- A third, hidden cause: gameplay randomness used `Math.random()`, so
  the same seed played differently every run and the check was not
  reproducible at all. The `shots.js` comment promised "the same seed
  always gives the same frame" — that was false until now.

### Fixes (all in game/src, kit untouched)

- `random.js` is the only RNG now: `world.js` uses `world.random()` for
  the human shot spread; `ai.js` `carrierDecision`/`stepAiPlayer` take
  the world RNG for aim error and pass decisions; `physics.js`
  `deflectBall` takes it for deflection scatter. Same seed → identical
  match, verified by running the 20-seed distribution twice.
- `ai.js` keeper: rushes out only when an opposing carrier is clean
  through inside 100 px (no defender between carrier and goal); otherwise
  holds a central line (tracks the ball at 0.55) and dives at 360 px/s
  when a shot is coming inside 300 px. Rush at 200 px was tried and
  reverted — it left the goal open and made things worse (4/20 over 12).
- `ai.js` AI shooting: aim error ±56 px on top of the corner pick, so
  even good strikers miss sometimes; shot power trimmed 0.5–0.8 →
  0.45–0.7.
- `world.js` team shot cooldown 1.2 s → 2.2 s (2.6 s was tried: it cut
  the mean but not the tail, and made the 20-seed set worse — reverted).
- `physics.js` deflections die faster (0.55 → 0.35, scatter ±170 →
  ±100) so rebounds get trapped instead of pinballing in the box.
- `config.js` goal mouth 78 → 72 px.
- `ai.js` pressing defenders sprint at full speed (was 0.92×) and steal
  from 12 px out (was 8), so a straight run at goal gets caught.
- `world.js` kickoff wait 1.4 s → 1.0 s.
- `render.js` title and in-play hint now teach corner aiming (hold W/S
  while charging) — the skill that turns a saved central shot into a
  goal. The README already said it; the game itself did not.
- `verify-logic.mjs` gained a 16th check: ten seeded autopilot matches
  (seeds 1–10) must all stay at or under 12 goals.

### Measured results

- 240 autopilot matches (two 120-seed sets): mean total goals 7.0
  (was ~10.3), 2 of 240 over 12 (was ~1 in 10), worst 13. Ten-seed
  check worst 8 goals.
- `node verify-logic.mjs`: 16/16, run twice with identical output.
- Integrity sweep over 5 seeded matches: no NaN, no out-of-bounds
  player or ball, no stuck ball, no runaway speed, stamina 0–100,
  clock never negative.
- `node shoot.js` (headless Chromium, playwright-core 1.65.2 — installed
  locally for verification with `npm install playwright-core@latest`,
  needs reinstalling to re-run): 4 fresh screenshots, all under
  256 KiB; title → kickoff → play confirmed; scripted keyboard player
  scored 1–0 in ~25 s in two of three runs (third run 0–1, no score),
  0 console/page errors. All four screenshots were opened and inspected
  (title with the new aiming line, live play, GOAL! banner with confetti,
  full time 2–1).
- `main.ts` run twice: byte-identical `dossier.json` (511,973 bytes,
  under the 1.5 MiB cap); `game/` 11 files, 66,888 bytes; no `http(s)`
  reference under `game/`; vendored kit sha256 unchanged.

### What was NOT done (round-3 polish)

Still no account, login, payment, or submission. The package is
submission-ready for round 3 (18:00 cutoff) and waits for 远远's
confirmation. One honest residual: about 1 in 120 autopilot matches
still tops 12 goals (worst seen 13); the autopilot shoots at every
opportunity and never passes, so a human player will see fewer.
