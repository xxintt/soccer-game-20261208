// Sunset Strikers — shared constants: pitch geometry, teams, match rules, tuning.
// One clear job: every number the rest of the game agrees on lives here.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch sits inside the crowd stands.
export const FIELD = { x: 150, y: 120, w: 980, h: 560 };
export const GOAL_DEPTH = 30;
export const GOAL_HALF = 72; // goal mouth half-height
export const FIELD_CX = FIELD.x + FIELD.w / 2;
export const FIELD_CY = FIELD.y + FIELD.h / 2;

export const PLAYER_R = 15;
export const BALL_R = 9;

export const MATCH_SECONDS = 120; // 2:00 on the clock
export const WIN_GOALS = 3; // first to 3 ends the match early

export const TEAMS = {
  blue: {
    key: 'blue',
    name: 'Azure Coast',
    short: 'AZR',
    shirt: '#2f7fe0',
    shirtDark: '#1d5cb0',
    shorts: '#f2f6ff',
    attackDir: 1, // attacks the right-hand goal
  },
  red: {
    key: 'red',
    name: 'Crimson Harbor',
    short: 'CRI',
    shirt: '#e04a3a',
    shirtDark: '#b03024',
    shorts: '#fff3f0',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Formation anchors, as fractions of the field (0..1 across, 0..1 down),
// given from the blue side's point of view; red mirrors them.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.24 },
  { role: 'DF', x: 0.28, y: 0.76 },
  { role: 'FW', x: 0.55, y: 0.3 },
  { role: 'FW', x: 0.55, y: 0.7 },
];

export const TUNE = {
  playerAccel: 2600,
  playerMax: 255,
  sprintMax: 345,
  sprintDrain: 34, // stamina per second while sprinting
  sprintRegen: 16, // stamina per second while not sprinting
  staminaShootMin: 12, // a tired shot is weaker
  ballFriction: 1.55, // exponential damping per second
  ballStop: 12,
  passSpeed: 560,
  shootSpeed: 820,
  shootRise: 150, // shot arc height (px of fake z)
  dribbleOffset: 24, // ball sits this far ahead of the carrier
  stealCooldown: 0.7,
  aiReaction: 0.12,
  goalCelebrate: 2.6, // seconds the GOAL! banner stays up
  kickoffPause: 0.9,
};
