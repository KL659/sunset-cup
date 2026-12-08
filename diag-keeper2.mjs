// Trace the home keeper's branch: is it controlled, owning, or diving?
import { createWorld, startMatch, stepWorld } from './game/src/world.js';
import { STEP } from './game/src/config.js';

function blankInput() {
  return { up:false, down:false, left:false, right:false, shootHeld:false, shootReleased:false,
    passPressed:false, sprint:false, confirmPressed:false, restartPressed:false,
    mouseX:0, mouseY:0, mouseClicked:false };
}

const w = createWorld(100);
startMatch(w, null);
for (let i = 0; i < 60 * 12; i++) {
  stepWorld(w, blankInput(), null, STEP);
  if (i % 6 === 0 && i > 60 * 8.5 && i < 60 * 11.5) {
    const k = w.home[0];
    console.log(`t=${(i/60).toFixed(2)} keeper=(${k.x.toFixed(0)},${k.y.toFixed(0)}) v=(${k.vx.toFixed(0)},${k.vy.toFixed(0)}) controlled=${w.controlled === k} owner=${w.ball.owner ? w.ball.owner.team + ':' + w.ball.owner.role : 'none'} ball=(${w.ball.x.toFixed(0)},${w.ball.y.toFixed(0)},${w.ball.vx.toFixed(0)},${w.ball.vy.toFixed(0)})`);
  }
}
