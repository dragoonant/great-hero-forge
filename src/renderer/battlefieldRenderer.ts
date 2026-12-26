import { CLASS_META, FACTION_META, labelBi } from '../data/i18n';
import { getMapById } from '../data/mapsAndCampaigns';
import {
  getCasterUnit,
  getEffectiveMight,
  getEffectiveSlashRadius,
  getEffectiveSpearLength,
} from '../engine/battleEngine';
import { BattlefieldUnit, BattleState, LanguageMode } from '../types/game';
import { drawJapaneseCastle, drawSoldierSquad } from './unitSprites';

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

// Deterministic ambient sakura petals drifting gracefully across the battlefield
const PETALS = Array.from({ length: 18 }, (_, i) => ({
  seedX: ((i * 73) % 100) / 100,
  seedY: ((i * 41) % 100) / 100,
  speedX: 0.015 + (i % 5) * 0.005,
  speedY: 0.02 + (i % 4) * 0.006,
  size: 2.2 + (i % 3) * 0.9,
  phase: i * 1.3,
}));

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  width: number,
  height: number,
  lang: LanguageMode
): void {
  const m = getViewportMetrics(width, height);
  const nowSec = performance.now() / 1000;
  ctx.clearRect(0, 0, width, height);

  ctx.save();

  // Arcade Impact Camera Shake (Intercept, Gate Siege, Charge Hit, Damage Stratagems!)
  if (state.screenShake > 0.01) {
    const mag = state.screenShake * 7.5;
    const ox = (Math.sin(nowSec * 95) + Math.cos(nowSec * 61)) * 0.5 * mag;
    const oy = (Math.cos(nowSec * 83) - Math.sin(nowSec * 53)) * 0.5 * mag;
    ctx.translate(ox, oy);
  }

  // 1. Backdrop sky / Sengoku twilight lacquer surround
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#160d1c');
  bgGrad.addColorStop(0.5, '#191622');
  bgGrad.addColorStop(1, '#0e0c14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-12, -12, width + 24, height + 24);

  // 2. 2.5D Battlefield Terrain
  drawBattlefieldGround(ctx, m, state, lang);

  // 3. Detailed Japanese Castles (Enemy Fortress + Player Fortress)
  drawJapaneseCastle(ctx, m, 'enemy', state.enemy.castleHp, lang, nowSec);
  drawJapaneseCastle(ctx, m, 'player', state.player.castleHp, lang, nowSec);

  // 3.5 Terrain Zones (Rivers, Forests, Impassable Boulders/Cliffs!)
  drawTerrains(ctx, m, state, nowSec);

  // 4. Active Caster Stratagem Range Preview
  drawStratagemRangePreview(ctx, m, state, nowSec);

  // 5. Wooden Fences (防柵)
  drawFences(ctx, m, state);

  // 6. Ground Area VFX (Stratagem rings, Spear Thrusts, Sword Slashes, Intercept explosions)
  drawAreaVfxs(ctx, m, state);

  // 7. Units (Animated Soldier Squads + Arcade Warlord HUD Plates) sorted back-to-front
  const visibleUnits = state.units
    .filter((u) => {
      if (u.zone !== 'field' && u.zone !== 'deploying') return false;
      if (u.team === 'enemy' && (u.isAmbushHidden || u.isStealthHidden)) return false;
      return true;
    })
    .sort((a, b) => a.y - b.y);

  for (const unit of visibleUnits) {
    drawUnit(ctx, m, state, unit, lang, nowSec);
  }

  // 8. Active Melee Clash Steel Sparks (乱戦エフェクト)
  drawMeleeClashSparks(ctx, m, visibleUnits, nowSec);

  // 9. Projectiles (Arcing Arrows, Musket Tracer Rounds, Fireballs, Forked Lightning)
  drawProjectiles(ctx, m, state, nowSec);

  // 10. Ambient Sakura Petals drifting gently across the field
  drawSakuraPetals(ctx, width, height, nowSec);

  // 11. Floating Bilingual Arcade Callouts (突撃 / 迎撃 / 城門攻城)
  drawCallouts(ctx, m, state, lang);

  // 11.5 Low-Castle Warning Vignette Pulse (落城危機!)
  if (state.phase === 'battle' && state.player.castleHp <= 25 && state.player.castleHp > 0) {
    const pulse = 0.16 + 0.14 * Math.sin(nowSec * 7.5);
    const vGrad = ctx.createRadialGradient(width / 2, height / 2, height * 0.25, width / 2, height / 2, width * 0.7);
    vGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    vGrad.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();

  // 12. Countdown Banner (開戦!)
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

  const mapDef = getMapById(state.mapId);
  const fieldGrad = ctx.createLinearGradient(0, tl.sy, 0, bl.sy);
  fieldGrad.addColorStop(0, mapDef.groundTint[0]);
  fieldGrad.addColorStop(0.5, mapDef.groundTint[1]);
  fieldGrad.addColorStop(1, mapDef.groundTint[2]);
  ctx.fillStyle = fieldGrad;
  ctx.fill();

  ctx.clip();

  // Organic battlefield terrain contour patches (gentle grassy hills / earthen plains)
  ctx.fillStyle = 'rgba(20, 32, 18, 0.28)';
  for (const patch of [
    { x: 0.16, y: 0.38, rx: 0.14, ry: 0.08 },
    { x: 0.84, y: 0.62, rx: 0.15, ry: 0.09 },
    { x: 0.22, y: 0.72, rx: 0.11, ry: 0.06 },
    { x: 0.79, y: 0.28, rx: 0.12, ry: 0.06 },
  ]) {
    const pp = projectToScreen(patch.x, patch.y, m);
    ctx.beginPath();
    ctx.ellipse(pp.sx, pp.sy, patch.rx * m.width * pp.scale, patch.ry * m.height, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle tactical grid lines
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.055)';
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

  // Center Stone Battle Road leading Gate-to-Gate (古戦場街道)
  const rTL = projectToScreen(0.42, 0.1, m);
  const rTR = projectToScreen(0.58, 0.1, m);
  const rBR = projectToScreen(0.58, 0.9, m);
  const rBL = projectToScreen(0.42, 0.9, m);
  ctx.fillStyle = 'rgba(214, 192, 152, 0.11)';
  ctx.beginPath();
  ctx.moveTo(rTL.sx, rTL.sy);
  ctx.lineTo(rTR.sx, rTR.sy);
  ctx.lineTo(rBR.sx, rBR.sy);
  ctx.lineTo(rBL.sx, rBL.sy);
  ctx.closePath();
  ctx.fill();

  // Center battlefield midline
  const midL = projectToScreen(0, 0.5, m);
  const midR = projectToScreen(1, 0.5, m);
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.28)';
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

  ctx.restore();

  // Golden border frame around battlefield
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tl.sx, tl.sy);
  ctx.lineTo(tr.sx, tr.sy);
  ctx.lineTo(br.sx, br.sy);
  ctx.lineTo(bl.sx, bl.sy);
  ctx.closePath();
  ctx.stroke();
}

function drawTerrains(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState,
  nowSec: number
): void {
  if (!state.terrains || state.terrains.length === 0) return;

  for (const tz of state.terrains) {
    const p = projectToScreen(tz.x, tz.y, m);
    const rx = tz.rx * m.width * p.scale * 0.92;
    const ry = tz.ry * (m.height - m.padTop - m.padBottom);

    ctx.save();
    if (tz.kind === 'river') {
      // Shimmering river water + animated foam ripples
      ctx.fillStyle = 'rgba(14, 116, 144, 0.56)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1.4;
      for (let i = -2; i <= 2; i++) {
        const waveX = p.sx + i * rx * 0.34 + Math.sin(nowSec * 2.5 + i) * 6;
        const waveY = p.sy + Math.cos(nowSec * 2 + i * 1.4) * (ry * 0.28);
        ctx.beginPath();
        ctx.moveTo(waveX - 10, waveY);
        ctx.quadraticCurveTo(waveX, waveY - 3, waveX + 10, waveY);
        ctx.stroke();
      }
    } else if (tz.kind === 'forest') {
      // Deep emerald woodland floor + stylized Japanese pine clusters (森)
      ctx.fillStyle = 'rgba(20, 62, 36, 0.52)';
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const treeOffsets = [
        [-0.45, -0.2],
        [0.42, -0.25],
        [-0.2, 0.25],
        [0.35, 0.28],
        [0.0, -0.05],
      ];
      for (const [tx, ty] of treeOffsets) {
        const x = p.sx + tx * rx;
        const y = p.sy + ty * ry;
        const tr = Math.max(8, rx * 0.26);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y + tr * 0.4, tr * 0.9, tr * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.arc(x, y, tr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.arc(x - tr * 0.2, y - tr * 0.2, tr * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (tz.kind === 'rock') {
      // Impassable craggy Sengoku stone cliff/boulder (岩)
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(p.sx + 3, p.sy + ry * 0.38, rx * 1.04, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#a8a29e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.sx - rx, p.sy + ry * 0.25);
      ctx.lineTo(p.sx - rx * 0.6, p.sy - ry * 0.85);
      ctx.lineTo(p.sx + rx * 0.15, p.sy - ry);
      ctx.lineTo(p.sx + rx * 0.88, p.sy - ry * 0.45);
      ctx.lineTo(p.sx + rx, p.sy + ry * 0.32);
      ctx.lineTo(p.sx + rx * 0.25, p.sy + ry * 0.65);
      ctx.lineTo(p.sx - rx * 0.65, p.sy + ry * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Highlight facet
      ctx.fillStyle = 'rgba(214, 211, 209, 0.28)';
      ctx.beginPath();
      ctx.moveTo(p.sx - rx * 0.55, p.sy - ry * 0.75);
      ctx.lineTo(p.sx + rx * 0.12, p.sy - ry * 0.92);
      ctx.lineTo(p.sx + rx * 0.25, p.sy - ry * 0.1);
      ctx.lineTo(p.sx - rx * 0.35, p.sy + ry * 0.05);
      ctx.closePath();
      ctx.fill();
    }

    if (tz.labelJp) {
      ctx.font = '800 10px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(tz.labelJp, p.sx, p.sy);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(tz.labelJp, p.sx, p.sy);
    }
    ctx.restore();
  }
}

function drawStratagemRangePreview(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState,
  nowSec: number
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
  ctx.fillStyle = canAfford ? `${caster.card.accentColor}1e` : 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = canAfford ? 2.2 : 1;
  ctx.setLineDash(canAfford ? [7, 4] : [3, 5]);
  ctx.lineDashOffset = -nowSec * 16;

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
    const w = f.width * m.width * p.scale * 0.92;
    const h = 12 * p.scale;

    ctx.save();
    ctx.translate(p.sx, p.sy);
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(-w / 2, h * 0.35, w, 4);

    // Sharpened bamboo/wooden palisade stakes (馬防柵)
    ctx.fillStyle = f.team === 'player' ? '#b45309' : '#7f1d1d';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.2;
    const spikes = 6;
    for (let i = 0; i < spikes; i++) {
      const sx = -w / 2 + (i / (spikes - 1)) * w;
      ctx.beginPath();
      ctx.moveTo(sx - 3, h * 0.5);
      ctx.lineTo(sx, -h * 0.85);
      ctx.lineTo(sx + 3, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Crossbars
    ctx.fillStyle = '#5c2d0c';
    ctx.fillRect(-w / 2, -h * 0.15, w, 3.2);
    ctx.fillRect(-w / 2, h * 0.2, w, 3.2);

    // HP bar
    const hpRatio = Math.max(0, f.hp / f.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-w / 2, h * 0.72, w, 3);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-w / 2, h * 0.72, w * hpRatio, 3);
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
      // Dramatic Multi-Layer Ukiyo-e Ink & Steel Katana Sweep (斬撃)!
      const ang = v.angle ?? -Math.PI / 2;
      const expand = 0.65 + 0.42 * t;
      // Outer ink-brush glow
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 13 * p.scale * (1 - t * 0.55);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * expand, ry * expand, 0, ang - 2.0, ang + 2.0);
      ctx.stroke();

      // Inner razor-white steel flash
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5 * p.scale * (1 - t * 0.4);
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * (expand + 0.05), ry * (expand + 0.05), 0, ang - 1.7, ang + 1.7);
      ctx.stroke();

      // Flying katana sparks along the arc
      for (let k = 0; k < 6; k++) {
        const sparkAng = ang - 1.5 + (k / 5) * 3.0;
        const sx = p.sx + Math.cos(sparkAng) * rx * (expand + 0.14 * t);
        const sy = p.sy + Math.sin(sparkAng) * ry * (expand + 0.14 * t);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5 * p.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (v.kind === 'spear_thrust') {
      // Blazing Spear Thrust Lance Beam (槍撃)!
      const ang = v.angle ?? -Math.PI / 2;
      const tipX = p.sx + Math.cos(ang) * rx;
      const tipY = p.sy + Math.sin(ang) * ry;
      const perpX = -Math.sin(ang);
      const perpY = Math.cos(ang);

      // Glowing lance cone
      ctx.beginPath();
      ctx.moveTo(p.sx + perpX * 8 * p.scale, p.sy + perpY * 8 * p.scale);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(p.sx - perpX * 8 * p.scale, p.sy - perpY * 8 * p.scale);
      ctx.closePath();
      ctx.fillStyle = `${v.color}66`;
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4 * p.scale * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Shock ring at spear tip
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tipX, tipY, (10 + 18 * t) * p.scale, 0, Math.PI * 2);
      ctx.stroke();
    } else if (v.kind === 'intercept' || v.kind === 'charge_impact' || v.kind === 'siege_hit') {
      // Dramatic starburst shockwave ring + radial impact spikes!
      const radX = rx * (0.35 + 0.85 * t);
      const radY = ry * (0.35 + 0.85 * t);
      ctx.fillStyle = `${v.color}44`;
      ctx.strokeStyle = v.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, radX, radY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Impact radial spikes
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.sx + Math.cos(a) * radX * 0.45, p.sy + Math.sin(a) * radY * 0.45);
        ctx.lineTo(p.sx + Math.cos(a) * radX * 1.15, p.sy + Math.sin(a) * radY * 1.15);
        ctx.stroke();
      }
    } else {
      // Stratagem / Damage Spell expanding aura ring
      ctx.strokeStyle = v.color;
      ctx.fillStyle = `${v.color}36`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * (0.35 + 0.72 * t), ry * (0.35 + 0.72 * t), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx * (0.2 + 0.85 * t), ry * (0.2 + 0.85 * t), 0, 0, Math.PI * 2);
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
  lang: LanguageMode,
  nowSec: number
): void {
  const p = projectToScreen(unit.x, unit.y, m);
  const baseRadius = Math.max(15, Math.min(26, m.width * 0.029)) * p.scale;
  const faction = FACTION_META[unit.card.faction];
  const isPlayer = unit.team === 'player';
  const isActive = isPlayer && state.player.activeUnitUid === unit.uid;
  const isLocked = isPlayer && state.player.lockedUnitUid === unit.uid;

  ctx.save();

  // Translucent if player's Ambush/Stealth unit or deploying
  if (unit.zone === 'deploying' || unit.isAmbushHidden || unit.isStealthHidden) {
    ctx.globalAlpha = 0.56;
  }

  // Movement guide line for player units
  if (isPlayer && unit.zone === 'field' && Math.hypot(unit.targetX - unit.x, unit.targetY - unit.y) > 0.02) {
    const tp = projectToScreen(unit.targetX, unit.targetY, m);
    ctx.strokeStyle = isActive ? 'rgba(56, 189, 248, 0.6)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy);
    ctx.lineTo(tp.sx, tp.sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Ground Formation Ring (Active/Locked/Team footprint)
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy + baseRadius * 0.28, baseRadius * 1.35, baseRadius * 0.65, 0, 0, Math.PI * 2);
  ctx.fillStyle = isPlayer ? `${faction.color}20` : 'rgba(239, 68, 68, 0.18)';
  ctx.fill();
  ctx.lineWidth = isLocked ? 3 : isActive ? 2.4 : 1.4;
  ctx.strokeStyle = isLocked ? '#34d399' : isActive ? '#38bdf8' : isPlayer ? `${faction.color}88` : 'rgba(248, 113, 113, 0.65)';
  ctx.stroke();

  // SPEAR AURA (槍オーラ — bright gleaming pike formation zone!)
  if (unit.spearActive && unit.zone === 'field') {
    const spearLen = getEffectiveSpearLength(unit) * m.width * p.scale * 0.94;
    const ang = unit.spearThrustTimer > 0 ? unit.spearThrustAngle : unit.facingAngle;
    const tipX = p.sx + Math.cos(ang) * spearLen;
    const tipY = p.sy + Math.sin(ang) * spearLen * 0.85;
    const leftX = p.sx + Math.cos(ang - 0.38) * (baseRadius * 1.0);
    const leftY = p.sy + Math.sin(ang - 0.38) * (baseRadius * 0.85);
    const rightX = p.sx + Math.cos(ang + 0.38) * (baseRadius * 1.0);
    const rightY = p.sy + Math.sin(ang + 0.38) * (baseRadius * 0.85);

    const spearGrad = ctx.createLinearGradient(p.sx, p.sy, tipX, tipY);
    if (unit.spearThrustTimer > 0) {
      spearGrad.addColorStop(0, 'rgba(250, 204, 21, 0.2)');
      spearGrad.addColorStop(1, 'rgba(254, 240, 138, 0.88)');
    } else if (isPlayer) {
      spearGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      spearGrad.addColorStop(1, 'rgba(125, 211, 252, 0.62)');
    } else {
      spearGrad.addColorStop(0, 'rgba(248, 113, 113, 0.08)');
      spearGrad.addColorStop(1, 'rgba(252, 165, 165, 0.62)');
    }

    ctx.beginPath();
    ctx.moveTo(leftX, leftY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fillStyle = spearGrad;
    ctx.fill();
    ctx.strokeStyle = unit.spearThrustTimer > 0 ? '#fef08a' : isPlayer ? '#7dd3fc' : '#fca5a5';
    ctx.lineWidth = unit.spearThrustTimer > 0 ? 2.5 : 1.6;
    ctx.stroke();
  }

  // CAVALRY CHARGE AURA (突撃オーラ — blazing flame chevrons + crimson wake!)
  if (unit.chargeAura && unit.zone === 'field') {
    const pulse = 1 + 0.12 * Math.sin(nowSec * 16);
    const grad = ctx.createRadialGradient(p.sx, p.sy, baseRadius * 0.4, p.sx, p.sy, baseRadius * 2.1 * pulse);
    grad.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
    grad.addColorStop(0.55, 'rgba(239, 68, 68, 0.36)');
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, baseRadius * 2.1 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Forward supersonic wind chevron
    const ang = unit.facingAngle;
    const tipX = p.sx + Math.cos(ang) * baseRadius * 1.95;
    const tipY = p.sy + Math.sin(ang) * baseRadius * 1.65;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(tipX + Math.cos(ang + 2.4) * baseRadius * 0.85, tipY + Math.sin(ang + 2.4) * baseRadius * 0.85);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + Math.cos(ang - 2.4) * baseRadius * 0.85, tipY + Math.sin(ang - 2.4) * baseRadius * 0.85);
    ctx.stroke();
  }

  // GUNNER AIM CONE (射撃照準)
  if (unit.card.unitClass === 'gun' && (unit.gunLockTimer > 0 || unit.gunFiringTimer > 0)) {
    const gunRange = 0.27 * m.width * p.scale * 0.9;
    ctx.beginPath();
    ctx.moveTo(p.sx, p.sy);
    ctx.arc(p.sx, p.sy, gunRange, unit.gunAimAngle - 0.22, unit.gunAimAngle + 0.22);
    ctx.closePath();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // ARCHER RUN-AND-SHOOT GOLDEN WIND RING (走射)
  if (unit.isRunAndShoot) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.lineDashOffset = -nowSec * 24;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy + baseRadius * 0.2, baseRadius * 1.65, baseRadius * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // SWORDSMAN SLASH READY RING (subtle when active)
  if (isActive && unit.card.unitClass === 'sword' && unit.slashCooldown <= 0) {
    const sr = getEffectiveSlashRadius(unit) * m.width * p.scale * 0.85;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy + baseRadius * 0.2, sr, sr * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ACTIVE BUFF GOLDEN AURA (When Stratagem / Style / Artifact buff is active!)
  const hasPositiveBuff = unit.buffs.some((b) => !b.isDebuff && (b.mightDelta > 0 || b.speedMult > 1 || b.siegeMult > 1));
  const hasDebuff = unit.buffs.some((b) => b.isDebuff);
  if (hasPositiveBuff) {
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + 0.35 * Math.sin(nowSec * 9)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy + baseRadius * 0.25, baseRadius * 1.52, baseRadius * 0.76, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (hasDebuff) {
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy + baseRadius * 0.25, baseRadius * 1.48, baseRadius * 0.74, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // === DRAW THE ANIMATED SOLDIER SQUAD & FLUTTERING CLAN FLAG! ===
  drawSoldierSquad(ctx, p.sx, p.sy, baseRadius, p.scale, unit, nowSec);

  // === COMPACT ARCADE HUD PLATE BENEATH SQUAD (Class + Might + Name + HP Bar) ===
  const barW = Math.max(40, baseRadius * 2.45);
  const barH = 5;
  const barX = p.sx - barW / 2;
  const barY = p.sy + baseRadius * 0.92;
  const hpRatio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
  const recRatio = Math.max(hpRatio, Math.min(1, unit.recoverableHp / unit.maxHp));

  // HP Bar with Spirit (気合) recoverable pink segment
  ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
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
      ctx.fillStyle = i < unit.gunAmmo ? '#fbbf24' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(barX + i * (barW / 3 + 1), barY + barH + 2, barW / 3 - 2, 2.5);
    }
  }

  // Compact Warlord Plate: [Class] [Name] [武 Might]
  const effMight = getEffectiveMight(unit, state.elapsedSec);
  const mightBuffed = effMight > unit.card.might;
  const mightDebuffed = effMight < unit.card.might;
  const plateY = barY + barH + (unit.card.unitClass === 'gun' ? 12 : 10);
  const nameShort = lang === 'en' ? unit.card.nameEn.split(' ').slice(-1)[0] : unit.card.nameJp;
  const fontSize = Math.max(9, Math.round(baseRadius * 0.44));

  ctx.font = `800 ${fontSize}px "Noto Sans JP", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';

  const labelStr = `${CLASS_META[unit.card.unitClass].shortJp} ${nameShort} 武${effMight}`;
  ctx.strokeText(labelStr, p.sx, plateY);
  ctx.fillStyle = mightBuffed ? '#86efac' : mightDebuffed ? '#fca5a5' : isPlayer ? '#e0f2fe' : '#fecaca';
  ctx.fillText(labelStr, p.sx, plateY);

  // Status Badges above Squad Banner
  const badgeY = p.sy - baseRadius * 1.62;
  if (unit.retreatChannelTimer > 0.05) {
    const rW = barW * 1.05;
    const rX = p.sx - rW / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.fillRect(rX, badgeY - 4, rW, 6);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(rX, badgeY - 4, rW * Math.min(1, unit.retreatChannelTimer / 0.55), 6);
    ctx.font = '900 9px sans-serif';
    ctx.fillStyle = '#6ee7b7';
    ctx.strokeText(labelBi('帰城中…', 'ROTATING…', lang), p.sx, badgeY - 10);
    ctx.fillText(labelBi('帰城中…', 'ROTATING…', lang), p.sx, badgeY - 10);
  } else if (unit.siegeZone !== 'none' && unit.siegeProgress > 0) {
    const sgW = barW * 1.15;
    const sgX = p.sx - sgW / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.fillRect(sgX, badgeY - 4, sgW, 6.5);
    ctx.fillStyle = unit.siegeZone === 'gate' ? '#fbbf24' : '#38bdf8';
    ctx.fillRect(sgX, badgeY - 4, sgW * (unit.siegeProgress / 100), 6.5);
    ctx.font = '900 9px sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.strokeText(labelBi('攻城', 'SIEGE', lang), p.sx, badgeY - 10);
    ctx.fillText(labelBi('攻城', 'SIEGE', lang), p.sx, badgeY - 10);
  } else if (unit.inMelee) {
    ctx.font = '900 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#fca5a5';
    ctx.strokeText(labelBi('⚔乱戦', '⚔CLASH', lang), p.sx, badgeY);
    ctx.fillText(labelBi('⚔乱戦', '⚔CLASH', lang), p.sx, badgeY);
  } else if (unit.zone === 'deploying') {
    ctx.font = '900 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeText(labelBi('出城中…', 'DEPLOYING', lang), p.sx, badgeY);
    ctx.fillText(labelBi('出城中…', 'DEPLOYING', lang), p.sx, badgeY);
  } else if (isLocked) {
    ctx.font = '900 9px sans-serif';
    ctx.fillStyle = '#34d399';
    ctx.strokeText('🔒 LOCK', p.sx, badgeY);
    ctx.fillText('🔒 LOCK', p.sx, badgeY);
  } else if (unit.isAmbushHidden) {
    ctx.font = '900 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#c084fc';
    ctx.strokeText(labelBi('伏兵', 'AMBUSH', lang), p.sx, badgeY);
    ctx.fillText(labelBi('伏兵', 'AMBUSH', lang), p.sx, badgeY);
  } else if (unit.isStealthHidden) {
    ctx.font = '900 10px "Noto Sans JP", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeText(labelBi('忍', 'STEALTH', lang), p.sx, badgeY);
    ctx.fillText(labelBi('忍', 'STEALTH', lang), p.sx, badgeY);
  }

  ctx.restore();
}

function drawMeleeClashSparks(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  visibleUnits: BattlefieldUnit[],
  nowSec: number
): void {
  const unitMap = new Map(visibleUnits.map((u) => [u.uid, u]));
  ctx.save();
  for (const u of visibleUnits) {
    if (u.team !== 'player' || !u.inMelee) continue;
    for (const enemyId of u.meleeEnemyIds) {
      const e = unitMap.get(enemyId);
      if (!e) continue;
      const mid = projectToScreen((u.x + e.x) / 2, (u.y + e.y) / 2, m);
      const flash = Math.sin(nowSec * 28 + mid.sx) > 0.15;
      if (!flash) continue;

      // Bright crossing steel clash flash!
      const r = 11 * mid.scale;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(mid.sx - r, mid.sy - r * 0.7);
      ctx.lineTo(mid.sx + r, mid.sy + r * 0.7);
      ctx.moveTo(mid.sx + r, mid.sy - r * 0.7);
      ctx.lineTo(mid.sx - r, mid.sy + r * 0.7);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mid.sx, mid.sy, 3.2 * mid.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  state: BattleState,
  nowSec: number
): void {
  for (const proj of state.projectiles) {
    const p1 = projectToScreen(proj.x, proj.y, m);
    const p2 = projectToScreen(proj.targetX, proj.targetY, m);
    const arcLift = proj.kind === 'arrow' ? Math.sin(proj.progress * Math.PI) * 26 : 0;
    const tailP = Math.max(0, proj.progress - 0.18);
    const tailLift = proj.kind === 'arrow' ? Math.sin(tailP * Math.PI) * 26 : 0;

    const curX = p1.sx + (p2.sx - p1.sx) * proj.progress;
    const curY = p1.sy + (p2.sy - p1.sy) * proj.progress - arcLift;
    const tailX = p1.sx + (p2.sx - p1.sx) * tailP;
    const tailY = p1.sy + (p2.sy - p1.sy) * tailP - tailLift;

    ctx.save();
    if (proj.kind === 'lightning') {
      // Jagged sky-to-target thunderbolt!
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p2.sx, p2.sy - 110);
      ctx.lineTo(p2.sx + Math.sin(nowSec * 90) * 14, p2.sy - 65);
      ctx.lineTo(p2.sx - Math.cos(nowSec * 80) * 12, p2.sy - 30);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (proj.kind === 'fireball') {
      // Blazing fire-dragon comet!
      const grad = ctx.createRadialGradient(curX, curY, 1, curX, curY, 12);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.5, '#f97316');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(curX, curY, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = proj.color;
      ctx.lineWidth = proj.kind === 'bullet' ? 3.2 : 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(curX, curY);
      ctx.stroke();

      if (proj.kind === 'bullet') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(curX, curY, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawSakuraPetals(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nowSec: number
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(253, 186, 206, 0.36)';
  for (const pt of PETALS) {
    const x = ((pt.seedX + nowSec * pt.speedX) % 1) * width;
    const y = ((pt.seedY + nowSec * pt.speedY) % 1) * height;
    const rot = nowSec * 1.8 + pt.phase;
    ctx.save();
    ctx.translate(x + Math.sin(nowSec * 2 + pt.phase) * 10, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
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
    const yOff = -t * (c.priority === 'major' ? 42 : 26);
    const popScale = t < 0.12 ? 0.75 + (t / 0.12) * 0.38 : 1.0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.sx, p.sy + yOff);
    ctx.scale(popScale, popScale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const mainSize = c.priority === 'major' ? Math.max(15, m.width * 0.026) : Math.max(11, m.width * 0.017);
    ctx.font = `900 ${Math.round(mainSize)}px "Noto Serif JP", serif`;
    const mainText =
      lang === 'jp' ? c.textJp : lang === 'en' ? c.textEn : `${c.textJp} ${c.textEn}`;

    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
    ctx.strokeText(mainText, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(mainText, 0, 0);

    if (c.subtextEn && lang !== 'jp') {
      ctx.font = `700 ${Math.max(9, Math.round(mainSize * 0.54))}px "Noto Sans JP", sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeText(c.subtextEn, 0, mainSize * 0.92);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(c.subtextEn, 0, mainSize * 0.92);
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
  ctx.font = `900 ${Math.round(Math.max(24, width * 0.055))}px "Noto Serif JP", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000';
  ctx.strokeText(label, width / 2, height / 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(label, width / 2, height / 2);
  ctx.restore();
}
