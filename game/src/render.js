// Everything the eye sees: the dusk stands, the striped pitch, the players,
// the ball, the scoreboard and the banners. All drawing is canvas 2D, and
// all measurements are in screen pixels unless a function says otherwise.
import { BALL, PALETTE, PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';
import { makeRandom } from './random.js';
import {
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_KICKOFF,
  PHASE_PLAY,
  PHASE_TITLE,
  matchMinute,
} from './world.js';

// The canvas backing store; CSS scales it to the window.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
// The pitch is drawn 1:1 at this offset, stands filling the rest.
export const PITCH_X = 160;
export const PITCH_Y = 96;

const CROWD_SEATS = (() => {
  const random = makeRandom(7);
  const seats = [];
  const regions = [
    // Left and right stands, top and bottom stands.
    { x0: 14, y0: 84, x1: 146, y1: 788 },
    { x0: 1134, y0: 84, x1: 1266, y1: 788 },
    { x0: 160, y0: 68, x1: 1120, y1: 90 },
    { x0: 160, y0: 706, x1: 1120, y1: 792 },
  ];
  for (let i = 0; i < 420; i += 1) {
    const region = regions[i % regions.length];
    seats.push({
      x: region.x0 + random() * (region.x1 - region.x0),
      y: region.y0 + random() * (region.y1 - region.y0),
      r: 2.4 + random() * 2.2,
      phase: random() * Math.PI * 2,
    });
  }
  return seats;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawBackground(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, PALETTE.duskTop);
  sky.addColorStop(0.55, '#7a5a7d');
  sky.addColorStop(1, PALETTE.duskBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Floodlight glow in the two top corners.
  for (const x of [70, VIEW_WIDTH - 70]) {
    const glow = ctx.createRadialGradient(x, 26, 4, x, 26, 120);
    glow.addColorStop(0, 'rgba(255,244,200,0.9)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 120, 0, 240, 140);
  }
}

function drawStands(ctx, world) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 64, VIEW_WIDTH, VIEW_HEIGHT - 64);
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 64, VIEW_WIDTH, 10);
  // The running track ringing the pitch.
  ctx.fillStyle = PALETTE.track;
  roundRect(ctx, PITCH_X - 34, PITCH_Y - 30, PITCH.width + 68, PITCH.height + 60, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, PITCH_X - 34, PITCH_Y - 30, PITCH.width + 68, PITCH.height + 60, 26);
  ctx.stroke();
  // The crowd: dots that bounce when a goal goes in.
  const jump = world.crowdJump;
  const excitement = world.crowd;
  for (let i = 0; i < CROWD_SEATS.length; i += 1) {
    const seat = CROWD_SEATS[i];
    const bounce = Math.abs(Math.sin(world.time * 9 + seat.phase)) * jump * 7 * excitement;
    ctx.fillStyle = world.crowdColors[i % world.crowdColors.length];
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(seat.x, seat.y - bounce, seat.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPitch(ctx) {
  const x = PITCH_X;
  const y = PITCH_Y;
  const w = PITCH.width;
  const h = PITCH.height;
  // Mowing stripes.
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(x + (w / 12) * i, y, w / 12 + 1, h);
  }
  // Soft light from the floodlights.
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(gx, y + h / 2 - 150, 132 * dir, 300);
    ctx.strokeRect(gx, y + h / 2 - 78, 52 * dir, 156);
    ctx.beginPath();
    ctx.arc(gx + 132 * dir, y + h / 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + 120 * dir, y + h / 2, 68, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }
  // Corner arcs.
  ctx.lineWidth = 2;
  for (const [cx, cy, a0] of [
    [x, y, 0],
    [x + w, y, Math.PI / 2],
    [x + w, y + h, Math.PI],
    [x, y + h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  drawGoal(ctx, x - PITCH.goalDepth, y + h / 2, -1);
  drawGoal(ctx, x + w, y + h / 2, 1);
}

function drawGoal(ctx, gx, cy, dir) {
  const top = cy - PITCH.goalHalf;
  const depth = PITCH.goalDepth;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, top, depth, PITCH.goalHalf * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    const ny = top + (PITCH.goalHalf * 2 * i) / 5;
    ctx.beginPath();
    ctx.moveTo(gx, ny);
    ctx.lineTo(gx + depth * dir, ny);
    ctx.stroke();
  }
  for (let i = 1; i < 3; i += 1) {
    const nx = gx + (depth * dir * i) / 3;
    ctx.beginPath();
    ctx.moveTo(nx, top);
    ctx.lineTo(nx, top + PITCH.goalHalf * 2);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.fillStyle = '#fff6e8';
  ctx.fillRect(gx - 3, top - 4, 6, 8);
  ctx.fillRect(gx - 3, top + PITCH.goalHalf * 2 - 4, 6, 8);
  ctx.fillRect(gx - 3, top - 4, 6, PITCH.goalHalf * 2 + 8);
}

function drawPlayer(ctx, player, world) {
  const x = PITCH_X + player.x;
  const y = PITCH_Y + player.y;
  const team = player.team === 'home' ? TEAM_HOME : TEAM_AWAY;
  const isControlled = world.phase === PHASE_PLAY && world.controlled === player;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.stroke();
    // The marker above the controlled player.
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(x, y - 30);
    ctx.lineTo(x - 7, y - 40);
    ctx.lineTo(x + 7, y - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt with a darker ring, shorts hint below.
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(x, y, 12.5, 0, Math.PI * 2);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(player.face) * 11, y + Math.sin(player.face) * 11);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + 0.5);
  if (player.kickFlash > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, player.kickFlash * 5)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (isControlled) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.fillText('YOU', x, y - 46);
  }
}

function drawBall(ctx, ball) {
  const x = PITCH_X + ball.x;
  const groundY = PITCH_Y + ball.y;
  const z = ball.z || 0;
  const y = groundY - z;
  const scale = 1 + z / 220;
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.32 - z / 260)})`;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 7, 10 * (1 - z / 400), 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fdfdf8';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pentagon dots, turning as the ball rolls.
  ctx.fillStyle = '#22252b';
  for (let i = 0; i < 5; i += 1) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    const px = x + Math.cos(a) * 4.6 * scale;
    const py = y + Math.sin(a) * 4.6 * scale;
    ctx.beginPath();
    ctx.arc(px, py, 1.7 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
}

// The ball radius comes from config; the drawing math reads in one place.
function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.translate(PITCH_X + p.x, PITCH_Y + p.y);
    ctx.rotate(p.spin * p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }
}

function drawScoreboard(ctx, world) {
  const cx = VIEW_WIDTH / 2;
  const w = 430;
  const h = 52;
  const x = cx - w / 2;
  const y = 8;
  ctx.fillStyle = PALETTE.board;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  // Team chips.
  ctx.fillStyle = TEAM_HOME.shirt;
  roundRect(ctx, x + 12, y + 14, 34, 24, 6);
  ctx.fill();
  ctx.fillStyle = TEAM_AWAY.shirt;
  roundRect(ctx, x + w - 46, y + 14, 34, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COR', x + 29, y + 26);
  ctx.fillText('AZU', x + w - 29, y + 26);
  ctx.font = '900 26px Arial, sans-serif';
  ctx.fillText(`${world.scoreHome}  –  ${world.scoreAway}`, cx, y + 25);
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(formatClock(world.clock), cx, y + 44);
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('SUNSET CUP', 16, 26);
  ctx.textAlign = 'right';
  ctx.fillText(`${matchMinute(world)}'`, VIEW_WIDTH - 16, 26);
}

function drawHud(ctx, world) {
  drawScoreboard(ctx, world);
  // Stamina bar for the controlled player, bottom left.
  const player = world.controlled;
  if (world.phase === PHASE_PLAY && player) {
    const x = 16;
    const y = VIEW_HEIGHT - 44;
    ctx.fillStyle = 'rgba(16,24,40,0.72)';
    roundRect(ctx, x - 6, y - 6, 208, 34, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT  (hold SHIFT)', x, y + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, x + 118, y - 4, 76, 9, 4);
    ctx.fill();
    ctx.fillStyle = player.stamina > 30 ? '#8fd694' : '#ffb020';
    const sw = 76 * Math.max(0, player.stamina / 100);
    if (sw > 2) {
      roundRect(ctx, x + 118, y - 4, sw, 9, 4);
      ctx.fill();
    }
  }
  // Shot power meter while charging.
  if (world.shotCharging && world.controlled) {
    const px = PITCH_X + world.controlled.x;
    const py = PITCH_Y + world.controlled.y - 56;
    ctx.fillStyle = 'rgba(16,24,40,0.8)';
    roundRect(ctx, px - 42, py - 8, 84, 12, 6);
    ctx.fill();
    const power = world.shotCharge;
    ctx.fillStyle = power > 0.66 ? '#ff6b5e' : power > 0.33 ? '#ffc93c' : '#8fd694';
    roundRect(ctx, px - 40, py - 6, 80 * power, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', px, py - 16);
  }
  // Controls hint, bottom right, fading once play is under way.
  if (world.phase === PHASE_PLAY) {
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = '11px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · hold SPACE to shoot, W/S aims the corner · X pass · SHIFT sprint', VIEW_WIDTH - 16, VIEW_HEIGHT - 18);
  }
  // Match feed, bottom left above the stamina bar.
  ctx.textAlign = 'left';
  ctx.font = '12px Arial, sans-serif';
  world.feed.slice(-3).forEach((event, i) => {
    const y = VIEW_HEIGHT - 96 + i * 17;
    ctx.fillStyle = 'rgba(16,24,40,0.55)';
    const text = `${event.minute}'  ${event.text}`;
    const width = ctx.measureText(text).width + 14;
    roundRect(ctx, 10, y - 10, width, 16, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(text, 17, y - 1);
  });
}

function drawGoalBanner(ctx, world) {
  const pop = Math.min(1, (GOAL_BANNER_TOTAL - world.phaseTimer) / 0.25);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, pop * 1.4);
  ctx.fillStyle = 'rgba(16,24,40,0.55)';
  roundRect(ctx, -260, -78, 520, 156, 24);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -18);
  const scorer = world.lastGoalTeam === 'home' ? 'Coral FC' : 'Azure FC';
  ctx.fillStyle = '#ffc93c';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText(`${scorer}  ${world.scoreHome} – ${world.scoreAway}`, 0, 44);
  ctx.restore();
}

const GOAL_BANNER_TOTAL = 2.8;

function drawKickoffBanner(ctx, world) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '900 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = world.kickoffTeam === 'home' ? 'Coral to kick off' : 'Azure to kick off';
  ctx.fillText(label, VIEW_WIDTH / 2, 150);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(20,26,48,0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e8';
  ctx.font = '900 96px Georgia, serif';
  ctx.fillText('SUNSET CUP', VIEW_WIDTH / 2, 210);
  ctx.fillStyle = '#ffc93c';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('Coral FC  vs  Azure FC  ·  a two-minute final under the lights', VIEW_WIDTH / 2, 282);
  // The two kits, drawn as shirts.
  for (const [team, cx] of [[TEAM_HOME, VIEW_WIDTH / 2 - 120], [TEAM_AWAY, VIEW_WIDTH / 2 + 120]]) {
    ctx.fillStyle = team.shirt;
    roundRect(ctx, cx - 42, 330, 84, 84, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '900 30px Arial, sans-serif';
    ctx.fillText(team.short, cx, 372);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('WASD or arrows to move  ·  hold SPACE, release to shoot  ·  hold W/S while charging to pick a corner', VIEW_WIDTH / 2, 480);
  ctx.fillText('X to pass  ·  SHIFT to sprint  ·  score more than Azure before the clock runs out', VIEW_WIDTH / 2, 514);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.fillStyle = `rgba(255,201,60,${pulse})`;
  ctx.font = '900 30px Arial, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW_WIDTH / 2, 590);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(20,26,48,0.66)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e8';
  ctx.font = '900 64px Georgia, serif';
  ctx.fillText('FULL TIME', VIEW_WIDTH / 2, 220);
  ctx.font = '900 54px Arial, sans-serif';
  ctx.fillStyle = '#ffc93c';
  ctx.fillText(`Coral ${world.scoreHome}  –  ${world.scoreAway} Azure`, VIEW_WIDTH / 2, 306);
  const result = world.scoreHome === world.scoreAway
    ? 'Honours even under the sunset.'
    : world.scoreHome > world.scoreAway
      ? 'Coral lift the Sunset Cup!'
      : 'Azure take it this time.';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText(result, VIEW_WIDTH / 2, 366);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(
    `Shots  Coral ${world.stats.shotsHome} – ${world.stats.shotsAway} Azure   ·   Passes  Coral ${world.stats.passesHome} – ${world.stats.passesAway} Azure`,
    VIEW_WIDTH / 2,
    420,
  );
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.fillStyle = `rgba(255,201,60,${pulse})`;
  ctx.font = '900 26px Arial, sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', VIEW_WIDTH / 2, 500);
}

/** Draw the whole scene for this frame. */
export function render(ctx, world) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawBackground(ctx);
  drawStands(ctx, world);
  drawPitch(ctx);
  // Players furthest up the pitch draw first so lower ones overlap.
  const players = [...world.home, ...world.away].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, player, world);
  drawBall(ctx, world.ball);
  drawParticles(ctx, world);
  drawHud(ctx, world);
  if (world.phase === PHASE_GOAL) drawGoalBanner(ctx, world);
  if (world.phase === PHASE_KICKOFF) drawKickoffBanner(ctx, world);
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE_FULLTIME) drawFullTime(ctx, world);
}
