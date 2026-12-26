import { CLASS_META, FACTION_META, labelBi } from '../data/i18n';
import {
  ENEMY_CASTLE_Y,
  GATE_MAX_X,
  GATE_MIN_X,
  getCasterUnit,
  getEffectiveMight,
  getEffectiveSlashRadius,
  getEffectiveSpearLength,
  PLAYER_CASTLE_Y,
} from '../engine/battleEngine';
import { BattlefieldUnit, BattleState, LanguageMode } from '../types/game';

export interface ViewportMetrics {
  width: number;
  height: number;
  padTop: number;
  padBottom: number;
  topScale: number;
  bottomScale: number;
}

export function getViewportMetrics(width: number, height: number): ViewportMetrics {
  return {
    width,
    height,
    padTop: Math.max(36, height * 0.11),
    padBottom: Math.max(24, height * 0.08),
    topScale: 0.78, // 2.5D perspective taper at enemy castle
    bottomScale: 0.96, // wider near player castle
  };
}

export function projectToScreen(
  fx: number,
  fy: number,
  m: ViewportMetrics
): { sx: number; sy: number; scale: number } {
  // Subtle perspective depth curve
  const depth = Math.pow(Math.max(0, Math.min(1, fy)), 0.94);
  const rowWidth = m.width * (m.topScale + (m.bottomScale - m.topScale) * depth);
  const left = (m.width - rowWidth) / 2;
  const usableH = m.height - m.padTop - m.padBottom;
  const sx = left + fx * rowWidth;
  const sy = m.padTop + depth * usableH;
  const scale = 0.78 + 0.32 * depth;
  return { sx, sy, scale };
}

export function screenToField(
  sx: number,
  sy: number,
  m: ViewportMetrics
): { fx: number; fy: number } {
  const usableH = Math.max(1, m.height - m.padTop - m.padBottom);
  const rawDepth = Math.max(0, Math.min(1, (sy - m.padTop) / usableH));
  const fy = Math.pow(rawDepth, 1 / 0.94);
  const rowWidth = m.width * (m.topScale + (m.bottomScale - m.topScale) * rawDepth);
  const left = (m.width - rowWidth) / 2;
  const fx = Math.max(0.05, Math.min(0.95, (sx - left) / Math.max(1, rowWidth)));
  return { fx, fy };
}

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  width: number,
  height: number,
  lang: LanguageMode
): void {
  const m = getViewportMetrics(width, height);
  ctx.clearRect(0, 0, width, height);

  // 1. Backdrop sky / lacquer surround
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#130d19');
  bgGrad.addColorStop(0.5, '#17151f');
  bgGrad.addColorStop(1, '#0e0c14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. 2.5D Battlefield Trapezoid
  drawBattlefieldGround(ctx, m, state, lang);

  // 3. Castles (Top Enemy Castle + Bottom Player Castle)
  drawCastle(ctx, m, 'enemy', state.enemy.castleHp, lang);
  drawCastle(ctx, m, 'player', state.player.castleHp, lang);

  // 4. Active Caster Stratagem Range Preview
  drawStratagemRangePreview(ctx, m, state);

  // 5. Fences (防柵)
  drawFences(ctx, m, state);

  // 6. Area VFX under units (stratagems, slashes, thrusts)
  drawAreaVfxs(ctx, m, state);

  // 7. Units sorted back-to-front by Y for authentic 2.5D depth layering
  const visibleUnits = state.units
    .filter((u) => {
      if (u.zone !== 'field' && u.zone !== 'deploying') return false;
      if (u.team === 'enemy' && (u.isAmbushHidden || u.isStealthHidden)) return false;
      return true;
    })
    .sort((a, b) => a.y - b.y);

  for (const unit of visibleUnits) {
    drawUnit(ctx, m, state, unit, lang);
  }

  // 8. Projectiles (Arrows, Bullets, Fireballs, Lightning)
  drawProjectiles(ctx, m, state);

  // 9. Floating Bilingual Callouts (突撃 / 迎撃 / 攻城)
  drawCallouts(ctx, m, state, lang);

  // 10. Countdown Banner (開戦!)
  if (state.phase === 'countdown') {
    drawCountdownOverlay(ctx, width, height, state.countdownTimer, lang);
  }
}

function drawBattlefieldGround(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState,
  lang: LanguageMode
): void {
  const tl = projectToScreen(0, 0, m);
  const tr = projectToScreen(1, 0, m);
  const br = projectToScreen(1, 1, m);
  const bl = projectToScreen(0, 1, m);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(tl.sx, tl.sy);
  ctx.lineTo(tr.sx, tr.sy);
  ctx.lineTo(br.sx, br.sy);
  ctx.lineTo(bl.sx, bl.sy);
  ctx.closePath();

  const fieldGrad = ctx.createLinearGradient(0, tl.sy, 0, bl.sy);
  fieldGrad.addColorStop(0, '#2a1f1d');
  fieldGrad.addColorStop(0.15, '#253127');
  fieldGrad.addColorStop(0.5, '#2b3828');
  fieldGrad.addColorStop(0.85, '#23302c');
  fieldGrad.addColorStop(1, '#1b2230');
  ctx.fillStyle = fieldGrad;
  ctx.fill();

  // Clip inside trapezoid for grid and road markings
  ctx.clip();

  // Subtle tactical grid lines
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.065)';
  ctx.lineWidth = 1;
  for (let gx = 0.1; gx < 1; gx += 0.1) {
    const p1 = projectToScreen(gx, 0, m);
    const p2 = projectToScreen(gx, 1, m);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }
  for (let gy = 0.1; gy < 1; gy += 0.1) {
    const p1 = projectToScreen(0, gy, m);
    const p2 = projectToScreen(1, gy, m);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }

  // Center battlefield midline
  const midL = projectToScreen(0, 0.5, m);
  const midR = projectToScreen(1, 0.5, m);
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(midL.sx, midL.sy);
  ctx.lineTo(midR.sx, midR.sy);
  ctx.stroke();
  ctx.setLineDash([]);

  // Scout phase deployment line
  if (state.phase === 'scout') {
    const depL = projectToScreen(0, 0.62, m);
    const depR = projectToScreen(1, 0.62, m);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(depL.sx, depL.sy);
    ctx.lineTo(depR.sx, depR.sy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.beginPath();
    ctx.moveTo(depL.sx, depL.sy);
    ctx.lineTo(depR.sx, depR.sy);
    ctx.lineTo(br.sx, br.sy);
    ctx.lineTo(bl.sx, bl.sy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.font = 'bold 12px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      labelBi('出陣配置エリア (カードを配置)', 'DEPLOYMENT ZONE — DRAG CARDS TO POSITION', lang),
      m.width / 2,
      depL.sy + 18
    );
  }

  // Center Stone Road leading Gate-to-Gate
  const rTL = projectToScreen(0.43, 0.1, m);
  const rTR = projectToScreen(0.57, 0.1, m);
  const rBR = projectToScreen(0.57, 0.9, m);
  const rBL = projectToScreen(0.43, 0.9, m);
  ctx.fillStyle = 'rgba(214, 198, 165, 0.06)';
  ctx.beginPath();
  ctx.moveTo(rTL.sx, rTL.sy);
  ctx.lineTo(rTR.sx, rTR.sy);
  ctx.lineTo(rBR.sx, rBR.sy);
  ctx.lineTo(rBL.sx, rBL.sy);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Golden border frame around battlefield
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tl.sx, tl.sy);
  ctx.lineTo(tr.sx, tr.sy);
  ctx.lineTo(br.sx, br.sy);
  ctx.lineTo(bl.sx, bl.sy);
  ctx.closePath();
  ctx.stroke();
}

function drawCastle(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  side: 'enemy' | 'player',
  hp: number,
  lang: LanguageMode
): void {
  const y0 = side === 'enemy' ? 0.0 : PLAYER_CASTLE_Y;
  const y1 = side === 'enemy' ? ENEMY_CASTLE_Y : 1.0;

  const pTL = projectToScreen(0, y0, m);
  const pTR = projectToScreen(1, y0, m);
  const pBR = projectToScreen(1, y1, m);
  const pBL = projectToScreen(0, y1, m);

  // Wall base (城壁)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pTL.sx, pTL.sy);
  ctx.lineTo(pTR.sx, pTR.sy);
  ctx.lineTo(pBR.sx, pBR.sy);
  ctx.lineTo(pBL.sx, pBL.sy);
  ctx.closePath();
  ctx.fillStyle = side === 'enemy' ? 'rgba(127, 29, 29, 0.65)' : 'rgba(12, 74, 110, 0.65)';
  ctx.fill();
  ctx.strokeStyle = side === 'enemy' ? 'rgba(248, 113, 113, 0.65)' : 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center Castle Gate (城門 — 1.6x siege damage!)
  const gTL = projectToScreen(GATE_MIN_X, y0, m);
  const gTR = projectToScreen(GATE_MAX_X, y0, m);
  const gBR = projectToScreen(GATE_MAX_X, y1, m);
  const gBL = projectToScreen(GATE_MIN_X, y1, m);

  ctx.beginPath();
  ctx.moveTo(gTL.sx, gTL.sy);
  ctx.lineTo(gTR.sx, gTR.sy);
  ctx.lineTo(gBR.sx, gBR.sy);
  ctx.lineTo(gBL.sx, gBL.sy);
  ctx.closePath();
  ctx.fillStyle = side === 'enemy' ? 'rgba(185, 28, 28, 0.88)' : 'rgba(2, 132, 199, 0.82)';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Gate & Wall labels
  const centerGate = projectToScreen(0.5, (y0 + y1) / 2, m);
  const leftWall = projectToScreen(0.18, (y0 + y1) / 2, m);
  const rightWall = projectToScreen(0.82, (y0 + y1) / 2, m);

  const fontSize = Math.max(9, Math.min(12, m.width * 0.015));
  ctx.font = `700 ${fontSize}px "Noto Sans JP", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#fef3c7';
  ctx.fillText(
    labelBi('城門', 'GATE 1.6×', lang),
    centerGate.sx,
    centerGate.sy
  );

  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.font = `600 ${Math.max(8, fontSize - 1)}px "Noto Sans JP", sans-serif`;
  ctx.fillText(labelBi('城壁', 'WALL', lang), leftWall.sx, leftWall.sy);
  ctx.fillText(labelBi('城壁', 'WALL', lang), rightWall.sx, rightWall.sy);

  // Subtle damage glow if castle low HP
  if (hp < 35) {
    ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + 0.1 * Math.sin(Date.now() / 180)})`;
    ctx.fillRect(pTL.sx, pTL.sy, pTR.sx - pTL.sx, pBL.sy - pTL.sy);
  }
  ctx.restore();
}

function drawStratagemRangePreview(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState
): void {
  const caster = getCasterUnit(state, 'player');
  if (!caster || caster.zone !== 'field') return;
  const strat = caster.card.stratagem;
  const canAfford = state.player.morale >= strat.moraleCost - 0.01;
  const center = projectToScreen(caster.x, caster.y, m);
  const rx = strat.range * m.width * (m.topScale + (m.bottomScale - m.topScale) * caster.y);
  const ry = strat.range * (m.height - m.padTop - m.padBottom);

  ctx.save();
  ctx.strokeStyle = canAfford ? caster.card.accentColor : 'rgba(148, 163, 184, 0.32)';
  ctx.fillStyle = canAfford ? `${caster.card.accentColor}1c` : 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = canAfford ? 2 : 1;
  ctx.setLineDash(canAfford ? [6, 4] : [3, 5]);

  if (strat.targetShape === 'cone') {
    ctx.beginPath();
    ctx.moveTo(center.sx, center.sy);
    ctx.ellipse(
      center.sx,
      center.sy,
      rx,
      ry,
      0,
      caster.facingAngle - 0.72,
      caster.facingAngle + 0.72
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(center.sx, center.sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawFences(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState
): void {
  for (const f of state.fences) {
    const p = projectToScreen(f.x, f.y, m);
    const w = f.width * m.width * p.scale * 0.9;
    const h = 10 * p.scale;

    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.fillStyle = f.team === 'player' ? '#b45309' : '#7f1d1d';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.5;

    // Draw wooden spikes
    const spikes = 5;
    for (let i = 0; i < spikes; i++) {
      const sx = -w / 2 + (i / (spikes - 1)) * w;
      ctx.beginPath();
      ctx.moveTo(sx - 3, h * 0.5);
      ctx.lineTo(sx, -h * 0.8);
      ctx.lineTo(sx + 3, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Crossbar
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-w / 2, 0, w, 3.5);

    // HP bar
    const hpRatio = Math.max(0, f.hp / f.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(-w / 2, h * 0.7, w, 3);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-w / 2, h * 0.7, w * hpRatio, 3);
    ctx.restore();
  }
}

function drawAreaVfxs(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState
): void {
  for (const v of state.areaVfxs) {
    const t = v.age / v.duration;
    const alpha = Math.max(0, 1 - t);
    const p = projectToScreen(v.x, v.y, m);
    const rx = v.radius * m.width * p.scale;
    const ry = v.radius * (m.height - m.padTop - m.padBottom) * 0.95;

    ctx.save();
    ctx.globalAlpha = alpha;

    if (v.kind === 'slash') {
      const ang = v.angle ?? -Math.PI / 2;
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 8 * p.scale * (1 - t * 0.5);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * (0.7 + 0.35 * t), ry * (0.7 + 0.35 * t), 0, ang - 1.9, ang + 1.9);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * p.scale;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * (0.75 + 0.3 * t), ry * (0.75 + 0.3 * t), 0, ang - 1.5, ang + 1.5);
      ctx.stroke();
    } else if (v.kind === 'spear_thrust') {
      const ang = v.angle ?? -Math.PI / 2;
      const tipX = p.sx + Math.cos(ang) * rx;
      const tipY = p.sy + Math.sin(ang) * ry;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 6 * p.scale;
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    } else {
      ctx.strokeStyle = v.color;
      ctx.fillStyle = `${v.color}33`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * (0.4 + 0.7 * t), ry * (0.4 + 0.7 * t), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState,
  unit: BattlefieldUnit,
  lang: LanguageMode
): void {
  const p = projectToScreen(unit.x, unit.y, m);
  const baseRadius = Math.max(14, Math.min(25, m.width * 0.028)) * p.scale;
  const faction = FACTION_META[unit.card.faction];
  const isPlayer = unit.team === 'player';
  const isActive = isPlayer && state.player.activeUnitUid === unit.uid;
  const isLocked = isPlayer && state.player.lockedUnitUid === unit.uid;

  ctx.save();

  // Translucent if player's Ambush/Stealth unit or deploying
  if (unit.zone === 'deploying' || unit.isAmbushHidden || unit.isStealthHidden) {
    ctx.globalAlpha = 0.58;
  }

  // Draw target movement vector for player units
  if (isPlayer && unit.zone === 'field' && Math.hypot(unit.targetX - unit.x, unit.targetY - unit.y) > 0.02) {
    const tp = projectToScreen(unit.targetX, unit.targetY, m);
    ctx.strokeStyle = isActive ? 'rgba(56, 189, 248, 0.55)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy);
    ctx.lineTo(tp.sx, tp.sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // SPEAR AURA (槍オーラ)
  if (unit.spearActive && unit.zone === 'field') {
    const spearLen = getEffectiveSpearLength(unit) * m.width * p.scale * 0.92;
    const ang = unit.spearThrustTimer > 0 ? unit.spearThrustAngle : unit.facingAngle;
    const tipX = p.sx + Math.cos(ang) * spearLen;
    const tipY = p.sy + Math.sin(ang) * spearLen * 0.85;
    const leftX = p.sx + Math.cos(ang - 0.35) * (baseRadius * 0.9);
    const leftY = p.sy + Math.sin(ang - 0.35) * (baseRadius * 0.9);
    const rightX = p.sx + Math.cos(ang + 0.35) * (baseRadius * 0.9);
    const rightY = p.sy + Math.sin(ang + 0.35) * (baseRadius * 0.9);

    ctx.beginPath();
    ctx.moveTo(leftX, leftY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fillStyle =
      unit.spearThrustTimer > 0
        ? 'rgba(250, 204, 21, 0.65)'
        : isPlayer
        ? 'rgba(56, 189, 248, 0.38)'
        : 'rgba(248, 113, 113, 0.38)';
    ctx.fill();
    ctx.strokeStyle =
      unit.spearThrustTimer > 0 ? '#fef08a' : isPlayer ? '#7dd3fc' : '#fca5a5';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // CAVALRY CHARGE AURA (突撃オーラ)
  if (unit.chargeAura && unit.zone === 'field') {
    const pulse = 1 + 0.12 * Math.sin(Date.now() / 65);
    const grad = ctx.createRadialGradient(p.sx, p.sy, baseRadius * 0.4, p.sx, p.sy, baseRadius * 1.9 * pulse);
    grad.addColorStop(0, 'rgba(249, 115, 22, 0.72)');
    grad.addColorStop(0.6, 'rgba(239, 68, 68, 0.35)');
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, baseRadius * 1.9 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Forward spearhead flame
    const fx = p.sx + Math.cos(unit.facingAngle) * baseRadius * 1.65;
    const fy = p.sy + Math.sin(unit.facingAngle) * baseRadius * 1.65;
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy);
    ctx.lineTo(fx, fy);
    ctx.stroke();
  }

  // GUNNER AIM CONE (射撃照準)
  if (unit.card.unitClass === 'gun' && (unit.gunLockTimer > 0 || unit.gunFiringTimer > 0)) {
    const gunRange = 0.27 * m.width * p.scale * 0.9;
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy);
    ctx.arc(p.sx, p.sy, gunRange, unit.gunAimAngle - 0.25, unit.gunAimAngle + 0.25);
    ctx.closePath();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // ARCHER RUN-AND-SHOOT AURA (走射)
  if (unit.isRunAndShoot) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, baseRadius * 1.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // SWORDSMAN SLASH READY RING (subtle when active)
  if (isActive && unit.card.unitClass === 'sword' && unit.slashCooldown <= 0) {
    const sr = getEffectiveSlashRadius(unit) * m.width * p.scale * 0.85;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, sr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy + baseRadius * 0.65, baseRadius * 0.95, baseRadius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Active / Locked Selection Halo
  if (isActive || isLocked) {
    ctx.strokeStyle = isLocked ? '#34d399' : '#38bdf8';
    ctx.lineWidth = isLocked ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, baseRadius + 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Main Warlord Token Body
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, baseRadius, 0, Math.PI * 2);
  ctx.fillStyle = unit.hitFlashTimer > 0 ? '#ffffff' : faction.bg;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = isPlayer ? faction.color : '#ef4444';
  ctx.stroke();

  // Team Allegiance Inner Top Arc
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, baseRadius - 2.5, Math.PI, 0);
  ctx.strokeStyle = isPlayer ? '#38bdf8' : '#f87171';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Emblem Kanji
  ctx.fillStyle = unit.hitFlashTimer > 0 ? '#000000' : '#fefce8';
  ctx.font = `900 ${Math.round(baseRadius * 0.92)}px "Noto Serif JP", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.card.emblemKanji, p.sx, p.sy + 1);

  // Class Pill Badge (Top-Left of token)
  const clsR = Math.max(7, baseRadius * 0.42);
  ctx.beginPath();
  ctx.arc(p.sx - baseRadius * 0.72, p.sy - baseRadius * 0.68, clsR, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = faction.color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${Math.round(clsR * 1.2)}px "Noto Sans JP", sans-serif`;
  ctx.fillText(CLASS_META[unit.card.unitClass].shortJp, p.sx - baseRadius * 0.72, p.sy - baseRadius * 0.67);

  // Dynamic Might (武力) Pill Badge (Top-Right of token)
  const effMight = getEffectiveMight(unit, state.elapsedSec);
  const mightBuffed = effMight > unit.card.might;
  const mightDebuffed = effMight < unit.card.might;
  ctx.beginPath();
  ctx.arc(p.sx + baseRadius * 0.75, p.sy - baseRadius * 0.68, clsR, 0, Math.PI * 2);
  ctx.fillStyle = mightBuffed ? '#14532d' : mightDebuffed ? '#7f1d1d' : '#1c1917';
  ctx.fill();
  ctx.strokeStyle = mightBuffed ? '#4ade80' : mightDebuffed ? '#f87171' : '#d9a441';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = mightBuffed ? '#bbf7d0' : mightDebuffed ? '#fecaca' : '#fef3c7';
  ctx.font = `800 ${Math.round(clsR * 1.15)}px sans-serif`;
  ctx.fillText(String(effMight), p.sx + baseRadius * 0.75, p.sy - baseRadius * 0.66);

  // HP Bar beneath unit
  const barW = baseRadius * 2.15;
  const barH = 5;
  const barX = p.sx - barW / 2;
  const barY = p.sy + baseRadius + 4;
  const hpRatio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
  const recRatio = Math.max(hpRatio, Math.min(1, unit.recoverableHp / unit.maxHp));

  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
  if (recRatio > hpRatio) {
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(barX, barY, barW * recRatio, barH);
  }
  ctx.fillStyle = isPlayer
    ? hpRatio > 0.35
      ? '#38bdf8'
      : '#f97316'
    : '#ef4444';
  ctx.fillRect(barX, barY, barW * hpRatio, barH);

  // Gun Ammo Pips (鉄砲残弾)
  if (unit.card.unitClass === 'gun' && unit.zone === 'field') {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < unit.gunAmmo ? '#fbbf24' : 'rgba(255,255,255,0.2)';
      ctx.fillRect(barX + i * (barW / 3 + 1), barY + barH + 2, barW / 3 - 2, 2.5);
    }
  }

  // Name Label
  ctx.font = `700 ${Math.max(9, Math.round(baseRadius * 0.48))}px "Noto Sans JP", sans-serif`;
  ctx.fillStyle = isPlayer ? '#e0f2fe' : '#fecaca';
  ctx.fillText(
    lang === 'en' ? unit.card.nameEn.split(' ').slice(-1)[0] : unit.card.nameJp,
    p.sx,
    barY + barH + (unit.card.unitClass === 'gun' ? 12 : 9)
  );

  // Status Badges: Siege Gauge / Melee Clash / Ambush / Deploying / Locked
  if (unit.siegeZone !== 'none' && unit.siegeProgress > 0) {
    const sgW = barW * 1.15;
    const sgX = p.sx - sgW / 2;
    const sgY = p.sy - baseRadius - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(sgX, sgY, sgW, 6);
    ctx.fillStyle = unit.siegeZone === 'gate' ? '#fbbf24' : '#38bdf8';
    ctx.fillRect(sgX, sgY, sgW * (unit.siegeProgress / 100), 6);
    ctx.font = '800 9px sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(labelBi('攻城', 'SIEGE', lang), p.sx, sgY - 5);
  } else if (unit.inMelee) {
    ctx.font = '800 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(labelBi('乱戦', 'CLASH', lang), p.sx, p.sy - baseRadius - 8);
  } else if (unit.zone === 'deploying') {
    ctx.font = '800 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(labelBi('出城中…', 'DEPLOYING', lang), p.sx, p.sy - baseRadius - 8);
  } else if (isLocked) {
    ctx.font = '800 9px sans-serif';
    ctx.fillStyle = '#34d399';
    ctx.fillText('🔒 LOCK', p.sx, p.sy - baseRadius - 8);
  } else if (unit.isAmbushHidden) {
    ctx.font = '800 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#c084fc';
    ctx.fillText(labelBi('伏兵', 'AMBUSH', lang), p.sx, p.sy - baseRadius - 8);
  } else if (unit.isStealthHidden) {
    ctx.font = '800 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(labelBi('忍', 'STEALTH', lang), p.sx, p.sy - baseRadius - 8);
  }

  ctx.restore();
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState
): void {
  for (const proj of state.projectiles) {
    const p1 = projectToScreen(proj.x, proj.y, m);
    const p2 = projectToScreen(proj.targetX, proj.targetY, m);
    const curX = p1.sx + (p2.sx - p1.sx) * proj.progress;
    const curY = p1.sy + (p2.sy - p1.sy) * proj.progress;
    const tailP = Math.max(0, proj.progress - 0.18);
    const tailX = p1.sx + (p2.sx - p1.sx) * tailP;
    const tailY = p1.sy + (p2.sy - p1.sy) * tailP;

    ctx.save();
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = proj.kind === 'bullet' ? 3 : proj.kind === 'arrow' ? 2 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(curX, curY);
    ctx.stroke();

    if (proj.kind === 'fireball' || proj.kind === 'lightning') {
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(curX, curY, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCallouts(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState,
  lang: LanguageMode
): void {
  for (const c of state.callouts) {
    const t = c.age / c.duration;
    const alpha = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
    const p = projectToScreen(c.x, c.y, m);
    const yOff = -t * (c.priority === 'major' ? 38 : 24);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const mainSize = c.priority === 'major' ? Math.max(14, m.width * 0.024) : Math.max(11, m.width * 0.017);
    ctx.font = `900 ${Math.round(mainSize)}px "Noto Serif JP", serif`;
    const mainText =
      lang === 'jp' ? c.textJp : lang === 'en' ? c.textEn : `${c.textJp} ${c.textEn}`;

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
    ctx.strokeText(mainText, p.sx, p.sy + yOff);
    ctx.fillStyle = c.color;
    ctx.fillText(mainText, p.sx, p.sy + yOff);

    if (c.subtextEn && lang !== 'jp') {
      ctx.font = `700 ${Math.max(9, Math.round(mainSize * 0.56))}px "Noto Sans JP", sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeText(c.subtextEn, p.sx, p.sy + yOff + mainSize * 0.9);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(c.subtextEn, p.sx, p.sy + yOff + mainSize * 0.9);
    }
    ctx.restore();
  }
}

function drawCountdownOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timer: number,
  lang: LanguageMode
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(0, 0, width, height);

  const label = timer > 0.7 ? labelBi('出陣準備…', 'READY YOUR CARDS…', lang) : labelBi('開戦！', 'BATTLE START!', lang);
  ctx.font = `900 ${Math.round(Math.max(24, width * 0.05))}px "Noto Serif JP", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000';
  ctx.strokeText(label, width / 2, height / 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(label, width / 2, height / 2);
  ctx.restore();
}
