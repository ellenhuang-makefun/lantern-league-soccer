// Match simulation: players, ball physics, team AI, goals and restarts.
import { PITCH, GOAL, MATCH_SECONDS, TEAMS, FORMATION, SKIN, HAIR, clamp, dist, len } from './config.js';
import { kickSound, whistleSound, postSound, crowdSound } from './audio.js';

const CX = (PITCH.left + PITCH.right) / 2;
const CY = (PITCH.top + PITCH.bottom) / 2;
let seed = 7;
export function rng() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
export function setSeed(value) { seed = Math.max(1, value | 0); }

export function makePlayer(team, slot, index) {
  const dir = TEAMS[team].attack;
  const fx = dir > 0 ? slot.x : 1 - slot.x;
  const x = PITCH.left + fx * (PITCH.right - PITCH.left);
  const y = PITCH.top + slot.y * (PITCH.bottom - PITCH.top);
  return {
    team, role: slot.role, number: slot.number, index,
    x, y, vx: 0, vy: 0, homeX: x, homeY: y,
    face: dir, faceY: 0, stamina: 100, tackleCd: 0, stun: 0, dive: 0,
    skin: SKIN[(index + team * 3) % SKIN.length],
    hair: HAIR[(index * 2 + team) % HAIR.length],
    phase: rng() * 6.28, speedNow: 0,
  };
}
export function makeMatch() {
  const players = [];
  for (let team = 0; team < 2; team++)
    FORMATION.forEach((slot, i) => players.push(makePlayer(team, slot, i)));
  return {
    mode: 'menu', clock: 0, score: [0, 0], players,
    ball: { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, receiver: null, trail: [] },
    selected: 5, difficulty: 1, message: 'Shape the move. Pick the corner.',
    banner: '', bannerT: 0, excitement: 0.25, confetti: [],
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0] },
    possession: [0, 0], tactics: 1, momentum: 0,
    charge: 0, charging: false, aiThink: 0, restartT: 0, kickoffTeam: 0,
    lastScorer: -1, paused: false,
  };
}
export function resetPositions(state, kickoffTeam) {
  for (const p of state.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.stun = 0;
    p.face = TEAMS[p.team].attack; p.faceY = 0;
  }
  const taker = state.players.find(p => p.team === kickoffTeam && p.number === 9);
  taker.x = CX - TEAMS[kickoffTeam].attack * 18; taker.y = CY;
  Object.assign(state.ball, { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: taker, receiver: null, trail: [] });
  state.selected = state.players.indexOf(taker.team === 0 ? taker : state.players[5]);
  if (kickoffTeam !== 0) state.selected = 5;
}
export function startMatch(state) {
  state.score = [0, 0]; state.clock = 0; state.mode = 'play'; state.paused = false;
  state.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0] };
  state.possession = [0, 0]; state.momentum = 0;
  for (const p of state.players) p.stamina = 100;
  resetPositions(state, 0);
  state.message = 'Kick-off. WASD to move, Space to pass, hold mouse to shoot.';
  whistleSound(false);
}
function nearest(state, team, point, skipRole) {
  let best = null, bestD = 1e9;
  for (const p of state.players) {
    if (p.team !== team || p.role === skipRole) continue;
    const d = dist(p, point);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
export function switchPlayer(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 0) { state.selected = state.players.indexOf(ball.owner); return; }
  const p = nearest(state, 0, ball, 'GK');
  if (p) state.selected = state.players.indexOf(p);
}
function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y, d = len(dx, dy);
  const want = Math.min(speed, d * 4);
  p.vx += ((dx / d) * want - p.vx) * Math.min(1, dt * 7);
  p.vy += ((dy / d) * want - p.vy) * Math.min(1, dt * 7);
  if (d > 4) { p.face = dx / d; p.faceY = dy / d; }
}

export function passBall(state, from, aimX, aimY, through = false) {
  let best = null, bestScore = -1e9;
  for (const p of state.players) {
    if (p.team !== from.team || p === from || p.role === 'GK') continue;
    const dx = p.x - from.x, dy = p.y - from.y, d = len(dx, dy);
    const align = (dx * aimX + dy * aimY) / d;
    const forward = TEAMS[from.team].attack * dx;
    const score = align * 260 - d * 0.35 + forward * 0.22 + (through ? forward * 0.5 : 0);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (!best) return;
  const lead = through ? 0.85 : 0.28;
  const tx = best.x + best.vx * lead + (through ? TEAMS[from.team].attack * 95 : 0);
  const ty = clamp(best.y + best.vy * lead, PITCH.top + 24, PITCH.bottom - 24);
  const dx = tx - state.ball.x, dy = ty - state.ball.y, d = len(dx, dy);
  const speed = clamp(d * 2.5, 330, 720);
  Object.assign(state.ball, { vx: dx / d * speed, vy: dy / d * speed, vz: through ? 55 : 18, owner: null, receiver: best, lastTouch: from.team });
  state.stats.passes[from.team]++;
  state.message = through ? 'Threaded into space.' : `Pass finds No. ${best.number}.`;
  kickSound(0.35);
}
export function shootBall(state, from, aimX, aimY, power) {
  const goalX = TEAMS[from.team].attack > 0 ? PITCH.right + 18 : PITCH.left - 18;
  let tx = aimX, ty = aimY;
  if (from.team === 1 || Math.abs(aimX - from.x) < 30) {
    tx = goalX;
    ty = CY + (rng() < 0.5 ? -1 : 1) * (26 + rng() * 24) * (power > 0.9 ? 1.25 : 1);
  }
  const spread = from.team === 1 ? 34 + power * 46 : power * 26;
  ty += (rng() - 0.5) * spread;
  const dx = tx - state.ball.x, dy = ty - state.ball.y, d = len(dx, dy);
  const speed = 540 + power * 560;
  Object.assign(state.ball, {
    vx: dx / d * speed, vy: dy / d * speed,
    vz: 90 + power * 260, owner: null, receiver: null, lastTouch: from.team,
  });
  state.stats.shots[from.team]++;
  state.excitement = Math.min(1, state.excitement + 0.35);
  state.message = power > 0.75 ? 'Struck with real venom.' : 'Shot on goal.';
  kickSound(0.4 + power * 0.6);
}
export function tackle(state, p, slide = false) {
  const ball = state.ball;
  if (p.tackleCd > 0 || p.stun > 0) return;
  p.tackleCd = slide ? 0.9 : 0.55;
  const carrier = ball.owner;
  if (slide) { p.vx += p.face * 330; p.vy += p.faceY * 330; }
  if (carrier && carrier.team !== p.team && dist(p, carrier) < (slide ? 46 : 34)) {
    const winChance = slide ? 0.82 : 0.62;
    if (rng() < winChance) {
      ball.owner = p; ball.receiver = null; ball.lastTouch = p.team;
      carrier.stun = 0.55; state.stats.tackles[p.team]++;
      state.message = slide ? 'Sliding tackle wins it clean.' : 'Pressed and pinched.';
      if (p.team === 0) state.selected = state.players.indexOf(p);
    } else {
      p.stun = 0.5;
      state.message = 'The carrier rides the challenge.';
    }
  }
}
function goalScored(state, team) {
  state.score[team]++;
  state.lastScorer = team;
  state.mode = 'goal'; state.restartT = 2.6; state.excitement = 1;
  state.banner = team === 0 ? 'GOAL! CORAL COMETS' : 'GOAL! TEAL TIDES';
  state.message = team === 0 ? 'The lanterns shake. Coral score.' : 'Teal finish the move.';
  for (let i = 0; i < 90; i++) state.confetti.push({
    x: state.ball.x, y: state.ball.y,
    vx: (rng() - 0.5) * 360, vy: -80 - rng() * 260,
    life: 1.4 + rng(), hue: [8, 174, 45, 265][i % 4],
  });
  crowdSound(); whistleSound(false);
}
function restartOut(state, kind, team) {
  const ball = state.ball;
  const taker = nearest(state, team, ball, 'GK');
  if (kind === 'corner') {
    ball.x = TEAMS[team].attack > 0 ? PITCH.right - 14 : PITCH.left + 14;
    ball.y = ball.y < CY ? PITCH.top + 14 : PITCH.bottom - 14;
    state.message = 'Corner. Bodies crowd the box.';
  } else if (kind === 'goalkick') {
    const gk = state.players.find(p => p.team === team && p.role === 'GK');
    ball.x = gk.x + TEAMS[team].attack * 36; ball.y = CY;
    Object.assign(ball, { vx: 0, vy: 0, vz: 0, z: 0, owner: gk, receiver: null });
    state.message = 'Goal kick. Build again.';
    return;
  } else {
    ball.x = clamp(ball.x, PITCH.left + 16, PITCH.right - 16);
    ball.y = ball.y < CY ? PITCH.top + 12 : PITCH.bottom - 12;
    state.message = 'Throw-in. Keep the shape.';
  }
  taker.x = ball.x - TEAMS[team].attack * 16; taker.y = ball.y;
  Object.assign(ball, { vx: 0, vy: 0, vz: 0, z: 0, owner: taker, receiver: null });
  if (team === 0) state.selected = state.players.indexOf(taker);
}

function aiCarrier(state, p, dt) {
  const dir = TEAMS[p.team].attack;
  const goalX = dir > 0 ? PITCH.right : PITCH.left;
  const pressure = nearest(state, 1 - p.team, p, 'GK');
  const pressD = pressure ? dist(pressure, p) : 999;
  state.aiThink -= dt;
  const distGoal = Math.abs(goalX - p.x);
  if (state.aiThink <= 0) {
    state.aiThink = 0.45 + rng() * 0.5;
    if (distGoal < 300 && rng() < 0.58) {
      shootBall(state, p, goalX, CY, 0.45 + rng() * 0.4); return;
    }
    if (pressD < 95 && rng() < 0.78) {
      passBall(state, p, dir, (CY - p.y) / 300, rng() < 0.3); return;
    }
    if (rng() < 0.16) { passBall(state, p, dir, rng() - 0.5, false); return; }
  }
  const laneY = CY + Math.sin(state.clock * 0.7 + p.index) * 130;
  moveToward(p, goalX, laneY, 205 + state.difficulty * 22, dt);
}
function aiPlayer(state, p, dt) {
  const ball = state.ball;
  const dir = TEAMS[p.team].attack;
  const aiSpeed = (p.team === 1 ? 188 + state.difficulty * 24 : 198);
  if (p.role === 'GK') {
    const lineX = TEAMS[p.team].goalX + dir * 34;
    const rush = dist(p, ball) < 130 && (!ball.owner || ball.owner.team !== p.team);
    moveToward(p, rush ? ball.x : lineX,
      rush ? ball.y : clamp(ball.y, GOAL.top + 18, GOAL.bottom - 18), rush ? 265 : 215, dt);
    return;
  }
  if (ball.owner === p) { aiCarrier(state, p, dt); return; }
  if (ball.receiver === p) { moveToward(p, ball.x + ball.vx * 0.18, ball.y + ball.vy * 0.18, 255, dt); return; }
  const myTeamBall = ball.owner && ball.owner.team === p.team;
  const loose = !ball.owner;
  const chaser = nearest(state, p.team, ball, 'GK');
  const second = state.players.filter(q => q.team === p.team && q.role !== 'GK')
    .sort((a, b) => dist(a, ball) - dist(b, ball))[1];
  if ((loose && p === chaser) || (!myTeamBall && ball.owner && p === chaser)) {
    moveToward(p, ball.x, ball.y, aiSpeed + 42, dt);
    if (ball.owner && ball.owner.team !== p.team && dist(p, ball.owner) < 32) tackle(state, p, false);
    return;
  }
  if (!myTeamBall && ball.owner && p === second && p.team === 1) {
    moveToward(p, ball.x - dir * 70, ball.y + (p.y < CY ? -55 : 55), aiSpeed + 18, dt);
    return;
  }
  const shift = clamp((ball.x - CX) * 0.34, -190, 190);
  const tacticShift = p.team === 0 ? (state.tactics - 1) * 70 : 0;
  const support = myTeamBall ? dir * 55 : 0;
  moveToward(p, clamp(p.homeX + shift + support + tacticShift, PITCH.left + 26, PITCH.right - 26),
    clamp(p.homeY + (ball.y - CY) * 0.16, PITCH.top + 26, PITCH.bottom - 26), aiSpeed, dt);
}
function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const o = ball.owner;
    const ahead = o.role === 'GK' ? 20 : 19;
    ball.x = o.x + o.face * ahead;
    ball.y = o.y + o.faceY * ahead;
    ball.vx = o.vx; ball.vy = o.vy; ball.z = 0; ball.vz = 0;
    ball.trail.length = 0;
    return;
  }
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  ball.z += ball.vz * dt; ball.vz -= 620 * dt;
  if (ball.z < 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) > 70 ? -ball.vz * 0.42 : 0; }
  const drag = ball.z > 2 ? 0.12 : 0.85;
  ball.vx *= Math.max(0, 1 - drag * dt);
  ball.vy *= Math.max(0, 1 - drag * dt);
  const inMouth = ball.y > GOAL.top + 4 && ball.y < GOAL.bottom - 4;
  for (const postY of [GOAL.top, GOAL.bottom]) {
    for (const postX of [PITCH.left, PITCH.right]) {
      if (Math.hypot(ball.x - postX, ball.y - postY) < 13 && Math.abs(ball.vx) > 120) {
        ball.vx *= -0.55; ball.vy += (ball.y < postY ? -90 : 90);
        state.message = 'Off the post!'; postSound();
      }
    }
  }
  if (ball.x < PITCH.left - 8 && inMouth) return goalScored(state, 1);
  if (ball.x > PITCH.right + 8 && inMouth) return goalScored(state, 0);
  if (ball.y < PITCH.top - 6 || ball.y > PITCH.bottom + 6)
    return restartOut(state, 'throw', 1 - ball.lastTouch);
  if (ball.x < PITCH.left - 10 || ball.x > PITCH.right + 10) {
    const attackingRight = ball.x > PITCH.right;
    const defendingTeam = attackingRight ? 1 : 0;
    if (ball.lastTouch === defendingTeam) return restartOut(state, 'corner', 1 - defendingTeam);
    return restartOut(state, 'goalkick', defendingTeam);
  }
  // First touch: a receiver gathers, a keeper smothers, a loose ball is claimed.
  for (const p of state.players) {
    if (p.stun > 0) continue;
    const reach = p.role === 'GK' ? 42 : 24;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (dist(p, ball) < reach && ball.z < 40) {
      if (p.role === 'GK' && speed > 520 && rng() < 0.6) {
        p.dive = ball.y < p.y ? -1 : 1;
        ball.vx *= -0.35; ball.vy += (rng() - 0.5) * 260; ball.vz = 120;
        state.message = 'Parried away by the keeper!';
        return;
      }
      ball.owner = p; ball.receiver = null; ball.lastTouch = p.team;
      p.face = TEAMS[p.team].attack; p.faceY = 0;
      if (p.team === 0) state.selected = state.players.indexOf(p);
      if (p.role === 'GK') state.message = 'Safe hands from the keeper.';
      return;
    }
  }
}

export function stepMatch(state, input, dt) {
  state.excitement = Math.max(0.22, state.excitement - dt * 0.08);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 420 * dt; c.life -= dt;
  }
  state.confetti = state.confetti.filter(c => c.life > 0);
  if (state.mode === 'goal') {
    state.restartT -= dt;
    if (state.restartT <= 0) {
      if (state.clock >= MATCH_SECONDS) return finishMatch(state);
      state.mode = 'play'; state.banner = '';
      resetPositions(state, 1 - state.lastScorer);
      state.message = 'Back to the centre. Go again.';
    }
    return;
  }
  if (state.mode !== 'play' || state.paused) return;
  state.clock += dt;
  if (state.ball.owner) {
    state.possession[state.ball.owner.team] += dt;
    const swing = state.ball.owner.team === 0 ? 1 : -1;
    state.momentum = clamp(state.momentum + swing * dt * 0.22, -1, 1);
  }
  if (state.clock >= MATCH_SECONDS && state.mode === 'play') {
    // Let a shot already flying finish before the whistle.
    if (state.ball.owner || Math.hypot(state.ball.vx, state.ball.vy) < 260) return finishMatch(state);
    if (state.clock > MATCH_SECONDS + 4) return finishMatch(state);
  }
  const controlled = state.players[state.selected];
  for (const p of state.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.dive *= Math.max(0, 1 - dt * 2.4);
    if (p === controlled && p.team === 0) continue;
    if (p.stun <= 0) aiPlayer(state, p, dt);
    else { p.vx *= 0.86; p.vy *= 0.86; }
  }
  // Human player: acceleration, sprint stamina and facing.
  const p = controlled;
  if (p && p.stun <= 0) {
    const sprinting = input.sprint && p.stamina > 2 && (input.x || input.y);
    const top = sprinting ? 338 : 252;
    p.stamina = clamp(p.stamina + (sprinting ? -26 : 11) * dt, 0, 100);
    if (input.x || input.y) {
      const d = len(input.x, input.y);
      p.vx += ((input.x / d) * top - p.vx) * Math.min(1, dt * 8);
      p.vy += ((input.y / d) * top - p.vy) * Math.min(1, dt * 8);
      p.face = input.x / d; p.faceY = input.y / d;
    } else { p.vx *= Math.max(0, 1 - dt * 7); p.vy *= Math.max(0, 1 - dt * 7); }
  }
  for (const q of state.players) {
    q.x = clamp(q.x + q.vx * dt, PITCH.left - 22, PITCH.right + 22);
    q.y = clamp(q.y + q.vy * dt, PITCH.top - 8, PITCH.bottom + 8);
    q.speedNow = Math.hypot(q.vx, q.vy);
    q.phase += dt * (2 + q.speedNow * 0.045);
    if (q !== controlled && q.stamina < 100) q.stamina = Math.min(100, q.stamina + dt * 5);
  }
  // Gentle separation so bodies never stack into one blob.
  for (let i = 0; i < state.players.length; i++) for (let j = i + 1; j < state.players.length; j++) {
    const a = state.players[i], b = state.players[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 26) {
      const push = (26 - d) / 2;
      a.x -= dx / d * push; a.y -= dy / d * push;
      b.x += dx / d * push; b.y += dy / d * push;
    }
  }
  if (state.charging) state.charge = clamp(state.charge + dt * 1.15, 0, 1);
  stepBall(state, dt);
  if (state.ball.owner && state.ball.owner.team === 0)
    state.selected = state.players.indexOf(state.ball.owner);
}
export function finishMatch(state) {
  state.mode = 'end'; state.banner = 'FULL TIME'; state.charging = false; state.charge = 0;
  const [a, b] = state.score;
  state.message = a > b ? 'Coral Comets take the lanterns home.'
    : b > a ? 'Teal Tides win under the lights.' : 'Honours even at full time.';
  whistleSound(true); crowdSound();
}
// Deterministic staged scenes for screenshots: real state, real renderer.
export function stageScene(state, name) {
  startMatch(state);
  if (name === 'start') { state.mode = 'menu'; return; }
  if (name === 'play') {
    state.clock = 107; state.score = [2, 1]; state.tactics = 2;
    state.possession = [58, 49]; state.momentum = 0.55;
    const shooter = state.players[5];
    shooter.x = 930; shooter.y = 452; shooter.face = 0.94; shooter.faceY = -0.34;
    state.players[6].x = 1015; state.players[6].y = 286;
    state.players[4].x = 720; state.players[4].y = 545;
    state.players[10].x = 975; state.players[10].y = 405;
    state.players[11].x = 1060; state.players[11].y = 520;
    const keeper = state.players[7];
    keeper.x = 1148; keeper.y = 352; keeper.dive = -1;
    state.ball.owner = null;
    state.ball.x = 1052; state.ball.y = 408; state.ball.z = 46;
    state.ball.vx = 760; state.ball.vy = -150; state.ball.vz = 60;
    state.ball.trail = [
      { x: 958, y: 440, z: 4 }, { x: 982, y: 432, z: 18 },
      { x: 1006, y: 424, z: 30 }, { x: 1030, y: 416, z: 40 },
    ];
    state.selected = 5;
    state.message = 'Curled toward the far corner. The keeper stretches.';
  }
  if (name === 'goal') {
    state.clock = 97; state.score = [1, 1];
    const scorer = state.players[6];
    scorer.x = 1040; scorer.y = 330; scorer.face = 1; scorer.faceY = 0.2;
    state.ball.owner = null; state.ball.x = 1196; state.ball.y = 382;
    state.ball.vx = 300; state.ball.vy = 10; state.ball.lastTouch = 0;
    goalScored(state, 0);
    state.ball.x = 1204; state.ball.y = 386;
    for (let i = 0; i < 26; i++) stepMatch(state, { x: 0, y: 0, sprint: false }, 0.016);
    state.restartT = 2.6;
  }
  if (name === 'end') {
    state.clock = MATCH_SECONDS; state.score = [3, 2];
    state.stats = { shots: [9, 7], passes: [64, 58], tackles: [11, 9] };
    finishMatch(state);
  }
}
