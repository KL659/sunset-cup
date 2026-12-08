// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot, so a
// frame is what a short match really looks like and the same seed always
// gives the same frame.
import { BALL, PITCH, STEP } from './config.js';
import { EVENT_GOAL, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, createWorld, startMatch, stepWorld } from './world.js';
import { attackGoalX } from './physics.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 21;
const MAX_MATCH_SECONDS = 135;

/** A fresh input object: the autopilot fills in what it wants each step. */
function blankInput() {
  return {
    up: false, down: false, left: false, right: false,
    shootHeld: false, shootReleased: false, passPressed: false,
    sprint: false, confirmPressed: false, restartPressed: false,
    mouseX: 0, mouseY: 0, mouseClicked: false,
  };
}

/**
 * Drive the home team like a keen beginner: chase the ball, dribble at the
 * goal, charge a shot in range, pass when pressed. `memory` carries the
 * shot-charge state between steps.
 */
function autopilotInput(world, memory) {
  const input = blankInput();
  const player = world.controlled;
  const ball = world.ball;
  if (!player || world.phase !== PHASE_PLAY) return input;
  const goalX = attackGoalX(1);
  const goalY = PITCH.height / 2;
  const distGoal = Math.hypot(player.x - goalX, player.y - goalY);
  const distBall = Math.hypot(player.x - ball.x, player.y - ball.y);

  if (ball.owner === player) {
    if (distGoal < 270) {
      // Charge, then let fly.
      if (memory.charge < 0.55) {
        memory.charge += STEP;
        input.shootHeld = true;
        steer(input, player, goalX, goalY);
      } else {
        input.shootReleased = true;
        memory.charge = 0;
      }
      return input;
    }
    if (distBall < 60 && memory.charge > 0) memory.charge = 0;
    steer(input, player, goalX, goalY + (player.y - goalY) * 0.3);
    return input;
  }
  if (ball.owner && ball.owner.team === 'home') {
    // Support the carrier: push up the pitch.
    steer(input, player, player.homeX + 160, ball.y * 0.5 + player.homeY * 0.5);
    return input;
  }
  // Chase the loose ball or the carrier.
  steer(input, player, ball.x, ball.y);
  input.sprint = distBall > 180 && player.stamina > 40;
  return input;
}

function steer(input, player, targetX, targetY) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  if (dx > 12) input.right = true;
  if (dx < -12) input.left = true;
  if (dy > 12) input.down = true;
  if (dy < -12) input.up = true;
}

/** Step the world `seconds` forward under the autopilot. */
function playForward(world, seconds, audio) {
  const memory = { charge: 0 };
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilotInput(world, memory);
    stepWorld(world, input, audio, STEP);
    if (world.phase === PHASE_FULLTIME) break;
  }
}

/**
 * Set `world` to the named scene and return the seed used, so the caller can
 * note it. Any other name stages the title screen.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed || 20261208);
  if (name === 'play') {
    startMatch(world, null);
    playForward(world, PLAY_SECONDS, null);
    // The frame should show live play, not a kickoff banner after a goal.
    let settle = 0;
    while (world.phase !== PHASE_PLAY && settle < 400) {
      stepWorld(world, blankInput(), null, STEP);
      settle += 1;
    }
    return world;
  }
  if (name === 'goal') {
    startMatch(world, null);
    // A real strike: put the ball on its way into the net and let the rules
    // call the goal, so the banner and confetti are genuine.
    world.phase = PHASE_PLAY;
    world.clock = 96;
    world.ball.owner = null;
    // A placed strike to the far corner, the kind that beats the keeper.
    world.ball.x = PITCH.width - 120;
    world.ball.y = PITCH.height / 2 + 58;
    world.ball.vx = 780;
    world.ball.vy = -30;
    world.ball.vz = 60;
    world.ball.z = 0.1;
    let steps = 0;
    while (world.phase !== PHASE_GOAL && steps < 120) {
      stepWorld(world, blankInput(), null, STEP);
      steps += 1;
    }
    // Let the banner pop and the confetti fly for a beat.
    for (let i = 0; i < 22; i += 1) stepWorld(world, blankInput(), null, STEP);
    return world;
  }
  if (name === 'end') {
    startMatch(world, null);
    playForward(world, MAX_MATCH_SECONDS, null);
    // If the simulated match somehow never ended, force the whistle so the
    // frame still shows a finished match.
    if (world.phase !== PHASE_FULLTIME) {
      world.clock = 0;
      for (let i = 0; i < 200 && world.phase !== PHASE_FULLTIME; i += 1) {
        stepWorld(world, blankInput(), null, STEP);
      }
    }
    return world;
  }
  // 'start' and anything else: the title screen over a living pitch.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    stepWorld(world, null, null, STEP);
  }
  return world;
}

export { BALL, EVENT_GOAL };
