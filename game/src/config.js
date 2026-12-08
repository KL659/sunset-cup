// Sunset Cup: pitch, teams, timings and palette in one place.
export const PITCH = {
  width: 960,
  height: 600,
  // Goal mouths sit on the left and right edges, centred vertically.
  goalHalf: 72,
  goalDepth: 26,
  // Rounded corner radius of the playing surface.
  corner: 18,
};

// A full match lasts two minutes of play; short enough to finish, long
// enough for a comeback.
export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;

export const TEAM_HOME = {
  id: 'home',
  name: 'CORAL',
  fullName: 'Coral FC',
  short: 'COR',
  shirt: '#ff6b5e',
  shirtDark: '#d84a3e',
  shorts: '#fff3e6',
  sock: '#ff6b5e',
  // Home attacks the right-hand goal.
  attack: 1,
};

export const TEAM_AWAY = {
  id: 'away',
  name: 'AZURE',
  fullName: 'Azure FC',
  short: 'AZU',
  shirt: '#3f8efc',
  shirtDark: '#2b6fd6',
  shorts: '#0f2a4a',
  sock: '#3f8efc',
  // Away attacks the left-hand goal.
  attack: -1,
};

// Five a side: a keeper, two defenders, a midfielder and a forward.
export const FORMATION = [
  { role: 'GK', x: 0.06, y: 0.5, number: 1 },
  { role: 'DF', x: 0.24, y: 0.26, number: 2 },
  { role: 'DF', x: 0.24, y: 0.74, number: 3 },
  { role: 'MF', x: 0.46, y: 0.5, number: 8 },
  { role: 'FW', x: 0.66, y: 0.5, number: 9 },
];

export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 255,
  sprintSpeed: 335,
  // Sprint drains stamina; walking it back is slower than draining it.
  staminaDrain: 32,
  staminaRegen: 16,
  // How close the ball must be to count as controlled.
  controlRadius: 26,
  // A tackle only works this often, so a duel is not a coin flip every frame.
  tackleCooldown: 0.9,
};

export const BALL = {
  radius: 9,
  // Rolling friction per second, applied exponentially.
  friction: 1.35,
  // A dribbled ball trails its carrier instead of rolling free.
  dribbleOffset: 20,
  // Shot speed from a tap to a fully charged strike.
  shotMin: 430,
  shotMax: 980,
  shotChargeTime: 0.9,
  passSpeed: 520,
  // A shot leaves the ground: its peak height in pixels.
  shotRise: 46,
};

export const PALETTE = {
  grassA: '#69a84f',
  grassB: '#5d9a46',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  stand: '#2e3a4e',
  standRoof: '#232c3d',
  track: '#c98f5f',
  duskTop: '#2b3a67',
  duskBottom: '#e8907c',
  board: 'rgba(16,24,40,0.82)',
  cream: '#fff6e8',
  ink: '#1d2733',
  gold: '#ffc93c',
};
