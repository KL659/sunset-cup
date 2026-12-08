// Team brains: where each player runs, when the ball carrier shoots or
// passes, and how the keeper guards the line. The human's team uses the
// same positioning, so the side still plays football when the player idles.
import { FORMATION, PITCH, PLAYER } from './config.js';
import { attackGoalX, distance, movePlayerToward } from './physics.js';

/** A formation spot for `player`, shifted toward the ball as a unit. */
export function formationSpot(player, team, ball) {
  const slot = FORMATION[player.slot];
  const homeX = slot.x * PITCH.width;
  const homeY = slot.y * PITCH.height;
  const shift = 0.22;
  const bx = team.attack > 0 ? ball.x : PITCH.width - ball.x;
  const targetX = homeX + (bx - PITCH.width / 2) * shift;
  const targetY = homeY + (ball.y - PITCH.height / 2) * shift * 0.8;
  if (team.attack < 0) return { x: PITCH.width - targetX, y: targetY };
  return { x: targetX, y: targetY };
}

/** The teammate best placed to receive a pass from `passer`. */
export function bestPassTarget(passer, teammates, attack) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const forward = (mate.x - passer.x) * attack;
    const dist = distance(passer.x, passer.y, mate.x, mate.y);
    if (dist < 40) continue;
    // Prefer a teammate ahead of the ball with space around them.
    const score = forward * 1.6 - dist * 0.35 + (mate.role === 'FW' ? 60 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Decide what an AI ball carrier does: shoot when close with a lane,
 * pass when pressed, otherwise dribble at the goal.
 */
export function carrierDecision(carrier, team, opponents, ball, random) {
  const rnd = random || Math.random;
  const goalX = attackGoalX(team.attack);
  const goalY = PITCH.height / 2;
  const distGoal = distance(carrier.x, carrier.y, goalX, goalY);
  const nearestFoe = nearestOpponent(carrier, opponents);
  const pressed = nearestFoe && nearestFoe.dist < 70;
  // Only shoot from inside range, and only once the carrier has settled:
  // a fresh touch cannot be a shot.
  if (distGoal < 230 && carrier.shootCooldown <= 0) {
    const corner = carrier.y > goalY ? -1 : 1;
    // A placed shot, but not a clinical one: even good strikers miss the
    // corner sometimes, and a wild one hits the boards instead of the net.
    const aimY = goalY + corner * (26 + rnd() * 26) + (rnd() - 0.5) * 56;
    return { action: 'shoot', power: 0.45 + Math.min(0.25, (210 - distGoal) / 210), aimX: goalX, aimY };
  }
  if (pressed && carrier.holdTime > 0.7 && rnd() < 0.03) {
    return { action: 'pass' };
  }
  return { action: 'dribble', targetX: goalX, targetY: goalY + (carrier.y - goalY) * 0.4 };
}

export function nearestOpponent(player, opponents) {
  let best = null;
  let bestDist = Infinity;
  for (const foe of opponents) {
    const d = distance(player.x, player.y, foe.x, foe.y);
    if (d < bestDist) {
      bestDist = d;
      best = foe;
    }
  }
  return best ? { player: best, dist: bestDist } : null;
}

/** A keeper shadows the ball along the line and dives at close shots. */
export function keeperTarget(keeper, team, ball) {
  // Home defends the left goal, away the right one.
  const lineX = team.attack > 0 ? 26 : PITCH.width - 26;
  const ballComing = (team.attack > 0 && ball.vx < -260) || (team.attack < 0 && ball.vx > 260);
  // Stay near the middle of the goal while the ball is out there: a keeper
  // hugging the ball's line gets beaten to the far corner, a central one
  // can reach either post. Only commit to the ball's line on the dive.
  const targetY = PITCH.height / 2 + (ball.y - PITCH.height / 2) * 0.55;
  // The dive starts late, so a placed shot to the corner beats the keeper
  // while a straight one is saved.
  if (ballComing && Math.abs(ball.x - lineX) < 300) {
    return { x: lineX + (team.attack > 0 ? 14 : -14), y: ball.y, dive: true };
  }
  return { x: lineX, y: targetY, dive: false };
}

/**
 * Step one AI player for `dt`. `carrier` is the ball's owner (or null).
 * Returns an action for the carrier ('shoot' | 'pass' | null).
 */
export function stepAiPlayer(player, team, ownTeam, foes, ball, carrier, dt, random) {
  const maxSpeed = PLAYER.maxSpeed * (player.role === 'FW' ? 1.04 : 0.97);
  if (player.role === 'GK') {
    // A keeper who has the ball does not stand on it: distribute upfield.
    if (carrier === player) {
      const mate = bestPassTarget(player, ownTeam, team.attack);
      if (mate) return { action: 'pass', receiver: mate };
      return { action: 'clear' };
    }
    // Rush out when an opposing carrier is clean through inside the box:
    // a keeper glued to the line watches tap-ins from twenty pixels out.
    // If a defender is between the carrier and the goal, stay home.
    if (carrier && carrier.team !== team.id) {
      const ownGoalX = team.attack > 0 ? 0 : PITCH.width;
      const distGoal = distance(carrier.x, carrier.y, ownGoalX, PITCH.height / 2);
      if (distGoal < 100) {
        const covered = ownTeam.some((mate) => {
          if (mate.role === 'GK') return false;
          const mateGoal = distance(mate.x, mate.y, ownGoalX, PITCH.height / 2);
          return mateGoal < distGoal - 20 && Math.abs(mate.y - carrier.y) < 120;
        });
        if (!covered) {
          movePlayerToward(player, ball.x, ball.y, PLAYER.sprintSpeed, dt);
          return null;
        }
      }
    }
    const target = keeperTarget(player, team, ball);
    movePlayerToward(player, target.x, target.y, target.dive ? 360 : maxSpeed * 0.85, dt);
    return null;
  }
  if (carrier === player) {
    const decision = carrierDecision(player, team, foes, ball, random);
    if (decision.action === 'shoot') {
      return { action: 'shoot', power: decision.power, aimX: decision.aimX, aimY: decision.aimY };
    }
    if (decision.action === 'pass') {
      const mate = bestPassTarget(player, ownTeam, team.attack);
      if (mate) return { action: 'pass', receiver: mate };
    }
    movePlayerToward(player, decision.targetX, decision.targetY, maxSpeed, dt);
    return null;
  }
  const ballOwner = ball.owner;
  const ballOwnedByFoe = ballOwner && foes.includes(ballOwner);
  const closestToBall = ownTeam.reduce((a, b) =>
    distance(a.x, a.y, ball.x, ball.y) < distance(b.x, b.y, ball.x, ball.y) ? a : b);
  if (ballOwnedByFoe && closestToBall === player) {
    // Press the carrier; cut the lane to the goal while closing in.
    // Full sprint: a carrier running straight at goal must be caught, or
    // every kickoff turns into a free shot.
    const goalX = attackGoalX(team.attack);
    const tx = ball.x + (goalX - ball.x) * 0.12;
    const ty = ball.y;
    movePlayerToward(player, tx, ty, PLAYER.sprintSpeed, dt);
    return null;
  }
  if (!ballOwner && closestToBall === player) {
    // A loose ball is everyone's job for the nearest player.
    movePlayerToward(player, ball.x, ball.y, PLAYER.sprintSpeed, dt);
    return null;
  }
  // Everyone else holds shape, drifting toward their formation spot.
  const spot = formationSpot(player, team, ball);
  movePlayerToward(player, spot.x, spot.y, maxSpeed * 0.8, dt);
  return null;
}
