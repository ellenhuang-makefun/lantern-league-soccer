// Lantern League entry point: fixed-step loop and player actions.
import { W, H, clamp } from './config.js';
import { makeMatch, startMatch, stepMatch, passBall, shootBall, tackle, switchPlayer, stageScene, setSeed } from './world.js';
import { drawGame } from './render.js';
import { makeInput } from './input.js';
import { setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const state = makeMatch();
const params = new URLSearchParams(location.search);
if (params.get('seed')) setSeed(Number(params.get('seed')) || 7);
const shot = params.get('shot');
if (shot) stageScene(state, shot);

function aimVector(player) {
  const dx = input.mouse.x - player.x;
  const dy = input.mouse.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 24) return { x: player.face, y: player.faceY };
  return { x: dx / d, y: dy / d };
}
function playerActions() {
  const player = state.players[state.selected];
  const ownsBall = state.ball.owner === player;
  if (input.take('q')) switchPlayer(state);
  if (input.take('t')) {
    state.tactics = (state.tactics + 1) % 3;
    state.message = `Tactics: ${['Defend, sit in and counter', 'Balanced shape', 'Attack, push the line up'][state.tactics]}.`;
  }
  if (input.take('p')) state.paused = !state.paused;
  if (input.take('m')) {
    setMuted(!isMuted());
    state.message = isMuted() ? 'Sound off.' : 'Sound on.';
  }
  for (const level of [1, 2, 3]) {
    if (input.take(String(level))) {
      state.difficulty = level;
      state.message = `Difficulty: ${['', 'Friendly', 'League', 'Cup Final'][level]}.`;
    }
  }
  if (state.mode !== 'play' || state.paused) {
    if (input.take('enter')) startMatch(state);
    input.clearPressed();
    return;
  }
  if (input.take('r')) { startMatch(state); return; }
  const aim = aimVector(player);
  if ((input.take(' ') || input.take('j') || input.take('mouse2')) && ownsBall)
    passBall(state, player, aim.x, aim.y, false);
  if (input.take('e')) {
    if (ownsBall) passBall(state, player, aim.x, aim.y, true);
    else tackle(state, player, true);
  }
  if (input.take('mouse0') || input.take('k')) {
    if (ownsBall) { state.charging = true; state.charge = 0.12; }
    else tackle(state, player, false);
  }
  if (!input.mouse.down && !input.held('k') && state.charging) {
    state.charging = false;
    if (state.ball.owner === player)
      shootBall(state, player, input.mouse.x, input.mouse.y, clamp(state.charge, 0.15, 1));
    state.charge = 0;
  }
  input.clearPressed();
}
let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(now) {
  accumulator += Math.min(0.1, (now - last) / 1000);
  last = now;
  playerActions();
  while (!shot && accumulator >= STEP) {
    stepMatch(state, input.axis(), STEP);
    accumulator -= STEP;
  }
  drawGame(ctx, state, shot ? null : input.mouse);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// A small handle for automated playtests; harmless in normal play.
window.lanternLeague = { state, startMatch: () => startMatch(state) };
