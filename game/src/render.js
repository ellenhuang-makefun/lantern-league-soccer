// Canvas renderer: night stadium, striped pitch, kits, ball and HUD.
import { W, H, PITCH, GOAL, TEAMS, MATCH_SECONDS, clamp, formatClock } from './config.js';

const CY = (PITCH.top + PITCH.bottom) / 2;
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function crowd(ctx, state, top) {
  const y0 = top ? 34 : 664;
  ctx.fillStyle = top ? '#1b1738' : '#171331';
  ctx.fillRect(0, top ? 0 : 658, W, top ? 104 : 62);
  for (let i = 0; i < 420; i++) {
    const x = (i * 37.7 + (top ? 11 : 53)) % W;
    const bounce = Math.sin(state.clock * (2 + state.excitement * 7) + i * 1.7) * state.excitement * 3;
    const y = y0 + ((i * 23.3) % (top ? 58 : 34)) + bounce;
    ctx.fillStyle = ['#ffd166', '#ff8fa3', '#7ee8fa', '#f4f1de', '#c3a6ff'][i % 5];
    ctx.globalAlpha = 0.55 + (i % 4) * 0.12;
    ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Paper lanterns strung over both stands: the league's namesake.
  for (let i = 0; i < 9; i++) {
    const x = 80 + i * 140;
    const y = (top ? 24 : 686) + Math.sin(i * 1.3) * 4;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
    glow.addColorStop(0, 'rgba(255,196,86,0.85)');
    glow.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 34, 0, 6.29); ctx.fill();
    ctx.fillStyle = i % 2 ? '#ffb84d' : '#ff7a59';
    ctx.beginPath(); ctx.ellipse(x, y, 11, 8, 0, 0, 6.29); ctx.fill();
  }
}
function pitch(ctx) {
  const grad = ctx.createLinearGradient(0, PITCH.top, 0, PITCH.bottom);
  grad.addColorStop(0, '#1d8a4c'); grad.addColorStop(0.5, '#25a35a'); grad.addColorStop(1, '#177245');
  ctx.fillStyle = grad;
  ctx.fillRect(PITCH.left - 46, PITCH.top - 14, PITCH.right - PITCH.left + 92, PITCH.bottom - PITCH.top + 28);
  const stripeW = (PITCH.right - PITCH.left) / 14;
  for (let i = 0; i < 14; i += 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top - 14, stripeW, PITCH.bottom - PITCH.top + 28);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath(); ctx.moveTo(W / 2, PITCH.top); ctx.lineTo(W / 2, PITCH.bottom); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, CY, 78, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(W / 2, CY, 4, 0, 6.29); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side ? PITCH.right : PITCH.left;
    const dir = side ? -1 : 1;
    ctx.strokeRect(side ? gx - 150 : gx, CY - 150, 150, 300);
    ctx.strokeRect(side ? gx - 58 : gx, CY - 78, 58, 156);
    ctx.beginPath(); ctx.arc(gx + dir * 104, CY, 4, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 104, CY, 62, side ? 2.25 : -0.89, side ? 4.03 : 0.89, side);
    ctx.stroke();
    // Goal frame and net.
    const nx = side ? gx : gx - GOAL.depth;
    ctx.fillStyle = 'rgba(240,248,255,0.20)';
    ctx.fillRect(nx, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(nx + i * GOAL.depth / 4, GOAL.top);
      ctx.lineTo(nx + i * GOAL.depth / 4, GOAL.bottom); ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      const y = GOAL.top + i * (GOAL.bottom - GOAL.top) / 7;
      ctx.beginPath(); ctx.moveTo(nx, y); ctx.lineTo(nx + GOAL.depth, y); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(gx, GOAL.top); ctx.lineTo(gx, GOAL.bottom); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const py of [GOAL.top, GOAL.bottom]) { ctx.beginPath(); ctx.arc(gx, py, 5, 0, 6.29); ctx.fill(); }
  }
  for (const [cx, cy, a0] of [[PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, 1.57],
    [PITCH.right, PITCH.bottom, 3.14], [PITCH.left, PITCH.bottom, 4.71]]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 18, a0, a0 + 1.57); ctx.stroke();
  }
}

function drawPlayer(ctx, state, p, isSelected) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate((p.dive || 0) * 0.85);
  ctx.scale(1.24, 1.24);
  ctx.translate(-p.x, -p.y);
  const kit = TEAMS[p.team];
  const run = clamp(p.speedNow / 260, 0, 1);
  const bob = Math.abs(Math.sin(p.phase)) * 2.2 * run;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 17, 15, 5, 0, 0, 6.29); ctx.fill();
  if (isSelected) {
    ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 20, 8, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - 42); ctx.lineTo(p.x + 7, p.y - 42); ctx.lineTo(p.x, p.y - 33);
    ctx.closePath(); ctx.fill();
  }
  const swing = Math.sin(p.phase) * 9 * run;
  ctx.strokeStyle = p.skin; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x - 5, p.y + 4 - bob); ctx.lineTo(p.x - 6 + swing, p.y + 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 5, p.y + 4 - bob); ctx.lineTo(p.x + 6 - swing, p.y + 16); ctx.stroke();
  ctx.strokeStyle = kit.socks; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(p.x - 6 + swing, p.y + 12); ctx.lineTo(p.x - 6 + swing, p.y + 17); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 6 - swing, p.y + 12); ctx.lineTo(p.x + 6 - swing, p.y + 17); ctx.stroke();
  // Shorts and shirt with a sash stripe, readable at full speed.
  ctx.fillStyle = kit.shorts;
  roundRect(ctx, p.x - 10, p.y - 3 - bob, 20, 11, 4); ctx.fill();
  ctx.fillStyle = kit.shirt;
  roundRect(ctx, p.x - 12, p.y - 24 - bob, 24, 23, 7); ctx.fill();
  ctx.save();
  roundRect(ctx, p.x - 12, p.y - 24 - bob, 24, 23, 7); ctx.clip();
  ctx.strokeStyle = kit.trim; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(p.x - 14, p.y - 6 - bob); ctx.lineTo(p.x + 14, p.y - 24 - bob); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = p.skin; ctx.lineWidth = 5.5;
  const arm = Math.cos(p.phase) * 7 * run;
  ctx.beginPath(); ctx.moveTo(p.x - 11, p.y - 19 - bob); ctx.lineTo(p.x - 16, p.y - 6 - bob + arm); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 11, p.y - 19 - bob); ctx.lineTo(p.x + 16, p.y - 6 - bob - arm); ctx.stroke();
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(p.x, p.y - 31 - bob, 8, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(p.x, p.y - 34 - bob, 8, 3.35, 6.1); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(20,16,40,0.75)'; ctx.lineWidth = 3;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeText(String(p.number), p.x, p.y - 13 - bob);
  ctx.fillText(String(p.number), p.x, p.y - 13 - bob);
  if (p.stun > 0) {
    ctx.fillStyle = '#ffe45e'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('* *', p.x, p.y - 46 - bob);
  }
  ctx.restore();
}
function drawBall(ctx, state) {
  const b = state.ball;
  for (let i = 0; i < b.trail.length; i++) {
    const t = b.trail[i];
    ctx.globalAlpha = i / b.trail.length * 0.28;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(t.x, t.y - t.z * 0.55, 5, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 7, 9, 3.5, 0, 0, 6.29); ctx.fill();
  const r = 9 + clamp(b.z / 38, 0, 5);
  const by = b.y - b.z * 0.55;
  const grad = ctx.createRadialGradient(b.x - 3, by - 3, 1, b.x, by, r);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#cfd8dc');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(b.x, by, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,40,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#263238';
  const spin = state.clock * 4;
  for (let i = 0; i < 5; i++) {
    const a = spin + i * 1.257;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * r * 0.58, by + Math.sin(a) * r * 0.58, r * 0.2, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(b.x, by, r * 0.26, 0, 6.29); ctx.fill();
}

function hud(ctx, state) {
  ctx.fillStyle = 'rgba(10,10,28,0.82)';
  roundRect(ctx, 322, 52, 636, 54, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt; ctx.textAlign = 'right';
  ctx.fillText('CORAL', 545, 80);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]} - ${state.score[1]}`, 640, 79);
  ctx.fillStyle = TEAMS[1].shirt; ctx.textAlign = 'left';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText('TEAL', 735, 80);
  ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
  ctx.font = '800 24px ui-monospace, monospace';
  ctx.fillText(formatClock(Math.min(state.clock, MATCH_SECONDS)), 852, 80);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('LANTERN', 398, 71);
  ctx.fillText('LEAGUE', 398, 89);
  // Selected player's stamina and the shot-charge meter.
  const p = state.players[state.selected];
  ctx.fillStyle = 'rgba(10,10,28,0.72)';
  roundRect(ctx, 92, 664, 250, 38, 10); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`No. ${p.number} stamina`, 106, 677);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, 106, 688, 190, 7, 3); ctx.fill();
  ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#ff7a59';
  roundRect(ctx, 106, 688, 190 * p.stamina / 100, 7, 3); ctx.fill();
  if (state.charging || state.charge > 0) {
    ctx.fillStyle = 'rgba(10,10,28,0.78)';
    roundRect(ctx, 520, 616, 240, 30, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 534, 627, 212, 9, 4); ctx.fill();
    ctx.fillStyle = state.charge > 0.85 ? '#ff5252' : '#ffd166';
    roundRect(ctx, 534, 627, 212 * state.charge, 9, 4); ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,10,28,0.66)';
  roundRect(ctx, 372, 664, 536, 38, 10); ctx.fill();
  ctx.fillStyle = '#fff8e6'; ctx.textAlign = 'center';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(state.message, 640, 684);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('Space pass · E through/slide · hold mouse shoot · Q switch · T tactics', 1172, 642);
  // Tactics, possession and the momentum swing, top right.
  const totalPoss = Math.max(1, state.possession[0] + state.possession[1]);
  const possPct = Math.round(state.possession[0] / totalPoss * 100);
  ctx.fillStyle = 'rgba(10,10,28,0.78)';
  roundRect(ctx, 976, 52, 212, 54, 12); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`Tactics: ${['Defend', 'Balanced', 'Attack'][state.tactics]}`, 990, 70);
  ctx.fillText(`Possession ${possPct}% - ${100 - possPct}%`, 990, 90);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, 1096, 64, 78, 7, 3); ctx.fill();
  ctx.fillStyle = state.momentum >= 0 ? TEAMS[0].shirt : TEAMS[1].shirt;
  const mw = Math.abs(state.momentum) * 39;
  roundRect(ctx, state.momentum >= 0 ? 1135 : 1135 - mw, 64, mw, 7, 3); ctx.fill();
}
function overlay(ctx, state) {
  if (state.mode === 'menu') {
    ctx.fillStyle = 'rgba(8,8,26,0.58)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.fillText('LANTERN LEAGUE', 640, 238);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 27px system-ui, sans-serif';
    ctx.fillText('Coral Comets v Teal Tides · 7-a-side under the lights', 640, 292);
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillStyle = '#e8f6ff';
    ctx.fillText('Pass to shape the move. Press to win it back. Pick your corner.', 640, 340);
    ctx.fillStyle = 'rgba(10,10,28,0.82)';
    roundRect(ctx, 390, 378, 500, 132, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move        Shift — sprint', 640, 412);
    ctx.fillText('Space — pass        E — through ball / slide', 640, 446);
    ctx.fillText('Mouse aim, hold + release — shoot        Q — switch, T — tactics', 640, 480);
    ctx.fillStyle = '#7ee787'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('Press ENTER to kick off', 640, 562);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`Difficulty ${['', 'Friendly', 'League', 'Cup Final'][state.difficulty]} · keys 1-3 · 2:00 match`, 640, 600);
  }
  if (state.mode === 'goal') {
    ctx.textAlign = 'center';
    ctx.font = '900 82px system-ui, sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,10,28,0.85)';
    ctx.strokeText(state.banner, 640, 250);
    ctx.fillStyle = state.lastScorer === 0 ? '#ff8a75' : '#4fe3cf';
    ctx.fillText(state.banner, 640, 250);
    ctx.fillStyle = 'rgba(10,10,28,0.78)';
    roundRect(ctx, 460, 282, 360, 44, 12); ctx.fill();
    ctx.font = '800 30px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText(`Coral ${state.score[0]} - ${state.score[1]} Teal · ${formatClock(state.clock)}`, 640, 305);
  }
  if (state.mode === 'end') {
    ctx.fillStyle = 'rgba(8,8,26,0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166'; ctx.font = '900 74px system-ui, sans-serif';
    ctx.fillText('FULL TIME', 640, 226);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText(`Coral ${state.score[0]} - ${state.score[1]} Teal`, 640, 306);
    ctx.font = '700 25px system-ui, sans-serif'; ctx.fillStyle = '#e8f6ff';
    ctx.fillText(state.message, 640, 356);
    ctx.fillStyle = 'rgba(10,10,28,0.85)';
    roundRect(ctx, 430, 392, 420, 118, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`Shots   ${state.stats.shots[0]} — ${state.stats.shots[1]}`, 640, 426);
    ctx.fillText(`Passes  ${state.stats.passes[0]} — ${state.stats.passes[1]}`, 640, 458);
    ctx.fillText(`Tackles ${state.stats.tackles[0]} — ${state.stats.tackles[1]}`, 640, 490);
    ctx.fillStyle = '#7ee787'; ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText('Press ENTER for a rematch', 640, 572);
  }
  if (state.paused && state.mode === 'play') {
    ctx.fillStyle = 'rgba(8,8,26,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 360);
  }
}
export function drawGame(ctx, state, mouse) {
  ctx.fillStyle = '#120f2e';
  ctx.fillRect(0, 0, W, H);
  crowd(ctx, state, true);
  pitch(ctx);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p, state.players.indexOf(p) === state.selected && p.team === 0);
  drawBall(ctx, state);
  for (const c of state.confetti) {
    ctx.fillStyle = `hsl(${c.hue} 90% 65%)`;
    ctx.fillRect(c.x, c.y, 6, 3);
  }
  crowd(ctx, state, false);
  hud(ctx, state);
  if (mouse && state.mode === 'play') {
    ctx.strokeStyle = 'rgba(255,228,94,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 11, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mouse.x - 16, mouse.y); ctx.lineTo(mouse.x - 5, mouse.y);
    ctx.moveTo(mouse.x + 5, mouse.y); ctx.lineTo(mouse.x + 16, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 16); ctx.lineTo(mouse.x, mouse.y - 5);
    ctx.moveTo(mouse.x, mouse.y + 5); ctx.lineTo(mouse.x, mouse.y + 16);
    ctx.stroke();
  }
  overlay(ctx, state);
}
