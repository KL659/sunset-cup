// The match itself: phases, the clock, the score, kickoffs, goals, stamina
// and the little event feed. Rendering and input live elsewhere.
import {
  BALL,
  FORMATION,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STEP,
  TEAM_AWAY,
  TEAM_HOME,
} from './config.js';
import { makeRandom, randomPick } from './random.js';
import { bestPassTarget, stepAiPlayer } from './ai.js';
import {
  approach,
  attackGoalX,
  checkGoal,
  deflectBall,
  dribbleBall,
  findBallOwner,
  movePlayerToward,
  passBall,
  shootBall,
  stepBall,
} from './physics.js';
import { playCheer, playKick, playWhistle } from './audio.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export const EVENT_KICKOFF = 1;
export const EVENT_GOAL = 2;
export const EVENT_FULLTIME = 4;

const KICKOFF_WAIT = 1.0;
const GOAL_BANNER = 2.8;
const SWITCH_EVERY = 0.4;

const GOAL_LINES = [
  'GOAL!',
  'TOP BINS!',
  'WHAT A STRIKE!',
  'IN OFF THE POST!',
];

function makePlayer(team, slotIndex, side) {
  const slot = FORMATION[slotIndex];
  const x = side === 'home' ? slot.x * PITCH.width : PITCH.width - slot.x * PITCH.width;
  return {
    team: side,
    role: slot.role,
    slot: slotIndex,
    number: slot.number,
    x,
    y: slot.y * PITCH.height,
    vx: 0,
    vy: 0,
    face: side === 'home' ? 0 : Math.PI,
    stamina: 100,
    cooldown: 0,
    tackleTimer: 0,
    shootCooldown: 0,
    holdTime: 0,
    kickFlash: 0,
    homeX: x,
    homeY: slot.y * PITCH.height,
  };
}

function makeSquad(side) {
  const squad = [];
  for (let i = 0; i < FORMATION.length; i += 1) squad.push(makePlayer(side, i, side));
  return squad;
}

/** A fresh match, waiting on the title screen. */
export function createWorld(seed) {
  const random = makeRandom(seed || 20261208);
  const world = {
    random,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    clock: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    home: makeSquad('home'),
    away: makeSquad('away'),
    ball: {
      x: PITCH.width / 2,
      y: PITCH.height / 2,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      spin: 0,
      owner: null,
      passTarget: null,
    },
    controlled: null,
    shotCharge: 0,
    shotCharging: false,
    switchTimer: 0,
    kickoffTeam: 'home',
    lastGoalTeam: null,
    goalLine: GOAL_LINES[0],
    feed: [],
    crowd: 0.25,
    crowdJump: 0,
    particles: [],
    time: 0,
    // A team cannot shoot twice within this window: no rebound spam.
    lastShotAt: { home: -99, away: -99 },
    stats: { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, blocks: 0, steals: 0, keeperBlocks: 0, goalLog: [] },
    crowdColors: [],
  };
  const colors = ['#ffd9a0', '#ff9d9d', '#9dc8ff', '#fff6e8', '#ffb3c8', '#b8e6a3'];
  for (let i = 0; i < 420; i += 1) {
    world.crowdColors.push(randomPick(random, colors));
  }
  world.controlled = world.home[4];
  return world;
}

/** The minute shown in the feed, stretched over a 90-minute match. */
export function matchMinute(world) {
  const elapsed = MATCH_SECONDS - world.clock;
  return 1 + Math.floor((elapsed / MATCH_SECONDS) * 89);
}

function pushFeed(world, text) {
  world.feed.push({ minute: matchMinute(world), text });
  if (world.feed.length > 4) world.feed.shift();
}

function resetPositions(world) {
  for (const player of [...world.home, ...world.away]) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.face = player.team === 'home' ? 0 : Math.PI;
    player.cooldown = 0;
    player.holdTime = 0;
  }
  world.ball.x = PITCH.width / 2;
  world.ball.y = PITCH.height / 2;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = null;
  world.ball.passTarget = null;
  world.shotCharge = 0;
  world.shotCharging = false;
}

/** Line up for a kickoff; the named team takes the ball at the centre. */
export function startKickoff(world, teamId, audio) {
  resetPositions(world);
  world.kickoffTeam = teamId;
  const taker = (teamId === 'home' ? world.home : world.away)[4];
  taker.x = PITCH.width / 2 - (teamId === 'home' ? 26 : -26);
  taker.y = PITCH.height / 2;
  taker.face = teamId === 'home' ? 0 : Math.PI;
  world.ball.x = PITCH.width / 2;
  world.ball.y = PITCH.height / 2;
  world.ball.owner = taker;
  world.controlled = teamId === 'home' ? taker : world.home[4];
  world.phase = PHASE_KICKOFF;
  world.phaseTimer = KICKOFF_WAIT;
  pushFeed(world, teamId === 'home' ? 'Coral kick off' : 'Azure kick off');
  if (audio) playWhistle(audio, 1);
}

/** Begin a brand-new match from the title screen. */
export function startMatch(world, audio) {
  world.scoreHome = 0;
  world.scoreAway = 0;
  world.clock = MATCH_SECONDS;
  world.feed = [];
  world.lastShotAt = { home: -99, away: -99 };
  world.stats = { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, blocks: 0, steals: 0, keeperBlocks: 0, goalLog: [] };
  world.particles = [];
  startKickoff(world, 'home', audio);
}

function spawnConfetti(world, teamId) {
  const team = teamId === 'home' ? TEAM_HOME : TEAM_AWAY;
  const goalX = attackGoalX(team.attack);
  for (let i = 0; i < 130; i += 1) {
    world.particles.push({
      x: goalX + (world.random() - 0.5) * 120,
      y: PITCH.height / 2 + (world.random() - 0.5) * 160,
      vx: (world.random() - 0.5) * 260,
      vy: -60 - world.random() * 240,
      life: 1.4 + world.random() * 0.9,
      maxLife: 2.3,
      size: 3 + world.random() * 5,
      color: world.random() < 0.5 ? team.shirt : '#ffc93c',
      spin: world.random() * 6,
    });
  }
}

function onGoal(world, teamId, audio) {
  if (teamId === 'home') world.scoreHome += 1;
  else world.scoreAway += 1;
  // Where was the beaten keeper, and how far out was the ball struck from?
  const defending = teamId === 'home' ? world.away[0] : world.home[0];
  const keeperDist = Math.hypot(defending.x - world.ball.x, defending.y - world.ball.y);
  world.stats.goalLog.push({
    scorer: teamId,
    clock: Math.round(world.clock),
    ballY: Math.round(world.ball.y),
    keeperX: Math.round(defending.x),
    keeperY: Math.round(defending.y),
    keeperDist: Math.round(keeperDist),
  });
  world.lastGoalTeam = teamId;
  world.goalLine = randomPick(world.random, GOAL_LINES);
  world.phase = PHASE_GOAL;
  world.phaseTimer = GOAL_BANNER;
  world.crowd = 1;
  world.crowdJump = 1;
  spawnConfetti(world, teamId);
  const scorer = teamId === 'home' ? 'Coral' : 'Azure';
  pushFeed(world, `GOAL! ${scorer} ${world.scoreHome}–${world.scoreAway}`);
  if (audio) {
    playCheer(audio);
    playWhistle(audio, 1);
  }
}

function endMatch(world, audio) {
  world.phase = PHASE_FULLTIME;
  world.phaseTimer = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  const result = world.scoreHome === world.scoreAway
    ? 'It ends all square'
    : world.scoreHome > world.scoreAway
      ? 'Coral take the Sunset Cup'
      : 'Azure take the Sunset Cup';
  pushFeed(world, `Full time: Coral ${world.scoreHome}–${world.scoreAway} Azure`);
  pushFeed(world, result);
  if (audio) playWhistle(audio, 2);
}

/** The closest own outfield player to the ball becomes the controlled one.
 *  The keeper never is: handing a human the goalkeeper pulls them off
 *  the line at the worst moment. */
function autoSwitch(world) {
  let best = null;
  let bestDist = Infinity;
  for (const player of world.home) {
    if (player.role === 'GK') continue;
    const d = Math.hypot(player.x - world.ball.x, player.y - world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best && best !== world.controlled) world.controlled = best;
}

/** A defender shoulder-to-shoulder with the carrier can win the ball. */
function trySteals(world) {
  const owner = world.ball.owner;
  if (!owner) return;
  const foes = owner.team === 'home' ? world.away : world.home;
  for (const foe of foes) {
    if (foe.tackleTimer > 0) continue;
    const d = Math.hypot(foe.x - world.ball.x, foe.y - world.ball.y);
    if (d < PLAYER.radius + BALL.radius + 12) {
      world.ball.owner = foe;
      world.stats.steals += 1;
      foe.tackleTimer = PLAYER.tackleCooldown;
      // The victim needs a beat before they can win it straight back.
      owner.cooldown = 0.45;
      owner.tackleTimer = PLAYER.tackleCooldown;
      foe.kickFlash = 0.15;
      break;
    }
  }
}

/** A team may shoot again once this long has passed since its last shot. */
export function canShoot(world, teamId) {
  return world.time - world.lastShotAt[teamId] >= 2.2;
}

function stepControlled(world, input, audio, dt) {
  const player = world.controlled;
  if (!player) return;
  const isCarrier = world.ball.owner === player;
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    dx /= len;
    dy /= len;
  }
  const wantSprint = input.sprint && player.stamina > 1 && len > 0;
  const maxSpeed = wantSprint ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
  if (len > 0) {
    player.vx += dx * PLAYER.accel * dt;
    player.vy += dy * PLAYER.accel * dt;
  } else {
    // No keys: stop, instead of sliding on forever.
    player.vx = approach(player.vx, 0, PLAYER.accel * dt);
    player.vy = approach(player.vy, 0, PLAYER.accel * dt);
  }
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > maxSpeed) {
    player.vx = (player.vx / speed) * maxSpeed;
    player.vy = (player.vy / speed) * maxSpeed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(PLAYER.radius, Math.min(PITCH.width - PLAYER.radius, player.x));
  player.y = Math.max(PLAYER.radius, Math.min(PITCH.height - PLAYER.radius, player.y));
  if (speed > 12) player.face = Math.atan2(player.vy, player.vx);

  if (isCarrier) {
    if (input.shootHeld) {
      world.shotCharging = true;
      world.shotCharge = Math.min(1, world.shotCharge + dt / BALL.shotChargeTime);
    }
    if (input.shootReleased && (world.shotCharging || world.shotCharge > 0)) {
      const team = player.team === 'home' ? TEAM_HOME : TEAM_AWAY;
      const goalX = attackGoalX(team.attack);
      const power = Math.max(0.25, world.shotCharge);
      // A harder strike is wilder: the aim drifts off the chosen post.
      const spread = (world.random() - 0.5) * 46 * power;
      const aimY = PITCH.height / 2 + (input.up ? -52 : 0) + (input.down ? 52 : 0) + spread;
      if (canShoot(world, player.team)) {
        shootBall(world.ball, player, goalX, aimY, power);
        world.lastShotAt[player.team] = world.time;
        if (player.team === 'home') world.stats.shotsHome += 1;
        else world.stats.shotsAway += 1;
        if (audio) playKick(audio, world.shotCharge > 0.6);
      }
      world.shotCharge = 0;
      world.shotCharging = false;
    }
    if (input.passPressed) {
      const mates = player.team === 'home' ? world.home : world.away;
      const team = player.team === 'home' ? TEAM_HOME : TEAM_AWAY;
      const receiver = bestPassTarget(player, mates, team.attack);
      if (receiver) {
        passBall(world.ball, player, receiver);
        if (player.team === 'home') world.stats.passesHome += 1;
        else world.stats.passesAway += 1;
        if (audio) playKick(audio, false);
      }
      world.shotCharge = 0;
      world.shotCharging = false;
    }
  } else if (input.shootReleased || input.passPressed) {
    // Tapping shoot without the ball lunges at it instead.
    world.shotCharge = 0;
    world.shotCharging = false;
  }
  if (!input.shootHeld) world.shotCharging = false;
}

/**
 * Advance the match by `dt` seconds. `input` may be null (attract mode).
 * Returns a bitmask of events that happened on this step.
 */
export function stepWorld(world, input, audio, dt) {
  let events = 0;
  world.time += dt;
  world.crowd = Math.max(0.25, world.crowd - dt * 0.12);
  world.crowdJump = Math.max(0, world.crowdJump - dt * 0.5);
  for (const player of [...world.home, ...world.away]) {
    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.tackleTimer > 0) player.tackleTimer -= dt;
    if (player.shootCooldown > 0) player.shootCooldown -= dt;
    if (player.kickFlash > 0) player.kickFlash -= dt;
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  if (world.phase === PHASE_TITLE) {
    if (input && (input.confirmPressed || input.mouseClicked)) {
      startMatch(world, audio);
      if (audio) playKick(audio, false);
    }
    idleSway(world, dt);
    return events;
  }

  if (world.phase === PHASE_FULLTIME) {
    if (input && (input.restartPressed || input.confirmPressed || input.mouseClicked)) {
      startMatch(world, audio);
    }
    idleSway(world, dt);
    return events;
  }

  if (world.phase === PHASE_KICKOFF) {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      world.phase = PHASE_PLAY;
      events |= EVENT_KICKOFF;
    }
    return events;
  }

  if (world.phase === PHASE_GOAL) {
    stepBall(world.ball, dt);
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.clock <= 0) {
        endMatch(world, audio);
        events |= EVENT_FULLTIME;
      } else {
        startKickoff(world, world.lastGoalTeam === 'home' ? 'away' : 'home', audio);
      }
    }
    return events;
  }

  // PHASE_PLAY
  world.clock -= dt;
  world.switchTimer -= dt;
  if (world.switchTimer <= 0) {
    autoSwitch(world);
    world.switchTimer = SWITCH_EVERY;
  }
  if (input) stepControlled(world, input, audio, dt);

  const teams = [
    { team: TEAM_HOME, own: world.home, foes: world.away },
    { team: TEAM_AWAY, own: world.away, foes: world.home },
  ];
  for (const { team, own, foes } of teams) {
    for (const player of own) {
      if (player === world.controlled && player.team === 'home') continue;
      const action = stepAiPlayer(player, team, own, foes, world.ball, world.ball.owner, dt, world.random);
      if (action && world.ball.owner === player) {
        if (action.action === 'shoot') {
          if (canShoot(world, player.team)) {
            shootBall(world.ball, player, action.aimX, action.aimY, action.power);
            world.lastShotAt[player.team] = world.time;
            if (player.team === 'home') world.stats.shotsHome += 1;
            else world.stats.shotsAway += 1;
            if (audio) playKick(audio, action.power > 0.6);
          } else {
            // Too soon after the last shot: keep the move going instead.
            movePlayerToward(player, attackGoalX(team.attack), PITCH.height / 2, PLAYER.maxSpeed, dt);
          }
        } else if (action.action === 'pass' && action.receiver) {
          passBall(world.ball, player, action.receiver);
          if (player.team === 'home') world.stats.passesHome += 1;
          else world.stats.passesAway += 1;
          if (audio) playKick(audio, false);
        } else if (action.action === 'clear') {
          // A long clearance upfield, away from the keeper's own goal.
          shootBall(
            world.ball,
            player,
            PITCH.width / 2 + team.attack * 140,
            player.y > PITCH.height / 2 ? PITCH.height / 2 - 130 : PITCH.height / 2 + 130,
            0.5,
          );
          if (audio) playKick(audio, false);
        }
      }
    }
  }

  // The ball is owned, loose, or changing hands.
  if (world.ball.owner) {
    const owner = world.ball.owner;
    owner.holdTime += dt;
    dribbleBall(world.ball, owner);
    trySteals(world);
  } else {
    stepBall(world.ball, dt);
    // A struck ball can be blocked by a body in its path.
    const allPlayers = [...world.home, ...world.away];
    for (const player of allPlayers) {
      if (world.ball.lastBlockBy === player) continue;
      if (deflectBall(world.ball, player, world.random)) {
        world.stats.blocks += 1;
        if (player.role === 'GK') world.stats.keeperBlocks += 1;
        break;
      }
    }
    if (Math.hypot(world.ball.vx, world.ball.vy) < 260) world.ball.lastBlockBy = null;
    const owner = findBallOwner(allPlayers, world.ball);
    if (owner && world.ball.z < 4) {
      world.ball.owner = owner;
      world.ball.passTarget = null;
      owner.holdTime = 0;
      // A fresh touch needs a beat before it can be a shot.
      owner.shootCooldown = Math.max(owner.shootCooldown, 0.35);
      if (owner.team === 'home' && owner.role !== 'GK') {
        world.controlled = owner;
        world.switchTimer = SWITCH_EVERY;
      }
    }
  }

  const goal = checkGoal(world.ball);
  if (goal) {
    onGoal(world, goal, audio);
    events |= EVENT_GOAL;
    return events;
  }
  if (world.clock <= 0) {
    world.clock = 0;
    // Let a shot already flying finish before the whistle; a held ball
    // or a dead ball ends the match at once.
    const ballSpeed = Math.hypot(world.ball.vx, world.ball.vy);
    const flying = !world.ball.owner && (ballSpeed > 60 || world.ball.z > 0);
    if (!flying) {
      endMatch(world, audio);
      events |= EVENT_FULLTIME;
    }
  }
  return events;
}

/** Gentle idle motion on the menu screens so they never look frozen. */
function idleSway(world, dt) {
  const t = world.time;
  for (const player of [...world.home, ...world.away]) {
    player.y = player.homeY + Math.sin(t * 1.4 + player.slot * 1.7) * 3;
  }
  world.ball.x = PITCH.width / 2 + Math.sin(t * 0.8) * 6;
  world.ball.y = PITCH.height / 2 + Math.cos(t * 0.8) * 4;
}

export { STEP };
