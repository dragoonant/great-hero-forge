import { FACTION_META, labelBi } from '../data/i18n';
import { ENEMY_CASTLE_Y, GATE_MAX_X, GATE_MIN_X, PLAYER_CASTLE_Y } from '../engine/battleEngine';
import { BattlefieldUnit, LanguageMode } from '../types/game';
import { projectToScreen, ViewportMetrics } from './battlefieldRenderer';

// Relative formation offsets for up to 6 soldiers (Commander is index 0)
const SQUAD_OFFSETS: Array<{ dx: number; dy: number; isCommander?: boolean }> = [
  { dx: 0, dy: 0, isCommander: true },
  { dx: -0.95, dy: 0.45 },
  { dx: 0.95, dy: 0.45 },
  { dx: -1.35, dy: -0.25 },
  { dx: 1.35, dy: -0.25 },
  { dx: 0, dy: 0.95 },
];

export function drawJapaneseCastle(
  ctx: CanvasRenderingContext2D,
  m: ViewportMetrics,
  side: 'enemy' | 'player',
  hp: number,
  lang: LanguageMode,
  nowSec: number
): void {
  const y0 = side === 'enemy' ? 0.0 : PLAYER_CASTLE_Y;
  const y1 = side === 'enemy' ? ENEMY_CASTLE_Y : 1.0;

  const pTL = projectToScreen(0, y0, m);
  const pTR = projectToScreen(1, y0, m);
  const pBR = projectToScreen(1, y1, m);
  const pBL = projectToScreen(0, y1, m);

  const gTL = projectToScreen(GATE_MIN_X, y0, m);
  const gTR = projectToScreen(GATE_MAX_X, y0, m);
  const gBR = projectToScreen(GATE_MAX_X, y1, m);
  const gBL = projectToScreen(GATE_MIN_X, y1, m);

  ctx.save();

  // 1. Stone Masonry Rampart Base (石垣 Ishigaki)
  ctx.beginPath();
  ctx.moveTo(pTL.sx, pTL.sy);
  ctx.lineTo(pTR.sx, pTR.sy);
  ctx.lineTo(pBR.sx, pBR.sy);
  ctx.lineTo(pBL.sx, pBL.sy);
  ctx.closePath();

  const wallGrad = ctx.createLinearGradient(0, pTL.sy, 0, pBL.sy);
  if (side === 'enemy') {
    wallGrad.addColorStop(0, '#3a2a2d');
    wallGrad.addColorStop(0.55, '#523b3c');
    wallGrad.addColorStop(1, '#2b1d1e');
  } else {
    wallGrad.addColorStop(0, '#273545');
    wallGrad.addColorStop(0.55, '#3b4f66');
    wallGrad.addColorStop(1, '#1d2734');
  }
  ctx.fillStyle = wallGrad;
  ctx.fill();

  // Clip stone wall texture inside trapezoid
  ctx.save();
  ctx.clip();
  // Stone block seams
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  const wallH = Math.max(12, pBL.sy - pTL.sy);
  const rows = 3;
  for (let r = 1; r < rows; r++) {
    const ry = pTL.sy + (wallH * r) / rows;
    ctx.beginPath();
    ctx.moveTo(pBL.sx, ry);
    ctx.lineTo(pBR.sx, ry);
    ctx.stroke();
  }
  // White plaster parapet stripe (漆喰壁)
  const plasterY = side === 'enemy' ? pTL.sy + wallH * 0.12 : pBL.sy - wallH * 0.36;
  ctx.fillStyle = side === 'enemy' ? 'rgba(245, 232, 224, 0.28)' : 'rgba(224, 242, 254, 0.28)';
  ctx.fillRect(pBL.sx, plasterY, pBR.sx - pBL.sx, wallH * 0.24);

  // Tiled dark roof eaves along wall wings (瓦屋根)
  const eaveY = side === 'enemy' ? pTL.sy : pBL.sy - wallH * 0.16;
  ctx.fillStyle = side === 'enemy' ? '#1f1619' : '#121c27';
  ctx.fillRect(pBL.sx, eaveY, pBR.sx - pBL.sx, wallH * 0.18);

  // Corner Turrets (櫓 Yagura)
  for (const tx of [0.08, 0.92]) {
    const tp = projectToScreen(tx, (y0 + y1) / 2, m);
    const tw = Math.max(18, m.width * 0.045) * tp.scale;
    const th = wallH * 0.72;
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(tp.sx - tw * 0.35, tp.sy - th * 0.38, tw * 0.7, th * 0.65);
    // Curved dark pagoda roof
    ctx.fillStyle = side === 'enemy' ? '#3f151b' : '#132a42';
    ctx.beginPath();
    ctx.moveTo(tp.sx - tw * 0.62, tp.sy - th * 0.2);
    ctx.lineTo(tp.sx, tp.sy - th * 0.68);
    ctx.lineTo(tp.sx + tw * 0.62, tp.sy - th * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Outer wall border
  ctx.strokeStyle = side === 'enemy' ? 'rgba(248, 113, 113, 0.75)' : 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 2. Center Castle Gatehouse (大手門 / 城門 — 1.6x Siege Zone!)
  ctx.beginPath();
  ctx.moveTo(gTL.sx, gTL.sy);
  ctx.lineTo(gTR.sx, gTR.sy);
  ctx.lineTo(gBR.sx, gBR.sy);
  ctx.lineTo(gBL.sx, gBL.sy);
  ctx.closePath();

  const gateGrad = ctx.createLinearGradient(0, gTL.sy, 0, gBL.sy);
  if (side === 'enemy') {
    gateGrad.addColorStop(0, '#7f1d1d');
    gateGrad.addColorStop(0.5, '#b91c1c');
    gateGrad.addColorStop(1, '#450a0a');
  } else {
    gateGrad.addColorStop(0, '#075985');
    gateGrad.addColorStop(0.5, '#0284c7');
    gateGrad.addColorStop(1, '#082f49');
  }
  ctx.fillStyle = gateGrad;
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Heavy Wooden Gate Double-Doors + Iron Studs
  const gateCenter = projectToScreen(0.5, (y0 + y1) / 2, m);
  const doorW = (gBR.sx - gBL.sx) * 0.42;
  const doorH = Math.max(10, (gBL.sy - gTL.sy) * 0.68);
  ctx.fillStyle = '#291a12';
  ctx.fillRect(gateCenter.sx - doorW / 2, gateCenter.sy - doorH / 2, doorW, doorH);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(gateCenter.sx - doorW / 2, gateCenter.sy - doorH / 2, doorW, doorH);
  // Center split line
  ctx.beginPath();
  ctx.moveTo(gateCenter.sx, gateCenter.sy - doorH / 2);
  ctx.lineTo(gateCenter.sx, gateCenter.sy + doorH / 2);
  ctx.stroke();

  // Sweeping Curved Gatehouse Roof Peak + Gold Shachihoko Ornaments
  const roofY = side === 'enemy' ? gTL.sy + 3 : gTL.sy + 2;
  ctx.fillStyle = '#18141c';
  ctx.beginPath();
  ctx.moveTo(gTL.sx - 8, roofY + 8);
  ctx.quadraticCurveTo(gateCenter.sx, roofY - 10, gTR.sx + 8, roofY + 8);
  ctx.lineTo(gTR.sx + 3, roofY + 12);
  ctx.quadraticCurveTo(gateCenter.sx, roofY - 2, gTL.sx - 3, roofY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glowing Paper Lanterns flanking the Gate
  const lanternPulse = 0.78 + 0.22 * Math.sin(nowSec * 5.2);
  for (const lx of [gBL.sx + 8, gBR.sx - 8]) {
    ctx.fillStyle = `rgba(254, 240, 138, ${lanternPulse})`;
    ctx.beginPath();
    ctx.arc(lx, gateCenter.sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Damage Fire & Smoke Plumes when Castle HP < 65%
  if (hp < 65) {
    const fireCount = hp < 30 ? 5 : 2;
    for (let i = 0; i < fireCount; i++) {
      const fx = 0.2 + (i / Math.max(1, fireCount - 1)) * 0.6;
      const fp = projectToScreen(fx, (y0 + y1) / 2, m);
      const bob = Math.sin(nowSec * 7 + i * 2.1) * 4;
      // Smoke puff
      ctx.fillStyle = 'rgba(28, 25, 23, 0.55)';
      ctx.beginPath();
      ctx.arc(fp.sx + bob, fp.sy - 10 - ((nowSec * 14 + i * 9) % 14), 7, 0, Math.PI * 2);
      ctx.fill();
      // Flame tongue
      ctx.fillStyle = hp < 30 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(251, 191, 36, 0.7)';
      ctx.beginPath();
      ctx.arc(fp.sx, fp.sy - 2, 4.5 + Math.sin(nowSec * 12 + i) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gate & Wall Labels (clean, unobtrusive pill)
  const leftWall = projectToScreen(0.19, (y0 + y1) / 2, m);
  const rightWall = projectToScreen(0.81, (y0 + y1) / 2, m);
  const fontSize = Math.max(9, Math.min(12, m.width * 0.0145));
  ctx.font = `900 ${fontSize}px "Noto Sans JP", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  const gateText = labelBi('城門', 'GATE 1.6×', lang);
  ctx.strokeText(gateText, gateCenter.sx, gateCenter.sy + 1);
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(gateText, gateCenter.sx, gateCenter.sy + 1);

  ctx.font = `700 ${Math.max(8, fontSize - 1)}px "Noto Sans JP", sans-serif`;
  const wallText = labelBi('城壁', 'WALL', lang);
  ctx.strokeText(wallText, leftWall.sx, leftWall.sy);
  ctx.strokeText(wallText, rightWall.sx, rightWall.sy);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText(wallText, leftWall.sx, leftWall.sy);
  ctx.fillText(wallText, rightWall.sx, rightWall.sy);

  ctx.restore();
}

export function drawSoldierSquad(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  baseRadius: number,
  scale: number,
  unit: BattlefieldUnit,
  nowSec: number
): void {
  const faction = FACTION_META[unit.card.faction];
  const isPlayer = unit.team === 'player';
  const hpRatio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
  // Show 1..6 soldiers scaling visibly as the squad takes casualties!
  const visibleCount = Math.max(1, Math.min(6, Math.ceil(hpRatio * 6)));
  const isMoving = Math.hypot(unit.targetX - unit.x, unit.targetY - unit.y) > 0.012 && !unit.inMelee;
  const facing = unit.facingAngle;
  const dirX = Math.cos(facing);
  const dirY = Math.sin(facing);

  const spread = baseRadius * 0.82;
  const armorPrimary = unit.hitFlashTimer > 0 ? '#ffffff' : isPlayer ? faction.color : '#ef4444';
  const armorDark = unit.hitFlashTimer > 0 ? '#e2e8f0' : isPlayer ? '#0f172a' : '#2b0b0e';
  const trimGold = isPlayer ? '#fde047' : '#fca5a5';

  // Draw soldiers back-to-front so Commander stands out cleanly
  const soldiers = SQUAD_OFFSETS.slice(0, visibleCount)
    .map((off, idx) => ({
      idx,
      isCommander: Boolean(off.isCommander),
      px: sx + off.dx * spread,
      py: sy + off.dy * spread * 0.62,
    }))
    .sort((a, b) => a.py - b.py);

  for (const s of soldiers) {
    const size = (s.isCommander ? 1.15 : 0.84) * Math.max(7.5, baseRadius * 0.44);
    const phase = nowSec * (unit.card.unitClass === 'cavalry' ? 14 : 9.5) + s.idx * 1.4;
    const strideBob = isMoving ? Math.abs(Math.sin(phase)) * (size * 0.34) : 0;
    const attackLunge =
      unit.inMelee || unit.siegeZone !== 'none'
        ? Math.sin(nowSec * 14 + s.idx * 1.9) * (size * 0.38)
        : unit.spearThrustTimer > 0
        ? size * 0.7
        : 0;

    const ux = s.px + dirX * attackLunge;
    const uy = s.py + dirY * attackLunge - strideBob;

    ctx.save();

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(s.px, s.py + size * 0.65, size * 0.9, size * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    // === CLASS-SPECIFIC MINIATURE SOLDIER ART ===
    if (unit.card.unitClass === 'cavalry') {
      drawCavalryRider(ctx, ux, uy, size, dirX, dirY, armorPrimary, armorDark, trimGold, faction.color, phase, isMoving, unit.chargeAura, s.isCommander);
    } else if (unit.card.unitClass === 'spear') {
      drawSpearSoldier(ctx, ux, uy, size, dirX, dirY, armorPrimary, armorDark, trimGold, faction.color, unit.spearThrustTimer > 0, s.isCommander);
    } else if (unit.card.unitClass === 'sword') {
      drawSwordSamurai(ctx, ux, uy, size, dirX, dirY, armorPrimary, armorDark, trimGold, faction.color, nowSec + s.idx, unit.inMelee || unit.slashTimer > 0, s.isCommander);
    } else if (unit.card.unitClass === 'archer') {
      drawArcherSoldier(ctx, ux, uy, size, dirX, dirY, armorPrimary, armorDark, trimGold, faction.color, unit.bowFireTimer < 0.25, s.isCommander);
    } else {
      drawGunnerSoldier(ctx, ux, uy, size, dirX, dirY, armorPrimary, armorDark, trimGold, faction.color, unit.gunFiringTimer > 0, s.isCommander);
    }

    ctx.restore();
  }

  // Commander Sashimono Clan Crest Flag (Large iconic banner rising above squad!)
  const flagWave = Math.sin(nowSec * 6.5 + sx) * 2.5;
  const poleX = sx - baseRadius * 0.15;
  const poleTopY = sy - baseRadius * 1.48;
  const flagW = Math.max(12, baseRadius * 0.68);
  const flagH = Math.max(15, baseRadius * 0.85);

  ctx.save();
  // Bamboo flag pole
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = Math.max(1.4, 1.8 * scale);
  ctx.beginPath();
  ctx.moveTo(poleX, sy);
  ctx.lineTo(poleX, poleTopY);
  ctx.stroke();

  // Horizontal banner bar
  ctx.beginPath();
  ctx.moveTo(poleX, poleTopY + 1);
  ctx.lineTo(poleX + flagW, poleTopY + 1 + flagWave * 0.3);
  ctx.stroke();

  // Fluttering Sashimono cloth in Faction Color
  ctx.fillStyle = faction.bg;
  ctx.strokeStyle = isPlayer ? faction.color : '#ef4444';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(poleX + 1, poleTopY + 2);
  ctx.lineTo(poleX + flagW, poleTopY + 2 + flagWave * 0.35);
  ctx.lineTo(poleX + flagW + flagWave, poleTopY + flagH);
  ctx.lineTo(poleX + 1 + flagWave * 0.4, poleTopY + flagH - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Emblem Kanji painted in gold on the fluttering war banner!
  ctx.fillStyle = '#fef3c7';
  ctx.font = `900 ${Math.round(flagH * 0.62)}px "Noto Serif JP", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.card.emblemKanji, poleX + flagW * 0.52 + flagWave * 0.35, poleTopY + flagH * 0.52);
  ctx.restore();
}

function drawBackBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  isCommander: boolean
): void {
  const bw = size * (isCommander ? 0.52 : 0.38);
  const bh = size * (isCommander ? 1.05 : 0.78);
  ctx.fillStyle = color;
  ctx.fillRect(x - size * 0.52, y - size * 1.18, bw, bh);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x - size * 0.52, y - size * 1.18, bw, bh);
}

function drawHelmetAndBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  armorPrimary: string,
  armorDark: string,
  trimGold: string,
  isCommander: boolean
): void {
  // Torso armor (Do)
  ctx.fillStyle = armorDark;
  ctx.beginPath();
  ctx.ellipse(x, y, size * 0.55, size * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = armorPrimary;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Head / Kabuto helmet
  ctx.fillStyle = armorDark;
  ctx.beginPath();
  ctx.arc(x, y - size * 0.55, size * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isCommander ? trimGold : armorPrimary;
  ctx.lineWidth = isCommander ? 1.8 : 1.1;
  ctx.stroke();

  // Commander golden crescent kabuto horns (鍬形 Kuwagata)
  if (isCommander) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.48, y - size * 1.05);
    ctx.lineTo(x, y - size * 0.72);
    ctx.lineTo(x + size * 0.48, y - size * 1.05);
    ctx.stroke();
  }
}

function drawCavalryRider(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dirX: number,
  dirY: number,
  armorPrimary: string,
  armorDark: string,
  trimGold: string,
  factionColor: string,
  phase: number,
  isMoving: boolean,
  charging: boolean,
  isCommander: boolean
): void {
  const legSwing = isMoving ? Math.sin(phase) * size * 0.35 : 0;

  // Horse legs
  ctx.strokeStyle = '#3f2a1d';
  ctx.lineWidth = Math.max(1.5, size * 0.18);
  ctx.beginPath();
  ctx.moveTo(x - size * 0.45, y + size * 0.25);
  ctx.lineTo(x - size * 0.55 - legSwing, y + size * 0.78);
  ctx.moveTo(x + size * 0.45, y + size * 0.25);
  ctx.lineTo(x + size * 0.55 + legSwing, y + size * 0.78);
  ctx.stroke();

  // Armored Warhorse body
  ctx.fillStyle = isCommander ? '#5c341d' : '#4a2c1a';
  ctx.beginPath();
  ctx.ellipse(x, y + size * 0.18, size * 0.92, size * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = charging ? '#fb923c' : armorPrimary;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Horse head oriented toward travel direction
  ctx.fillStyle = '#3a2013';
  ctx.beginPath();
  ctx.arc(x + dirX * size * 0.85, y + dirY * size * 0.5 - size * 0.1, size * 0.32, 0, Math.PI * 2);
  ctx.fill();

  drawBackBanner(ctx, x, y - size * 0.25, size * 0.9, factionColor, isCommander);
  drawHelmetAndBody(ctx, x, y - size * 0.32, size * 0.78, armorPrimary, armorDark, trimGold, isCommander);

  // Couched Cavalry Lance
  ctx.strokeStyle = charging ? '#fef08a' : '#e2e8f0';
  ctx.lineWidth = charging ? 2.4 : 1.6;
  ctx.beginPath();
  ctx.moveTo(x - dirX * size * 0.3, y - size * 0.25 - dirY * size * 0.3);
  ctx.lineTo(x + dirX * size * 2.1, y - size * 0.25 + dirY * size * 2.1);
  ctx.stroke();
}

function drawSpearSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dirX: number,
  dirY: number,
  armorPrimary: string,
  armorDark: string,
  trimGold: string,
  factionColor: string,
  thrusting: boolean,
  isCommander: boolean
): void {
  drawBackBanner(ctx, x, y, size, factionColor, isCommander);
  drawHelmetAndBody(ctx, x, y, size, armorPrimary, armorDark, trimGold, isCommander);

  // Long gleaming Yari Pike (長槍)
  const pikeLen = size * (thrusting ? 3.1 : 2.35);
  const tipX = x + dirX * pikeLen;
  const tipY = y + dirY * pikeLen;

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - dirX * size * 0.5, y - dirY * size * 0.5);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Steel spear blade tip
  ctx.strokeStyle = thrusting ? '#fef08a' : '#e0f2fe';
  ctx.lineWidth = thrusting ? 3 : 2.2;
  ctx.beginPath();
  ctx.moveTo(x + dirX * pikeLen * 0.72, y + dirY * pikeLen * 0.72);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
}

function drawSwordSamurai(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dirX: number,
  dirY: number,
  armorPrimary: string,
  armorDark: string,
  trimGold: string,
  factionColor: string,
  animT: number,
  slashing: boolean,
  isCommander: boolean
): void {
  // Flowing Samurai Haori cape accent
  ctx.fillStyle = factionColor;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.55, y - size * 0.2);
  ctx.lineTo(x + size * 0.55, y - size * 0.2);
  ctx.lineTo(x + size * 0.72, y + size * 0.65);
  ctx.lineTo(x - size * 0.72, y + size * 0.65);
  ctx.closePath();
  ctx.fill();

  drawHelmetAndBody(ctx, x, y, size, armorPrimary, armorDark, trimGold, isCommander);

  // Curved gleaming Katana swinging dynamically
  const swingAngle = Math.atan2(dirY, dirX) + (slashing ? Math.sin(animT * 24) * 1.15 : -0.45);
  const kLen = size * 1.7;
  ctx.strokeStyle = slashing ? '#ffffff' : '#e2e8f0';
  ctx.lineWidth = slashing ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.15);
  ctx.lineTo(x + Math.cos(swingAngle) * kLen, y - size * 0.15 + Math.sin(swingAngle) * kLen);
  ctx.stroke();
}

function drawArcherSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dirX: number,
  dirY: number,
  armorPrimary: string,
  armorDark: string,
  trimGold: string,
  factionColor: string,
  drawingBow: boolean,
  isCommander: boolean
): void {
  drawBackBanner(ctx, x, y, size * 0.9, factionColor, isCommander);
  drawHelmetAndBody(ctx, x, y, size, armorPrimary, armorDark, trimGold, isCommander);

  // Curved Japanese Yumi Bow (和弓)
  const ang = Math.atan2(dirY, dirX);
  const bx = x + dirX * size * 0.7;
  const by = y + dirY * size * 0.7;
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(bx - dirX * size * 0.25, by - dirY * size * 0.25, size * 0.85, ang - 0.95, ang + 0.95);
  ctx.stroke();

  if (drawingBow) {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dirX * size * 1.5, y + dirY * size * 1.5);
    ctx.stroke();
  }
}

function drawGunnerSoldier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  dirX: number,
  dirY: number,
  armorPrimary: string,
  armorDark: string,
  trimGold: string,
  factionColor: string,
  firing: boolean,
  isCommander: boolean
): void {
  drawBackBanner(ctx, x, y, size * 0.9, factionColor, isCommander);
  drawHelmetAndBody(ctx, x, y, size, armorPrimary, armorDark, trimGold, isCommander);

  // Long Tanegashima Matchlock Musket barrel
  const barrelLen = size * 1.85;
  const tipX = x + dirX * barrelLen;
  const tipY = y - size * 0.1 + dirY * barrelLen;
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x - dirX * size * 0.2, y - size * 0.1);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Fiery orange muzzle flash + white gunsmoke puff when firing!
  if (firing) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(tipX + dirX * size * 0.45, tipY + dirY * size * 0.45, size * 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(tipX, tipY, size * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }
}
