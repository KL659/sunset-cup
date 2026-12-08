// Trace the home keeper's position after kickoff.
import { createWorld, startMatch, stepWorld } from './game/src/world.js';
import { STEP } from './game/src/config.js';

function blankInput() {
  return { up:false, down:false, left:false, right:false, shootHeld:false, shootReleased:false,
    passPressed:false, sprint:false, confirmPressed:false, restartPressed:false,
    mouseX:0, mouseY:0, mouseClicked:false };
}

const w = createWorld(100);
console.log('keeper role:', w.home[0].role, 'homeX:', w.home[0].homeX);
startMatch(w, null);
for (let i = 0; i < 60 * 12; i++) {
  stepWorld(w, blankInput(), null, STEP);
  if (i % 30 === 0) {
    const k = w.home[0];
    console.log(`t=${(i/60).toFixed(1)} phase=${w.phase} keeper=(${k.x.toFixed(0)},${k.y.toFixed(0)}) ball=(${w.ball.x.toFixed(0)},${w.ball.y.toFixed(0)}) owner=${w.ball.owner ? w.ball.owner.team + ':' + w.ball.owner.role : 'none'} score=${w.scoreHome}-${w.scoreAway}`);
  }
}
