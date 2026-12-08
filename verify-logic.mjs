// Headless logic test for Sunset Cup: no browser, no canvas. Steps real
// matches through world.js and asserts the match can start, goals can be
// scored, and the clock ends the match.
import { createWorld, startMatch, stepWorld, PHASE_PLAY, PHASE_FULLTIME, PHASE_GOAL } from './game/src/world.js';
import { stageShot } from './game/src/shots.js';
import { STEP } from './game/src/config.js';

function blankInput() {
  return { up:false, down:false, left:false, right:false, shootHeld:false, shootReleased:false,
    passPressed:false, sprint:false, confirmPressed:false, restartPressed:false,
    mouseX:0, mouseY:0, mouseClicked:false };
}

let failures = 0;
function check(name, cond, extra='') {
  console.log((cond ? 'PASS' : 'FAIL') + ' ' + name + (extra ? ' — ' + extra : ''));
  if (!cond) failures++;
}

// 1. A match starts from the title screen and reaches play.
const w = createWorld(42);
check('starts on title', w.phase === 'title');
startMatch(w, null);
check('kickoff after start', w.phase === 'kickoff');
for (let i = 0; i < 100; i++) stepWorld(w, blankInput(), null, STEP);
check('reaches play', w.phase === PHASE_PLAY, 'phase=' + w.phase);
check('kickoff owner holds ball', w.ball.owner !== null);

// 2. A full match under a simple autopilot ends in full time.
let goals = 0, steps = 0;
const w2 = createWorld(7);
startMatch(w2, null);
const mem = { charge: 0 };
function auto(world) {
  const input = blankInput();
  const p = world.controlled, ball = world.ball;
  if (!p || world.phase !== PHASE_PLAY) return input;
  const gx = 960, gy = 300;
  const steer = (tx, ty) => {
    if (tx - p.x > 12) input.right = true;
    if (tx - p.x < -12) input.left = true;
    if (ty - p.y > 12) input.down = true;
    if (ty - p.y < -12) input.up = true;
  };
  if (ball.owner === p) {
    const d = Math.hypot(p.x - gx, p.y - gy);
    if (d < 270) {
      if (mem.charge < 0.55) { mem.charge += STEP; input.shootHeld = true; steer(gx, gy); }
      else { input.shootReleased = true; mem.charge = 0; }
    } else steer(gx, gy + (p.y - gy) * 0.3);
  } else steer(ball.x, ball.y);
  return input;
}
while (w2.phase !== PHASE_FULLTIME && steps < 60 * 200) {
  const ev = stepWorld(w2, auto(w2), null, STEP);
  if (ev & PHASE_GOAL) goals++;
  steps++;
}
check('full match ends', w2.phase === PHASE_FULLTIME, `phase=${w2.phase} steps=${steps} score=${w2.scoreHome}-${w2.scoreAway}`);
check('clock hits zero', w2.clock === 0);
check('match lasted ~2 min of steps', steps > 60 * 110 && steps < 60 * 200, `steps=${steps}`);

// 3. A placed shot to the corner scores (a straight one is saved).
const w3 = createWorld(99);
startMatch(w3, null);
for (let i = 0; i < 100; i++) stepWorld(w3, blankInput(), null, STEP);
w3.ball.owner = null;
w3.ball.x = 840; w3.ball.y = 358; w3.ball.vx = 780; w3.ball.vy = -30;
let scored = false;
for (let i = 0; i < 120; i++) {
  const ev = stepWorld(w3, blankInput(), null, STEP);
  if (ev & 2) { scored = true; break; }
}
check('close shot scores', scored, `score=${w3.scoreHome}-${w3.scoreAway} phase=${w3.phase}`);
check('a full match is not a shootout', w2.scoreHome + w2.scoreAway <= 12, `score=${w2.scoreHome}-${w2.scoreAway}`);

// 3b. The shootout bound holds across seeds, not just seed 7: ten fresh
// autopilot matches must all stay at or under 12 goals. This is the check
// that used to fail about one run in ten, before the balance fixes
// (seeded RNG, keeper rush-out, AI aim error, shot cooldown, deflection
// damping) brought the average match to ~7 goals.
{
  let worst = 0;
  let worstScore = '';
  let allOk = true;
  for (let seed = 1; seed <= 10; seed += 1) {
    const ws = createWorld(seed);
    startMatch(ws, null);
    mem.charge = 0;
    let ssteps = 0;
    while (ws.phase !== PHASE_FULLTIME && ssteps < 60 * 200) {
      stepWorld(ws, auto(ws), null, STEP);
      ssteps++;
    }
    const total = ws.scoreHome + ws.scoreAway;
    if (total > worst) { worst = total; worstScore = `${ws.scoreHome}-${ws.scoreAway}`; }
    if (total > 12) allOk = false;
  }
  check('ten seeded matches are not shootouts', allOk, `worst=${worstScore} (${worst} goals)`);
}

// 4. Every staged screenshot scene builds without throwing.
for (const shot of ['start', 'play', 'goal', 'end']) {
  try {
    const sw = stageShot(shot, 20261208);
    check(`shot ${shot} stages`, true, `phase=${sw.phase} score=${sw.scoreHome}-${sw.scoreAway}`);
  } catch (e) {
    check(`shot ${shot} stages`, false, String(e && e.stack || e));
  }
}
const goalShot = stageShot('goal', 20261208);
check('goal shot shows a goal', goalShot.phase === PHASE_GOAL && goalShot.scoreHome === 1, `phase=${goalShot.phase} score=${goalShot.scoreHome}-${goalShot.scoreAway}`);
const endShot = stageShot('end', 20261208);
check('end shot shows full time', endShot.phase === PHASE_FULLTIME, `phase=${endShot.phase} score=${endShot.scoreHome}-${endShot.scoreAway}`);

console.log(failures === 0 ? 'ALL LOGIC TESTS PASSED' : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
