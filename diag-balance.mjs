// Diagnostic: run several autopilot matches and print shot/goal/block/steal
// counts, to see where the goals come from.
import { createWorld, startMatch, stepWorld, PHASE_FULLTIME } from './game/src/world.js';
import { STEP } from './game/src/config.js';

function blankInput() {
  return { up:false, down:false, left:false, right:false, shootHeld:false, shootReleased:false,
    passPressed:false, sprint:false, confirmPressed:false, restartPressed:false,
    mouseX:0, mouseY:0, mouseClicked:false };
}

for (let run = 0; run < 5; run++) {
  const w = createWorld(100 + run);
  startMatch(w, null);
  const mem = { charge: 0 };
  let steps = 0;
  while (w.phase !== PHASE_FULLTIME && steps < 60 * 220) {
    const input = blankInput();
    const p = w.controlled, ball = w.ball;
    if (p && w.phase === 'play') {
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
    }
    stepWorld(w, input, null, STEP);
    steps++;
  }
  console.log(`run ${run}: score ${w.scoreHome}-${w.scoreAway} shots ${w.stats.shotsHome}+${w.stats.shotsAway} passes ${w.stats.passesHome}+${w.stats.passesAway} blocks ${w.stats.blocks} (keeper ${w.stats.keeperBlocks}) steals ${w.stats.steals} steps ${steps}`);
  console.log('  goals:', JSON.stringify(w.stats.goalLog.slice(0, 6)));
}
