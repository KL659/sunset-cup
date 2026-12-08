// Ball and player movement: friction, dribbling, tackles, shots, passes and
// goals. Nothing here knows about the screen or the match clock.
import { BALL, PITCH, PLAYER } from './config.js';

/** The distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Move `value` toward `target` by at most `step`, without overshooting. */
export function approach(value, target, step) {
  if (value < target) return Math.min(target, value + step);
  if (value > target) return Math.max(target, value - step);
  return value;
}

function clampToPitch(player) {
  const r = PLAYER.radius;
  player.x = Math.max(r, Math.min(PITCH.width - r, player.x));
  player.y = Math.max(r, Math.min(PITCH.height - r, player.y));
}

/**
 * Steer one player toward a target point at up to `maxSpeed`, with
 * acceleration so movement starts and stops smoothly.
 */
export function movePlayerToward(player, targetX, targetY, maxSpeed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx = approach(player.vx, 0, PLAYER.accel * dt);
    player.vy = approach(player.vy, 0, PLAYER.accel * dt);
  } else {
    player.vx += (dx / dist) * PLAYER.accel * dt;
    player.vy += (dy / dist) * PLAYER.accel * dt;
  }
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > maxSpeed) {
    player.vx = (player.vx / speed) * maxSpeed;
    player.vy = (player.vy / speed) * maxSpeed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampToPitch(player);
  if (speed > 12) player.face = Math.atan2(player.vy, player.vx);
}

/** Step the ball: roll, slow down, bounce off the boards, fall from a shot. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // A struck ball rises and falls; height is drawn as a shadow offset.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 260 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const r = BALL.radius;
  const inMouth = Math.abs(ball.y - PITCH.height / 2) < PITCH.goalHalf - r;
  // The boards keep the ball in play everywhere except the goal mouths,
  // so a match never stalls on a throw-in.
  if (ball.x < r && !inMouth) {
    ball.x = r;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.width - r && !inMouth) {
    ball.x = PITCH.width - r;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < r) {
    ball.y = r;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.height - r) {
    ball.y = PITCH.height - r;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
}

/**
 * Keep the ball glued to its carrier's feet while dribbling: it trails the
 * direction the carrier faces, and picks up a little of their speed.
 */
export function dribbleBall(ball, carrier) {
  const tx = carrier.x + Math.cos(carrier.face) * BALL.dribbleOffset;
  const ty = carrier.y + Math.sin(carrier.face) * BALL.dribbleOffset;
  ball.x = approach(ball.x, tx, 900 * (1 / 60));
  ball.y = approach(ball.y, ty, 900 * (1 / 60));
  ball.vx = carrier.vx * 0.9;
  ball.vy = carrier.vy * 0.9;
  ball.z = 0;
  ball.vz = 0;
}

/**
 * Who, if anyone, is close enough to control the ball right now. A ball
 * travelling fast cannot be trapped: only its intended receiver, or a ball
 * slow enough to settle, can be picked up. That is what lets a struck shot
 * beat a keeper standing in its path instead of being caught.
 */
export function findBallOwner(players, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const tooHot = speed > 260 || ball.z > 6;
  let best = null;
  let bestDist = PLAYER.controlRadius;
  for (const player of players) {
    if (player.cooldown > 0) continue;
    if (tooHot && ball.passTarget !== player) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

/**
 * A fast ball that runs into a player is blocked, not caught: it bounces
 * off them, losing pace and picking up a deflection. Returns true when a
 * block happened, so the caller can stop checking further players.
 */
export function deflectBall(ball, player, random) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 260) return false;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  const reach = PLAYER.radius + BALL.radius + 6;
  if (dist > reach || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot >= 0) return false;
  ball.vx = (ball.vx - 2 * dot * nx) * 0.35;
  ball.vy = (ball.vy - 2 * dot * ny) * 0.35;
  const rnd = random || Math.random;
  ball.vx += (rnd() - 0.5) * 100;
  ball.vy += (rnd() - 0.5) * 100;
  ball.z = Math.max(ball.z, 2);
  ball.vz = Math.max(ball.vz, 60);
  ball.lastBlockBy = player;
  return true;
}

/**
 * Strike the ball from `shooter` toward `targetX, targetY` with a charged
 * power between 0 and 1. A full charge lifts the ball off the grass.
 */
export function shootBall(ball, shooter, targetX, targetY, power) {
  const dx = targetX - shooter.x;
  const dy = targetY - shooter.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * power;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 150 * power;
  ball.z = 0.1;
  ball.owner = null;
  shooter.kickFlash = 0.18;
  shooter.shootCooldown = 1.5;
}

/** Roll the ball to a teammate, leading them slightly in their motion. */
export function passBall(ball, passer, receiver) {
  const lead = 0.35;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * BALL.passSpeed;
  ball.vy = (dy / dist) * BALL.passSpeed;
  ball.vz = 0;
  ball.z = 0;
  ball.owner = null;
  passer.kickFlash = 0.18;
  ball.passTarget = receiver;
}

/**
 * A goal is scored when the ball's centre crosses a goal line inside the
 * mouth. Home attacks right and defends left, away the other way round,
 * so a ball over the left line is an away goal. Returns 'home', 'away' or null.
 */
export function checkGoal(ball) {
  const inMouth = Math.abs(ball.y - PITCH.height / 2) < PITCH.goalHalf;
  if (!inMouth) return null;
  if (ball.x < -BALL.radius) return 'away';
  if (ball.x > PITCH.width + BALL.radius) return 'home';
  return null;
}

/** The goal the team with `attack` direction is shooting at. */
export function attackGoalX(attack) {
  return attack > 0 ? PITCH.width : 0;
}
