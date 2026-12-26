import { validateDeck } from '../data/decks';
import { getDrillById } from '../data/drills';
import { FACTION_META } from '../data/i18n';
import { getMapById } from '../data/mapsAndCampaigns';
import { getArtifactById, getStyleById } from '../data/stylesAndArtifacts';
import { getTankeiForCard } from '../data/tankeiAndRarity';
import { getWarlordById } from '../data/warlords';
import { getWarlordQuote } from '../data/warlordQuotes';
import {
  ActiveBuff,
  BattlefieldUnit,
  BattleState,
  CoachTip,
  DeckConfig,
  FenceObstacle,
  MatchStats,
  StyleId,
  TeamRuntimeState,
  TeamSide,
  UnitClass,
} from '../types/game';

export const COUNT_DURATION_SEC = 2.4; // Authentic: 1 count = 2.4s, 99 counts = ~237.6s
export const STANDARD_MATCH_COUNTS = 99;
export const MORALE_PER_SEC_BASE = 1 / (4 * COUNT_DURATION_SEC); // 1.0 morale every 4 counts (~9.6s)

export const FIELD_MIN_X = 0.06;
export const FIELD_MAX_X = 0.94;
export const ENEMY_CASTLE_Y = 0.1;
export const PLAYER_CASTLE_Y = 0.9;
export const GATE_MIN_X = 0.37;
export const GATE_MAX_X = 0.63;

const CLASS_BASE_SPEED: Record<UnitClass, number> = {
  cavalry: 0.135,
  spear: 0.068,
  sword: 0.088,
  archer: 0.082,
  gun: 0.072,
};

const CLASS_BASE_SIEGE: Record<UnitClass, number> = {
  spear: 7.4,
  sword: 6.0,
  archer: 4.8,
  gun: 4.8,
  cavalry: 3.4,
};

let idCounter = 1;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function createEmptyStats(): MatchStats {
  return {
    chargesLanded: 0,
    interceptsLanded: 0,
    spearThrustsLanded: 0,
    slashesLanded: 0,
    gunVolleysFired: 0,
    runAndShootHits: 0,
    siegesLanded: 0,
    gateSiegesLanded: 0,
    stratagemsCast: 0,
    stylesActivated: 0,
    artifactActivated: false,
    unitsLost: 0,
    enemyUnitsDefeated: 0,
    damageDealt: 0,
    siegeDamageDealt: 0,
    castleHpHistory: [{ count: 99, player: 100, enemy: 100 }],
  };
}

export function getDisplayCount(state: BattleState): number {
  return Math.max(0, Math.ceil(state.timeRemainingSec / COUNT_DURATION_SEC));
}

export function getEffectiveMight(unit: BattlefieldUnit, elapsedSec: number): number {
  let might = unit.card.might;
  // 先陣 (Vanguard): +2 Might for first 15 counts (36s)
  if (unit.card.traits.includes('vanguard') && elapsedSec <= 15 * COUNT_DURATION_SEC) {
    might += 2;
  }
  for (const b of unit.buffs) {
    might += b.mightDelta;
  }
  return Math.max(1, Math.round(might));
}

export function getEffectiveIntel(unit: BattlefieldUnit, elapsedSec: number): number {
  let intel = unit.card.intel;
  if (unit.card.traits.includes('vanguard') && elapsedSec <= 15 * COUNT_DURATION_SEC) {
    intel += 2;
  }
  for (const b of unit.buffs) {
    intel += b.intelDelta;
  }
  return Math.max(1, Math.round(intel));
}

export function getEffectiveSpeedMult(unit: BattlefieldUnit): number {
  let mult = 1;
  for (const b of unit.buffs) {
    mult *= b.speedMult;
  }
  if (unit.isAmbushHidden) mult *= 0.58;
  if (unit.interceptSlowTimer > 0) mult *= 0.32;
  if (unit.isRunAndShoot) mult *= 1.18;
  if (unit.inRiver) mult *= 0.72;
  if (unit.inForest && unit.card.unitClass === 'cavalry') mult *= 0.78;
  return clamp(mult, 0.25, 2.2);
}

export function getEffectiveSiegeMult(unit: BattlefieldUnit): number {
  let mult = 1;
  for (const b of unit.buffs) {
    mult *= b.siegeMult;
  }
  return mult;
}

export function getEffectiveSpearLength(unit: BattlefieldUnit): number {
  let mult = 1;
  for (const b of unit.buffs) {
    mult *= b.spearLengthMult;
  }
  if (unit.spearThrustTimer > 0) mult *= 1.48;
  return 0.088 * mult;
}

export function getEffectiveSlashRadius(unit: BattlefieldUnit): number {
  let mult = 1;
  for (const b of unit.buffs) {
    mult *= b.slashRadiusMult;
  }
  return 0.095 * mult;
}

export function hasAntiIntercept(unit: BattlefieldUnit): boolean {
  return unit.buffs.some((b) => b.antiIntercept);
}

export function hasPiercingShots(unit: BattlefieldUnit): boolean {
  return unit.buffs.some((b) => b.piercingShots);
}

function createTeamUnits(deck: DeckConfig, team: TeamSide, startInCastle = false): BattlefieldUnit[] {
  const count = deck.cardIds.length;
  return deck.cardIds.map((cardId, idx) => {
    const card = getWarlordById(cardId);
    const spreadX =
      count === 1 ? 0.5 : 0.2 + (idx / Math.max(1, count - 1)) * 0.6;
    const startY = startInCastle
      ? team === 'player'
        ? 0.96
        : 0.04
      : team === 'player'
      ? 0.76
      : 0.24;
    const maxHp = Math.round(92 + card.cost * 12);
    const respawnBase = 21 + card.cost * 3.2;
    const maxRespawnTimer = card.traits.includes('revive')
      ? Math.round(respawnBase * 0.65 * 10) / 10
      : Math.round(respawnBase * 10) / 10;

    return {
      uid: `${team}_${card.id}_${idx}`,
      card,
      team,
      zone: startInCastle ? 'castle' : 'field',
      x: spreadX,
      y: startY,
      targetX: spreadX,
      targetY: startY,
      facingAngle: team === 'player' ? -Math.PI / 2 : Math.PI / 2,
      hp: maxHp,
      maxHp,
      recoverableHp: maxHp,
      deployTimer: 0,
      respawnTimer: 0,
      maxRespawnTimer,
      inMelee: false,
      meleeEnemyIds: [],
      siegeZone: 'none',
      siegeProgress: 0,
      isAmbushHidden: !startInCastle && card.traits.includes('ambush'),
      isStealthHidden: false,
      chargeDistance: 0,
      chargeAura: false,
      chargeCooldown: 0,
      interceptSlowTimer: 0,
      spearActive: card.unitClass === 'spear' && !startInCastle,
      spearThrustTimer: 0,
      spearThrustCooldown: 0,
      spearThrustAngle: team === 'player' ? -Math.PI / 2 : Math.PI / 2,
      spearThrustHitUids: [],
      tankeiCooldown: 0,
      retreatChannelTimer: 0,
      inForest: false,
      inRiver: false,
      slashTimer: 0,
      slashCooldown: 0,
      slashAngle: team === 'player' ? -Math.PI / 2 : Math.PI / 2,
      bowMoveDuration: 0,
      isRunAndShoot: false,
      bowFireTimer: 0.4,
      bowTargetUid: null,
      gunAmmo: 3,
      gunReloadTimer: 0,
      gunLockTimer: 0,
      gunFiringTimer: 0,
      gunAimAngle: team === 'player' ? -Math.PI / 2 : Math.PI / 2,
      gunShotIntervalTimer: 0,
      buffs: [],
      hitFlashTimer: 0,
    };
  });
}

export interface CreateBattleOptions {
  playerDeck: DeckConfig;
  enemyDeck: DeckConfig;
  playerStyle?: StyleId;
  enemyStyle?: StyleId;
  mapId?: string;
  chapterId?: string | null;
  drillId?: string | null;
  skipScout?: boolean;
}

export function createBattleState(options: CreateBattleOptions): BattleState {
  const drill = options.drillId ? getDrillById(options.drillId) : undefined;
  const mapDef = getMapById(options.mapId);
  const playerValidation = validateDeck(options.playerDeck.cardIds);
  const enemyValidation = validateDeck(options.enemyDeck.cardIds);

  const startingCounts = drill ? drill.startingCount : STANDARD_MATCH_COUNTS;
  const maxTimeSec = startingCounts * COUNT_DURATION_SEC;

  // Drill 1 starts player cards inside the castle so player learns Deploy (出城)!
  const playerStartsInCastle = drill?.id === 'drill_1_reader';
  const playerUnits = createTeamUnits(options.playerDeck, 'player', playerStartsInCastle);
  const enemyUnits = createTeamUnits(options.enemyDeck, 'enemy', false);

  const playerStartMorale = drill
    ? drill.startingMorale
    : Math.min(playerValidation.maxMorale, 1.5 + playerValidation.startingBonusMorale);
  const enemyStartMorale = drill
    ? 2.0
    : Math.min(enemyValidation.maxMorale, 1.5 + enemyValidation.startingBonusMorale);

  const playerTeam: TeamRuntimeState = {
    castleHp: 100,
    morale: playerStartMorale,
    maxMorale: playerValidation.maxMorale,
    moraleRegenMult: 1,
    moraleSpent: 0,
    moraleWastedSec: 0,
    styleId: options.playerStyle ?? options.playerDeck.preferredStyle,
    styleGauge: drill?.startingStyleGauge ?? 0,
    styleTierUsed: 0,
    artifactId: options.playerDeck.artifactId,
    artifactUsed: false,
    artifactReadyCount: drill ? startingCounts : 92,
    activeUnitUid: playerUnits[0]?.uid ?? null,
    lockedUnitUid: null,
  };

  const enemyTeam: TeamRuntimeState = {
    castleHp: 100,
    morale: enemyStartMorale,
    maxMorale: enemyValidation.maxMorale,
    moraleRegenMult: 1,
    moraleSpent: 0,
    moraleWastedSec: 0,
    styleId: options.enemyStyle ?? options.enemyDeck.preferredStyle,
    styleGauge: 0,
    styleTierUsed: 0,
    artifactId: options.enemyDeck.artifactId,
    artifactUsed: false,
    artifactReadyCount: 92,
    activeUnitUid: enemyUnits[0]?.uid ?? null,
    lockedUnitUid: null,
  };

  const stats = createEmptyStats();
  stats.castleHpHistory = [{ count: startingCounts, player: 100, enemy: 100 }];

  const state: BattleState = {
    phase: options.skipScout || drill ? 'countdown' : 'scout',
    scoutTimer: 15,
    countdownTimer: drill ? 1.5 : 2.2,
    timeRemainingSec: maxTimeSec,
    maxTimeSec,
    elapsedSec: 0,
    paused: false,
    speedMultiplier: 1,
    player: playerTeam,
    enemy: enemyTeam,
    mapId: mapDef.id,
    terrains: drill ? [] : mapDef.terrains,
    chapterId: options.chapterId ?? null,
    units: [...playerUnits, ...enemyUnits],
    fences: [],
    projectiles: [],
    areaVfxs: [],
    callouts: [],
    activeCutIn: null,
    screenShake: 0,
    coachTip: null,
    winner: null,
    winReasonJp: '',
    winReasonEn: '',
    stats,
    enemyStats: createEmptyStats(),
    drillId: drill?.id ?? null,
    drillObjectives: drill
      ? drill.objectives.map((o) => ({
          id: o.id,
          labelJp: o.labelJp,
          labelEn: o.labelEn,
          current: 0,
          target: o.target,
        }))
      : [],
    drillCompleted: false,
    drillDeployCount: 0,
    drillRetreatHealCount: 0,
    drillLockCount: 0,
    drillTankeiCount: 0,
    replayFrames: [],
    replayMarkers: [],
    replaySampleAccum: 0,
    announcedCount10: false,
    announcedCastleDanger: false,
    pendingSfx: [],
    pendingVoices: [],
  };

  if (options.skipScout || drill) {
    spawnOpeningFences(state);
  }

  return state;
}

export function spawnOpeningFences(state: BattleState): void {
  state.fences = [];
  for (const u of state.units) {
    if (u.zone !== 'field') continue;
    if (u.card.traits.includes('fence')) {
      const offset = u.team === 'player' ? -0.055 : 0.055;
      state.fences.push({
        id: nextId('fence'),
        team: u.team,
        x: clamp(u.x, 0.1, 0.9),
        y: clamp(u.y + offset, 0.18, 0.82),
        width: 0.11,
        hp: 100,
        maxHp: 100,
      });
    }
  }
}

export function selectPlayerStyle(state: BattleState, styleId: StyleId): void {
  if (state.phase === 'scout') {
    state.player.styleId = styleId;
    state.pendingSfx.push('button_click');
  }
}

export function startMatchFromScout(state: BattleState): void {
  if (state.phase !== 'scout') return;
  spawnOpeningFences(state);
  state.phase = 'countdown';
  state.countdownTimer = 2.0;
  state.pendingSfx.push('gong_start');
}

export function pushCallout(
  state: BattleState,
  textJp: string,
  textEn: string,
  x: number,
  y: number,
  color: string,
  priority: 'normal' | 'major' = 'normal',
  subtextEn?: string
): void {
  state.callouts.push({
    id: nextId('call'),
    textJp,
    textEn,
    subtextEn,
    x,
    y,
    color,
    age: 0,
    duration: priority === 'major' ? 2.1 : 1.35,
    priority,
  });
  if (state.callouts.length > 24) {
    state.callouts.shift();
  }
}

function setCoachTip(
  state: BattleState,
  titleJp: string,
  titleEn: string,
  bodyEn: string,
  severity: 'info' | 'warn' | 'good' = 'info'
): void {
  if (state.coachTip && state.elapsedSec - state.coachTip.timestampSec < 4.5 && severity !== 'warn') {
    return;
  }
  state.coachTip = {
    id: nextId('tip'),
    titleJp,
    titleEn,
    bodyEn,
    severity,
    timestampSec: state.elapsedSec,
  };
}

export function setUnitTarget(
  state: BattleState,
  uid: string,
  rawX: number,
  rawY: number,
  setActive = true
): void {
  const unit = state.units.find((u) => u.uid === uid);
  if (!unit) return;

  const teamState = unit.team === 'player' ? state.player : state.enemy;
  if (setActive) {
    teamState.activeUnitUid = unit.uid;
  }

  const x = clamp(rawX, FIELD_MIN_X, FIELD_MAX_X);
  const y = clamp(rawY, 0.03, 0.97);

  // During Scout phase, player can reposition cards freely in their deployment half (or castle)
  if (state.phase === 'scout') {
    if (unit.team === 'player') {
      const clampedY = clamp(y, 0.62, 0.96);
      unit.x = x;
      unit.y = clampedY;
      unit.targetX = x;
      unit.targetY = clampedY;
      unit.zone = clampedY >= 0.91 ? 'castle' : 'field';
      unit.isAmbushHidden = unit.zone === 'field' && unit.card.traits.includes('ambush');
    }
    return;
  }

  if (unit.zone === 'dead') {
    unit.targetX = x;
    unit.targetY = y;
    return;
  }

  const isInsideCastleLine =
    unit.team === 'player' ? y >= 0.91 : y <= 0.09;

  if (unit.zone === 'castle') {
    if (!isInsideCastleLine) {
      // Trigger Deploy (出城)!
      unit.zone = 'deploying';
      unit.deployTimer = 1.25;
      unit.x = x;
      unit.y = unit.team === 'player' ? 0.9 : 0.1;
      unit.targetX = x;
      unit.targetY = y;
      if (unit.team === 'player') {
        state.drillDeployCount += 1;
        pushCallout(state, '出城!', 'DEPLOY', unit.x, unit.y - 0.05, '#38bdf8');
      }
    } else {
      unit.x = x;
      unit.targetX = x;
      unit.targetY = unit.team === 'player' ? 0.95 : 0.05;
    }
    return;
  }

  unit.targetX = x;
  unit.targetY = y;
}

export function toggleStratagemLock(state: BattleState, team: TeamSide): void {
  const t = team === 'player' ? state.player : state.enemy;
  if (t.lockedUnitUid) {
    t.lockedUnitUid = null;
    if (team === 'player') {
      pushCallout(state, 'ロック解除', 'UNLOCKED', 0.5, 0.82, '#94a3b8');
    }
  } else if (t.activeUnitUid) {
    t.lockedUnitUid = t.activeUnitUid;
    if (team === 'player') {
      state.drillLockCount += 1;
      const u = state.units.find((x) => x.uid === t.lockedUnitUid);
      pushCallout(
        state,
        '計略ロック!',
        'STRATAGEM LOCKED',
        u?.x ?? 0.5,
        (u?.y ?? 0.8) - 0.04,
        '#34d399',
        'normal',
        u ? `${u.card.nameEn} locked` : undefined
      );
    }
  }
  state.pendingSfx.push('button_click');
}

export function getCasterUnit(state: BattleState, team: TeamSide): BattlefieldUnit | null {
  const t = team === 'player' ? state.player : state.enemy;
  const targetUid = t.lockedUnitUid ?? t.activeUnitUid;
  if (!targetUid) return null;
  return state.units.find((u) => u.uid === targetUid && u.team === team) ?? null;
}

export function pivotUnitFacing(
  state: BattleState,
  uid: string,
  angle: number
): void {
  const unit = state.units.find((u) => u.uid === uid);
  if (!unit || unit.zone !== 'field') return;
  unit.facingAngle = angle;
  if (unit.spearThrustTimer > 0) {
    unit.spearThrustAngle = angle;
  }
}

export function activateTankei(state: BattleState, team: TeamSide): boolean {
  if (state.phase !== 'battle') return false;
  const teamState = team === 'player' ? state.player : state.enemy;
  const caster = getCasterUnit(state, team);
  if (!caster || caster.zone !== 'field') return false;
  if (caster.tankeiCooldown > 0) return false;

  const tk = getTankeiForCard(caster.card.id, caster.card.unitClass);
  if (teamState.morale < tk.moraleCost - 0.001) return false;

  teamState.morale = Math.max(0, teamState.morale - tk.moraleCost);
  teamState.moraleSpent += tk.moraleCost;
  caster.tankeiCooldown = tk.cooldownSec;
  caster.isAmbushHidden = false;
  if (team === 'player') state.drillTankeiCount += 1;

  state.pendingSfx.push('tankei');
  state.screenShake = Math.max(state.screenShake, 0.28);

  if (tk.kind === 'knockback') {
    for (const e of state.units) {
      if (e.team === team || e.zone !== 'field') continue;
      const d = dist(caster.x, caster.y, e.x, e.y);
      if (d <= 0.17) {
        const ang = Math.atan2(e.y - caster.y, e.x - caster.x);
        e.x = clamp(e.x + Math.cos(ang) * 0.09, FIELD_MIN_X, FIELD_MAX_X);
        e.y = clamp(e.y + Math.sin(ang) * 0.09, 0.08, 0.92);
        e.siegeProgress = Math.max(0, e.siegeProgress - 25);
        e.chargeAura = false;
        e.chargeDistance = 0;
        applyDamage(state, caster, e, 10, 'tankei');
      }
    }
    state.areaVfxs.push({
      id: nextId('vfx'),
      kind: 'charge_impact',
      x: caster.x,
      y: caster.y,
      radius: 0.16,
      color: '#38bdf8',
      age: 0,
      duration: 0.45,
    });
  } else if (tk.kind === 'speed_burst') {
    addBuff(caster, {
      id: nextId('tk'),
      sourceNameJp: tk.nameJp,
      sourceNameEn: tk.nameEn,
      remainingSec: 4.2,
      mightDelta: 1,
      intelDelta: 0,
      speedMult: 1.45,
      siegeMult: 1,
      spearLengthMult: 1,
      slashRadiusMult: 1,
      antiIntercept: false,
      piercingShots: false,
    });
  } else if (tk.kind === 'might_flash') {
    addBuff(caster, {
      id: nextId('tk'),
      sourceNameJp: tk.nameJp,
      sourceNameEn: tk.nameEn,
      remainingSec: 5.0,
      mightDelta: 4,
      intelDelta: 0,
      speedMult: 1.1,
      siegeMult: 1,
      spearLengthMult: 1,
      slashRadiusMult: 1.25,
      antiIntercept: false,
      piercingShots: false,
    });
  } else if (tk.kind === 'anti_intercept') {
    addBuff(caster, {
      id: nextId('tk'),
      sourceNameJp: tk.nameJp,
      sourceNameEn: tk.nameEn,
      remainingSec: 4.5,
      mightDelta: 1,
      intelDelta: 0,
      speedMult: 1.2,
      siegeMult: 1,
      spearLengthMult: 1,
      slashRadiusMult: 1,
      antiIntercept: true,
      piercingShots: false,
    });
  } else if (tk.kind === 'mini_heal') {
    healUnit(caster, caster.maxHp * 0.22);
  } else if (tk.kind === 'fire_bomb') {
    state.areaVfxs.push({
      id: nextId('vfx'),
      kind: 'damage_spell',
      x: caster.x,
      y: caster.y,
      radius: 0.18,
      color: '#f97316',
      age: 0,
      duration: 0.5,
    });
    for (const e of state.units) {
      if (e.team === team || e.zone !== 'field') continue;
      if (dist(caster.x, caster.y, e.x, e.y) <= 0.18) {
        applyDamage(state, caster, e, 22, 'tankei');
      }
    }
  }

  pushCallout(
    state,
    `${tk.nameJp}!`,
    `${tk.nameEn.toUpperCase()} (-${tk.moraleCost})`,
    caster.x,
    caster.y - 0.05,
    '#fb923c',
    'normal'
  );
  return true;
}

export function triggerSpearThrust(
  state: BattleState,
  uid: string,
  directionAngle?: number
): boolean {
  if (state.phase !== 'battle') return false;
  const unit = state.units.find((u) => u.uid === uid);
  if (!unit || unit.zone !== 'field' || unit.card.unitClass !== 'spear') return false;
  if (unit.inMelee) {
    if (unit.team === 'player') {
      pushCallout(state, '乱戦中!', 'BACK UP OUT OF CLASH FOR SPEAR', unit.x, unit.y - 0.05, '#fbbf24');
    }
    return false;
  }
  if (unit.siegeZone !== 'none' || unit.spearThrustCooldown > 0) return false;

  // Smart aim assist: if no direction passed (e.g. tap ⚡技 or double-tap), aim at nearest enemy in reach!
  let angle = directionAngle ?? unit.facingAngle;
  if (directionAngle === undefined) {
    let bestD = 0.28;
    for (const enemy of state.units) {
      if (enemy.team === unit.team || enemy.zone !== 'field' || enemy.isAmbushHidden || enemy.isStealthHidden) {
        continue;
      }
      const d = dist(unit.x, unit.y, enemy.x, enemy.y);
      if (d < bestD) {
        bestD = d;
        angle = Math.atan2(enemy.y - unit.y, enemy.x - unit.x);
      }
    }
  }

  unit.facingAngle = angle;
  unit.spearThrustAngle = angle;
  unit.spearThrustTimer = 0.55;
  unit.spearThrustCooldown = 2.0;
  unit.spearThrustHitUids = [];
  unit.isAmbushHidden = false;

  const reach = getEffectiveSpearLength(unit) * 1.25;
  const tipX = unit.x + Math.cos(angle) * reach;
  const tipY = unit.y + Math.sin(angle) * reach;

  state.areaVfxs.push({
    id: nextId('vfx'),
    kind: 'spear_thrust',
    x: unit.x,
    y: unit.y,
    radius: reach,
    angle,
    color: unit.team === 'player' ? '#38bdf8' : '#f87171',
    age: 0,
    duration: 0.52,
  });

  state.pendingSfx.push('spear_thrust');

  const landed = evaluateSpearThrustHits(state, unit);
  if (!landed && unit.team === 'player') {
    pushCallout(state, '槍撃!', 'SPEAR SWEEP', tipX, tipY, '#7dd3fc');
  }

  return true;
}

function evaluateSpearThrustHits(state: BattleState, unit: BattlefieldUnit): boolean {
  const reach = getEffectiveSpearLength(unit) * 1.25;
  const angle = unit.spearThrustAngle;
  const tipX = unit.x + Math.cos(angle) * reach;
  const tipY = unit.y + Math.sin(angle) * reach;
  let landed = false;
  const attMight = getEffectiveMight(unit, state.elapsedSec);

  for (const enemy of state.units) {
    if (enemy.team === unit.team || enemy.zone !== 'field' || enemy.isAmbushHidden) continue;
    if (unit.spearThrustHitUids.includes(enemy.uid)) continue;
    const d = dist(unit.x, unit.y, enemy.x, enemy.y);
    if (d <= reach + 0.055) {
      const angleToEnemy = Math.atan2(enemy.y - unit.y, enemy.x - unit.x);
      if (angleDiff(angle, angleToEnemy) <= 0.85) {
        unit.spearThrustHitUids.push(enemy.uid);
        const defMight = getEffectiveMight(enemy, state.elapsedSec);
        const dmg = Math.max(6, (10 + (attMight - defMight) * 1.6) * (0.9 + unit.card.cost * 0.12));
        applyDamage(state, unit, enemy, dmg, 'spear_thrust');
        enemy.interceptSlowTimer = Math.max(enemy.interceptSlowTimer, 0.9);
        enemy.siegeProgress = Math.max(0, enemy.siegeProgress - 14);
        landed = true;
      }
    }
  }

  if (landed) {
    const teamState = unit.team === 'player' ? state.player : state.enemy;
    const st = unit.team === 'player' ? state.stats : state.enemyStats;
    st.spearThrustsLanded += 1;
    teamState.styleGauge = Math.min(300, teamState.styleGauge + 10 + unit.card.cost * 5);
    pushCallout(state, '槍撃!', 'SPEAR THRUST!', tipX, tipY, '#38bdf8', 'major');
  }
  return landed;
}

export function triggerSwordSlash(
  state: BattleState,
  uid: string,
  directionAngle?: number
): boolean {
  if (state.phase !== 'battle') return false;
  const unit = state.units.find((u) => u.uid === uid);
  if (!unit || unit.zone !== 'field' || unit.card.unitClass !== 'sword') return false;
  if (unit.slashCooldown > 0) return false;

  const angle = directionAngle ?? unit.facingAngle;
  unit.facingAngle = angle;
  unit.slashAngle = angle;
  unit.slashTimer = 0.42;
  unit.slashCooldown = 2.5;
  unit.isAmbushHidden = false;

  const radius = getEffectiveSlashRadius(unit);
  state.areaVfxs.push({
    id: nextId('vfx'),
    kind: 'slash',
    x: unit.x,
    y: unit.y,
    radius,
    angle,
    color: unit.team === 'player' ? '#34d399' : '#fb7185',
    age: 0,
    duration: 0.42,
  });

  state.pendingSfx.push('slash');

  let hits = 0;
  const attMight = getEffectiveMight(unit, state.elapsedSec);
  for (const enemy of state.units) {
    if (enemy.team === unit.team || enemy.zone !== 'field' || enemy.isAmbushHidden) continue;
    const d = dist(unit.x, unit.y, enemy.x, enemy.y);
    if (d <= radius + 0.032) {
      const defMight = getEffectiveMight(enemy, state.elapsedSec);
      const isChargeIntercept = enemy.chargeAura && !hasAntiIntercept(enemy);
      const base = isChargeIntercept ? 28 : 16;
      const dmg = Math.max(8, (base + (attMight - defMight) * 2.0) * (0.88 + unit.card.cost * 0.14));
      applyDamage(state, unit, enemy, dmg, isChargeIntercept ? 'intercept' : 'slash');
      enemy.siegeProgress = Math.max(0, enemy.siegeProgress - 18);
      if (isChargeIntercept) {
        enemy.chargeAura = false;
        enemy.chargeDistance = 0;
        enemy.interceptSlowTimer = 2.2;
        const st = unit.team === 'player' ? state.stats : state.enemyStats;
        st.interceptsLanded += 1;
        state.pendingSfx.push('intercept');
        pushCallout(state, '斬撃迎撃!', 'SLASH INTERCEPT!', enemy.x, enemy.y - 0.04, '#facc15', 'major');
      }
      hits += 1;
    }
  }

  if (hits > 0) {
    const teamState = unit.team === 'player' ? state.player : state.enemy;
    const st = unit.team === 'player' ? state.stats : state.enemyStats;
    st.slashesLanded += 1;
    teamState.styleGauge = Math.min(300, teamState.styleGauge + 12 + unit.card.cost * 5);
    pushCallout(
      state,
      '斬撃!',
      hits > 1 ? `SLASH ×${hits}!` : 'SLASH!',
      unit.x,
      unit.y - 0.05,
      '#34d399',
      hits > 1 ? 'major' : 'normal'
    );
  }

  return true;
}

export function triggerGunVolley(
  state: BattleState,
  uid: string,
  directionAngle?: number
): boolean {
  if (state.phase !== 'battle') return false;
  const unit = state.units.find((u) => u.uid === uid);
  if (!unit || unit.zone !== 'field' || unit.card.unitClass !== 'gun') return false;
  if (unit.inMelee || unit.gunAmmo <= 0 || unit.gunLockTimer > 0 || unit.gunFiringTimer > 0) {
    return false;
  }

  // Pick nearest visible enemy in range to help aim if no explicit direction provided
  let aim = directionAngle ?? unit.facingAngle;
  if (directionAngle === undefined) {
    let bestD = 0.34;
    for (const enemy of state.units) {
      if (enemy.team === unit.team || enemy.zone !== 'field' || enemy.isAmbushHidden || enemy.isStealthHidden) {
        continue;
      }
      const d = dist(unit.x, unit.y, enemy.x, enemy.y);
      if (d < bestD) {
        bestD = d;
        aim = Math.atan2(enemy.y - unit.y, enemy.x - unit.x);
      }
    }
  }

  unit.facingAngle = aim;
  unit.gunAimAngle = aim;
  unit.gunLockTimer = 0.32;
  unit.isAmbushHidden = false;
  return true;
}

export function triggerClassActionForActive(
  state: BattleState,
  team: TeamSide,
  overrideUid?: string,
  angle?: number
): boolean {
  const uid = overrideUid ?? (team === 'player' ? state.player.activeUnitUid : state.enemy.activeUnitUid);
  if (!uid) return false;
  const unit = state.units.find((u) => u.uid === uid);
  if (!unit || unit.zone !== 'field') return false;
  if (unit.card.unitClass === 'spear') return triggerSpearThrust(state, uid, angle);
  if (unit.card.unitClass === 'sword') return triggerSwordSlash(state, uid, angle);
  if (unit.card.unitClass === 'gun') return triggerGunVolley(state, uid, angle);
  return false;
}

export function activateStratagem(state: BattleState, team: TeamSide): boolean {
  if (state.phase !== 'battle') return false;
  const teamState = team === 'player' ? state.player : state.enemy;
  const caster = getCasterUnit(state, team);
  if (!caster || caster.zone !== 'field') return false;

  const strat = caster.card.stratagem;
  if (teamState.morale < strat.moraleCost - 0.001) return false;

  teamState.morale = Math.max(0, teamState.morale - strat.moraleCost);
  teamState.moraleSpent += strat.moraleCost;
  caster.isAmbushHidden = false;

  const st = team === 'player' ? state.stats : state.enemyStats;
  st.stratagemsCast += 1;
  state.pendingSfx.push('stratagem');
  state.screenShake = Math.max(state.screenShake, strat.category === 'damage' ? 0.85 : 0.45);

  const fac = FACTION_META[caster.card.faction];
  const quote = getWarlordQuote(caster.card.id);
  state.activeCutIn = {
    id: nextId('cutin'),
    kind: 'stratagem',
    team,
    faction: caster.card.faction,
    unitClass: caster.card.unitClass,
    emblemKanji: caster.card.emblemKanji,
    artPath: `./art/warlords/${caster.card.id}.jpg`,
    actorNameJp: caster.card.nameJp,
    actorNameEn: caster.card.nameEn,
    titleJp: strat.nameJp,
    titleEn: strat.nameEn,
    quoteJp: quote.jp,
    quoteEn: quote.en,
    effectEn: strat.descriptionEn,
    color: fac.color,
    bgColor: fac.bg,
    age: 0,
    duration: 2.0,
  };
  state.pendingVoices.push({ kind: 'quote', cardId: caster.card.id, textJp: quote.jp, isEnemy: team === 'enemy' });
  state.replayMarkers.push({
    elapsedSec: state.elapsedSec,
    count: getDisplayCount(state),
    kind: 'stratagem',
    label: `${caster.card.nameJp}: ${strat.nameJp}`,
    color: fac.color,
  });

  const casterIntel = getEffectiveIntel(caster, state.elapsedSec);
  const durationScale = 1 + (casterIntel - 6) * 0.05;
  const finalDuration = Math.max(4, strat.durationSec * clamp(durationScale, 0.75, 1.55));

  state.areaVfxs.push({
    id: nextId('vfx'),
    kind: strat.category === 'damage' ? 'damage_spell' : 'stratagem',
    x: caster.x,
    y: caster.y,
    radius: strat.range,
    angle: caster.facingAngle,
    color: caster.card.accentColor,
    age: 0,
    duration: 1.1,
  });

  pushCallout(
    state,
    `計略・${strat.nameJp}!`,
    strat.nameEn.toUpperCase(),
    caster.x,
    caster.y - 0.06,
    caster.card.accentColor,
    'major',
    `${caster.card.nameEn} (-${strat.moraleCost} Morale)`
  );

  if (strat.category === 'damage') {
    for (const enemy of state.units) {
      if (enemy.team === team || enemy.zone !== 'field') continue;
      const d = dist(caster.x, caster.y, enemy.x, enemy.y);
      if (d > strat.range + 0.04) continue;
      if (strat.targetShape === 'cone') {
        const ang = Math.atan2(enemy.y - caster.y, enemy.x - caster.x);
        if (angleDiff(caster.facingAngle, ang) > 0.85) continue;
      }
      const enemyIntel = getEffectiveIntel(enemy, state.elapsedSec);
      const intelDiff = casterIntel - enemyIntel;
      const dmg = Math.max(18, (strat.baseDamage ?? 42) + intelDiff * 8.5);
      applyDamage(state, caster, enemy, dmg, 'stratagem_damage');
      state.projectiles.push({
        id: nextId('proj'),
        team,
        kind: strat.targetShape === 'cone' ? 'fireball' : 'lightning',
        x: caster.x,
        y: caster.y,
        targetX: enemy.x,
        targetY: enemy.y,
        progress: 0,
        color: strat.targetShape === 'cone' ? '#f97316' : '#c084fc',
      });
    }
    return true;
  }

  if (strat.category === 'debuff') {
    for (const enemy of state.units) {
      if (enemy.team === team || enemy.zone !== 'field') continue;
      const d = dist(caster.x, caster.y, enemy.x, enemy.y);
      if (d > strat.range + 0.03) continue;
      const enemyIntel = getEffectiveIntel(enemy, state.elapsedSec);
      const debuffDur = Math.max(5, finalDuration + (casterIntel - enemyIntel) * 0.7);
      addBuff(enemy, {
        id: nextId('buff'),
        sourceNameJp: strat.nameJp,
        sourceNameEn: strat.nameEn,
        remainingSec: debuffDur,
        mightDelta: strat.mightDelta ?? -3,
        intelDelta: 0,
        speedMult: strat.speedMult ?? 0.7,
        siegeMult: 1,
        spearLengthMult: 1,
        slashRadiusMult: 1,
        antiIntercept: false,
        piercingShots: false,
        isDebuff: true,
      });
    }
    return true;
  }

  // Allied Buff / Command / Enhance / Heal / Siege
  const targets = state.units.filter((u) => {
    if (u.team !== team || u.zone !== 'field') return false;
    if (strat.targetShape === 'self') return u.uid === caster.uid;
    if (strat.factionOnly && u.card.faction !== caster.card.faction) return false;
    if (strat.targetShape === 'global') return true;
    return dist(caster.x, caster.y, u.x, u.y) <= strat.range + 0.03;
  });

  for (const ally of targets) {
    if (strat.healPercent) {
      healUnit(ally, (ally.maxHp * strat.healPercent) / 100);
    }
    if (strat.piercingShots && ally.card.unitClass === 'gun') {
      ally.gunAmmo = 3;
      ally.gunReloadTimer = 0;
    }
    addBuff(ally, {
      id: nextId('buff'),
      sourceNameJp: strat.nameJp,
      sourceNameEn: strat.nameEn,
      remainingSec: finalDuration,
      mightDelta: strat.mightDelta ?? 0,
      intelDelta: 0,
      speedMult: strat.speedMult ?? 1,
      siegeMult: strat.siegeMult ?? 1,
      spearLengthMult: strat.spearLengthMult ?? 1,
      slashRadiusMult: strat.slashRadiusMult ?? 1,
      antiIntercept: Boolean(strat.antiIntercept),
      piercingShots: Boolean(strat.piercingShots),
    });
  }

  return true;
}

export function activateStyle(state: BattleState, team: TeamSide): boolean {
  if (state.phase !== 'battle') return false;
  const teamState = team === 'player' ? state.player : state.enemy;
  const nextTier = (teamState.styleTierUsed + 1) as 1 | 2 | 3 | 4;
  if (nextTier > 3) return false;

  const styleDef = getStyleById(teamState.styleId);
  const tierDef = styleDef.tiers[nextTier - 1];
  if (teamState.styleGauge < tierDef.gaugeCost) return false;

  teamState.styleTierUsed = nextTier as 1 | 2 | 3;
  const st = team === 'player' ? state.stats : state.enemyStats;
  st.stylesActivated += 1;
  state.pendingSfx.push('style');

  const allies = state.units.filter((u) => u.team === team && u.zone === 'field');
  const enemies = state.units.filter((u) => u.team !== team && u.zone === 'field');

  if (teamState.styleId === 'unit') {
    const might = nextTier === 1 ? 2 : nextTier === 2 ? 3 : 5;
    const speed = nextTier === 1 ? 1.0 : nextTier === 2 ? 1.18 : 1.28;
    const heal = nextTier === 1 ? 12 : nextTier === 2 ? 22 : 35;
    const dur = nextTier === 1 ? 12 : nextTier === 2 ? 16 : 20;
    for (const a of allies) {
      healUnit(a, (a.maxHp * heal) / 100);
      addBuff(a, {
        id: nextId('style_buff'),
        sourceNameJp: tierDef.nameJp,
        sourceNameEn: tierDef.nameEn,
        remainingSec: dur,
        mightDelta: might,
        intelDelta: 0,
        speedMult: speed,
        siegeMult: 1,
        spearLengthMult: 1,
        slashRadiusMult: 1,
        antiIntercept: nextTier === 3,
        piercingShots: false,
      });
    }
  } else if (teamState.styleId === 'morale') {
    if (nextTier === 1) {
      teamState.morale = Math.min(teamState.maxMorale, teamState.morale + 2.0);
    } else if (nextTier === 2) {
      teamState.maxMorale += 2.0;
      teamState.morale = Math.min(teamState.maxMorale, teamState.morale + 2.5);
    } else {
      teamState.maxMorale += 3.0;
      teamState.moraleRegenMult *= 1.25;
      teamState.morale = Math.min(teamState.maxMorale, teamState.morale + 3.5);
    }
  } else if (teamState.styleId === 'castle') {
    const repair = nextTier === 1 ? 6 : nextTier === 2 ? 11 : 18;
    teamState.castleHp = Math.min(100, teamState.castleHp + repair);
    if (nextTier === 2) {
      for (const e of enemies) {
        if (e.siegeZone !== 'none') e.siegeProgress = Math.max(0, e.siegeProgress - 65);
      }
    }
    const siegeMult = nextTier === 1 ? 1.2 : nextTier === 2 ? 1.15 : 1.45;
    const might = nextTier === 3 ? 3 : 0;
    for (const a of allies) {
      addBuff(a, {
        id: nextId('style_buff'),
        sourceNameJp: tierDef.nameJp,
        sourceNameEn: tierDef.nameEn,
        remainingSec: nextTier === 3 ? 18 : 14,
        mightDelta: might,
        intelDelta: 0,
        speedMult: 1,
        siegeMult,
        spearLengthMult: 1,
        slashRadiusMult: 1,
        antiIntercept: false,
        piercingShots: false,
      });
    }
  } else if (teamState.styleId === 'class') {
    const reach = nextTier === 1 ? 1.25 : nextTier === 2 ? 1.4 : 1.55;
    const might = nextTier === 1 ? 0 : nextTier === 2 ? 2 : 4;
    const speed = nextTier === 1 ? 1.12 : nextTier === 2 ? 1.15 : 1.25;
    for (const a of allies) {
      if (nextTier >= 2 && a.card.unitClass === 'gun') {
        a.gunAmmo = 3;
        a.gunReloadTimer = 0;
      }
      addBuff(a, {
        id: nextId('style_buff'),
        sourceNameJp: tierDef.nameJp,
        sourceNameEn: tierDef.nameEn,
        remainingSec: nextTier === 3 ? 22 : 17,
        mightDelta: might,
        intelDelta: 0,
        speedMult: speed,
        siegeMult: 1,
        spearLengthMult: reach,
        slashRadiusMult: reach,
        antiIntercept: nextTier === 3,
        piercingShots: nextTier >= 2,
      });
    }
  }

  pushCallout(
    state,
    `流派・${tierDef.nameJp}!`,
    `${styleDef.nameEn.toUpperCase()} — ${tierDef.nameEn}`,
    0.5,
    team === 'player' ? 0.7 : 0.3,
    styleDef.color,
    'major'
  );
  state.screenShake = Math.max(state.screenShake, 0.5);
  state.activeCutIn = {
    id: nextId('cutin'),
    kind: 'style',
    team,
    emblemKanji: nextTier === 1 ? '壱' : nextTier === 2 ? '弐' : '参',
    artPath: './art/emblem_dragon.jpg',
    actorNameJp: styleDef.nameJp,
    actorNameEn: styleDef.nameEn,
    titleJp: tierDef.nameJp,
    titleEn: tierDef.nameEn,
    quoteJp: `流派開放・${nextTier === 1 ? '壱' : nextTier === 2 ? '弐' : '参'}之型！`,
    quoteEn: `Style Unleashed — Tier ${nextTier}!`,
    effectEn: tierDef.descriptionEn,
    color: styleDef.color,
    bgColor: '#1f1233',
    age: 0,
    duration: 1.85,
  };
  state.pendingVoices.push({ kind: 'announcer', clipId: 'charge', textJp: `流派開放、${tierDef.nameJp}！` });
  state.replayMarkers.push({
    elapsedSec: state.elapsedSec,
    count: getDisplayCount(state),
    kind: 'style',
    label: tierDef.nameJp,
    color: styleDef.color,
  });

  return true;
}

export function activateArtifact(state: BattleState, team: TeamSide): boolean {
  if (state.phase !== 'battle') return false;
  const teamState = team === 'player' ? state.player : state.enemy;
  if (teamState.artifactUsed) return false;
  if (getDisplayCount(state) > teamState.artifactReadyCount) return false;

  const art = getArtifactById(teamState.artifactId);
  teamState.artifactUsed = true;
  const st = team === 'player' ? state.stats : state.enemyStats;
  st.artifactActivated = true;
  state.pendingSfx.push('artifact');

  const allies = state.units.filter((u) => u.team === team);
  const activeAllies = allies.filter((u) => u.zone === 'field');
  const activeEnemies = state.units.filter((u) => u.team !== team && u.zone === 'field');

  if (art.effectType === 'might_speed') {
    for (const a of activeAllies) {
      addBuff(a, {
        id: nextId('art'),
        sourceNameJp: art.nameJp,
        sourceNameEn: art.nameEn,
        remainingSec: art.durationSec,
        mightDelta: 3,
        intelDelta: 0,
        speedMult: 1.22,
        siegeMult: 1,
        spearLengthMult: 1,
        slashRadiusMult: 1,
        antiIntercept: false,
        piercingShots: false,
      });
    }
  } else if (art.effectType === 'heal_revive') {
    for (const a of allies) {
      if (a.zone === 'field' || a.zone === 'castle') {
        healUnit(a, a.maxHp * 0.4);
      } else if (a.zone === 'dead') {
        a.respawnTimer *= 0.5;
      }
    }
  } else if (art.effectType === 'mega_siege') {
    const target = getCasterUnit(state, team) ?? activeAllies[0];
    if (target) {
      addBuff(target, {
        id: nextId('art'),
        sourceNameJp: art.nameJp,
        sourceNameEn: art.nameEn,
        remainingSec: art.durationSec,
        mightDelta: 6,
        intelDelta: 0,
        speedMult: 1.15,
        siegeMult: 1.75,
        spearLengthMult: 1.4,
        slashRadiusMult: 1.4,
        antiIntercept: false,
        piercingShots: false,
      });
    }
  } else if (art.effectType === 'fortress_guard') {
    for (const a of activeAllies) {
      healUnit(a, a.maxHp * 0.2);
      addBuff(a, {
        id: nextId('art'),
        sourceNameJp: art.nameJp,
        sourceNameEn: art.nameEn,
        remainingSec: art.durationSec,
        mightDelta: 2,
        intelDelta: 0,
        speedMult: 1.05,
        siegeMult: 1,
        spearLengthMult: 1,
        slashRadiusMult: 1,
        antiIntercept: true,
        piercingShots: false,
      });
    }
  } else if (art.effectType === 'morale_intel') {
    teamState.morale = Math.min(teamState.maxMorale, teamState.morale + 2.5);
    for (const a of activeAllies) {
      addBuff(a, {
        id: nextId('art'),
        sourceNameJp: art.nameJp,
        sourceNameEn: art.nameEn,
        remainingSec: art.durationSec,
        mightDelta: 0,
        intelDelta: 4,
        speedMult: 1,
        siegeMult: 1,
        spearLengthMult: 1,
        slashRadiusMult: 1,
        antiIntercept: false,
        piercingShots: false,
      });
    }
  } else if (art.effectType === 'enemy_slow') {
    for (const e of activeEnemies) {
      addBuff(e, {
        id: nextId('art'),
        sourceNameJp: art.nameJp,
        sourceNameEn: art.nameEn,
        remainingSec: art.durationSec,
        mightDelta: -2,
        intelDelta: 0,
        speedMult: 0.7,
        siegeMult: 1,
        spearLengthMult: 1,
        slashRadiusMult: 1,
        antiIntercept: false,
        piercingShots: false,
        isDebuff: true,
      });
    }
  }

  pushCallout(
    state,
    `戦器発動・${art.nameJp}!`,
    `BATTLE ART: ${art.nameEn.toUpperCase()}`,
    0.5,
    team === 'player' ? 0.62 : 0.38,
    art.color,
    'major'
  );
  state.screenShake = Math.max(state.screenShake, 0.65);
  state.activeCutIn = {
    id: nextId('cutin'),
    kind: 'artifact',
    team,
    emblemKanji: '器',
    artPath: `./art/artifacts/${art.id}.jpg`,
    actorNameJp: art.categoryJp,
    actorNameEn: art.categoryEn,
    titleJp: art.nameJp,
    titleEn: art.nameEn,
    quoteJp: '秘宝・戦器発動！戦局を覆せ！',
    quoteEn: 'Legendary Battle Art unleashed!',
    effectEn: art.descriptionEn,
    color: art.color,
    bgColor: '#1f1909',
    age: 0,
    duration: 1.95,
  };
  state.pendingVoices.push({ kind: 'announcer', clipId: 'charge', textJp: `戦器発動、${art.nameJp}！` });
  state.replayMarkers.push({
    elapsedSec: state.elapsedSec,
    count: getDisplayCount(state),
    kind: 'artifact',
    label: art.nameJp,
    color: art.color,
  });
  return true;
}

function addBuff(unit: BattlefieldUnit, buff: ActiveBuff): void {
  unit.buffs.push(buff);
}

function healUnit(unit: BattlefieldUnit, amount: number): void {
  unit.hp = Math.min(unit.maxHp, unit.hp + amount);
  unit.recoverableHp = Math.max(unit.recoverableHp, unit.hp);
}

function applyDamage(
  state: BattleState,
  attacker: BattlefieldUnit,
  defender: BattlefieldUnit,
  amount: number,
  source: string
): void {
  if (defender.zone !== 'field') return;
  let dmg = amount;

  // Charging cavalry takes 35% reduced ranged damage; Forests grant 25% ranged cover!
  if (defender.chargeAura && (source === 'arrow' || source === 'bullet')) {
    dmg *= 0.65;
  }
  if (defender.inForest && (source === 'arrow' || source === 'bullet')) {
    dmg *= 0.75;
  }

  defender.hp = Math.max(0, defender.hp - dmg);
  defender.hitFlashTimer = 0.16;

  // Spirit (気合) trait leaves 45% of damage as recoverable HP (stops while hit by bow/gun)
  if (defender.card.traits.includes('spirit')) {
    if (source === 'arrow' || source === 'bullet') {
      defender.recoverableHp = Math.min(defender.recoverableHp, defender.hp + dmg * 0.1);
    } else {
      defender.recoverableHp = Math.max(defender.hp, defender.recoverableHp - dmg * 0.55);
    }
  } else {
    defender.recoverableHp = defender.hp;
  }

  const attStats = attacker.team === 'player' ? state.stats : state.enemyStats;
  attStats.damageDealt += dmg;

  if (defender.hp <= 0) {
    defeatUnit(state, defender, attacker);
  }
}

function defeatUnit(
  state: BattleState,
  unit: BattlefieldUnit,
  killer: BattlefieldUnit
): void {
  unit.zone = 'dead';
  unit.hp = 0;
  unit.recoverableHp = 0;
  unit.respawnTimer = unit.maxRespawnTimer;
  unit.inMelee = false;
  unit.meleeEnemyIds = [];
  unit.siegeZone = 'none';
  unit.siegeProgress = 0;
  unit.chargeAura = false;
  unit.chargeDistance = 0;
  unit.buffs = [];
  unit.isAmbushHidden = false;
  unit.isStealthHidden = false;

  const defStats = unit.team === 'player' ? state.stats : state.enemyStats;
  const killStats = killer.team === 'player' ? state.stats : state.enemyStats;
  defStats.unitsLost += 1;
  killStats.enemyUnitsDefeated += 1;

  state.pendingSfx.push('unit_defeat');
  pushCallout(
    state,
    `${unit.card.nameJp} 撤退!`,
    `${unit.card.nameEn} DEFEATED`,
    unit.x,
    unit.y,
    unit.team === 'player' ? '#ef4444' : '#fbbf24',
    'major',
    `Respawn: ${Math.ceil(unit.respawnTimer)}s`
  );

  if (unit.team === 'player') {
    setCoachTip(
      state,
      '撤退注意',
      'Unit Defeated — Pull Back Early!',
      `${unit.card.nameEn} is out for ${Math.ceil(unit.respawnTimer)}s. Drag wounded cards into 城内 (bottom zone) to heal fast instead!`,
      'warn'
    );
  }
}

export function stepBattleState(state: BattleState, rawDt: number): void {
  if (state.paused || state.phase === 'finished') return;
  const dt = Math.min(rawDt, 0.05) * state.speedMultiplier;

  // Decay visual effects & cut-in & screen shake even during countdown
  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - dt * 2.8);
  }
  if (state.activeCutIn) {
    state.activeCutIn.age += dt;
    if (state.activeCutIn.age >= state.activeCutIn.duration) {
      state.activeCutIn = null;
    }
  }
  for (let i = state.areaVfxs.length - 1; i >= 0; i--) {
    state.areaVfxs[i].age += dt;
    if (state.areaVfxs[i].age >= state.areaVfxs[i].duration) {
      state.areaVfxs.splice(i, 1);
    }
  }
  for (let i = state.callouts.length - 1; i >= 0; i--) {
    state.callouts[i].age += dt;
    if (state.callouts[i].age >= state.callouts[i].duration) {
      state.callouts.splice(i, 1);
    }
  }
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    state.projectiles[i].progress += dt * 4.5;
    if (state.projectiles[i].progress >= 1) {
      state.projectiles.splice(i, 1);
    }
  }

  // Phase transitions
  if (state.phase === 'scout') {
    state.scoutTimer -= dt;
    if (state.scoutTimer <= 0) {
      startMatchFromScout(state);
    }
    return;
  }

  if (state.phase === 'countdown') {
    state.countdownTimer -= dt;
    if (state.countdownTimer <= 0) {
      state.phase = 'battle';
      state.pendingSfx.push('gong_start');
      state.pendingVoices.push({ kind: 'announcer', clipId: 'start', textJp: '開戦！' });
      pushCallout(state, '開戦!', 'BATTLE START!', 0.5, 0.45, '#fbbf24', 'major');
    }
    return;
  }

  // BATTLE PHASE
  const prevCount = getDisplayCount(state);
  state.elapsedSec += dt;
  state.timeRemainingSec = Math.max(0, state.timeRemainingSec - dt);
  const currCount = getDisplayCount(state);

  if (!state.announcedCount10 && currCount <= 10 && state.maxTimeSec > 30) {
    state.announcedCount10 = true;
    state.pendingVoices.push({ kind: 'announcer', clipId: 'count10', textJp: '残り10カウント！' });
    pushCallout(state, '残り10カウント!', '10 COUNTS LEFT!', 0.5, 0.42, '#f87171', 'major');
  }
  if (!state.announcedCastleDanger && state.player.castleHp <= 25 && state.player.castleHp > 0) {
    state.announcedCastleDanger = true;
    state.pendingSfx.push('castle_siren');
    state.pendingVoices.push({ kind: 'announcer', clipId: 'danger', textJp: '落城危機！自城を守れ！' });
    pushCallout(state, '落城危機!', 'CASTLE CRITICAL!', 0.5, 0.82, '#ef4444', 'major');
  }

  // Record Replay snapshot at ~6Hz (lightweight & smooth playback!)
  state.replaySampleAccum += dt;
  if (state.replaySampleAccum >= 0.16 && state.replayFrames.length < 1800) {
    state.replaySampleAccum = 0;
    state.replayFrames.push({
      elapsedSec: Math.round(state.elapsedSec * 10) / 10,
      count: currCount,
      playerCastleHp: state.player.castleHp,
      enemyCastleHp: state.enemy.castleHp,
      playerMorale: Math.round(state.player.morale * 10) / 10,
      units: state.units.map((u) => ({
        uid: u.uid,
        cardId: u.card.id,
        team: u.team,
        zone: u.zone,
        x: Math.round(u.x * 1000) / 1000,
        y: Math.round(u.y * 1000) / 1000,
        facingAngle: Math.round(u.facingAngle * 100) / 100,
        hpRatio: Math.max(0, Math.min(1, u.hp / u.maxHp)),
        chargeAura: u.chargeAura,
        spearActive: u.spearActive,
        inMelee: u.inMelee,
        siegeProgress: u.siegeProgress,
      })),
    });
  }

  // Record castle history every 3 counts
  if (currCount !== prevCount && (currCount % 3 === 0 || currCount === 0)) {
    state.stats.castleHpHistory.push({
      count: currCount,
      player: Math.round(state.player.castleHp * 10) / 10,
      enemy: Math.round(state.enemy.castleHp * 10) / 10,
    });
  }

  // 1. Morale & passive Style Gauge tick
  tickTeamResources(state, state.player, dt, true);
  tickTeamResources(state, state.enemy, dt, false);

  // 2. Update unit timers, buffs, healing, movement, stealth
  for (const unit of state.units) {
    tickUnitLifecycleAndMovement(state, unit, dt);
  }

  // 3. Detect Melee Clashes (乱戦), Ambush reveals (伏兵), Cavalry Charge (突撃) & Spear Intercept (迎撃)
  resolveInteractionsAndCombat(state, dt);

  // 4. Ranged weapons (Archers + Gunners)
  resolveRangedCombat(state, dt);

  // 5. Castle Sieges (攻城)
  resolveCastleSieges(state, dt);

  // 6. Coach hints & Drill Objectives
  updateCoachHints(state);
  updateDrillProgress(state);

  // 7. Victory check
  checkVictory(state);
}

function tickTeamResources(
  state: BattleState,
  team: TeamRuntimeState,
  dt: number,
  isPlayer: boolean
): void {
  const prevMorale = team.morale;
  team.morale = Math.min(
    team.maxMorale,
    team.morale + MORALE_PER_SEC_BASE * team.moraleRegenMult * dt
  );
  if (prevMorale >= team.maxMorale - 0.05) {
    team.moraleWastedSec += dt;
    if (isPlayer && team.moraleWastedSec > 3.5 && Math.floor(team.moraleWastedSec) % 5 === 0) {
      setCoachTip(
        state,
        '士気溢れ注意!',
        'Morale Capped!',
        'Your Morale bar is full! Press 🔴 計略 (Space) to cast a Stratagem so you don’t waste Morale generation.',
        'warn'
      );
    }
  }
  // Passive style gauge accumulation (~2.2 per sec)
  team.styleGauge = Math.min(300, team.styleGauge + 2.2 * dt);
}

function tickUnitLifecycleAndMovement(
  state: BattleState,
  unit: BattlefieldUnit,
  dt: number
): void {
  if (unit.hitFlashTimer > 0) unit.hitFlashTimer = Math.max(0, unit.hitFlashTimer - dt);
  if (unit.chargeCooldown > 0) unit.chargeCooldown = Math.max(0, unit.chargeCooldown - dt);
  if (unit.interceptSlowTimer > 0) unit.interceptSlowTimer = Math.max(0, unit.interceptSlowTimer - dt);
  if (unit.spearThrustTimer > 0) {
    unit.spearThrustTimer = Math.max(0, unit.spearThrustTimer - dt);
    // Live sweeping Spear Thrust hitbox throughout the full 0.55s thrust window!
    if (unit.zone === 'field' && !unit.inMelee) {
      evaluateSpearThrustHits(state, unit);
    }
  }
  if (unit.spearThrustCooldown > 0) unit.spearThrustCooldown = Math.max(0, unit.spearThrustCooldown - dt);
  if (unit.tankeiCooldown > 0) unit.tankeiCooldown = Math.max(0, unit.tankeiCooldown - dt);
  if (unit.slashTimer > 0) unit.slashTimer = Math.max(0, unit.slashTimer - dt);
  if (unit.slashCooldown > 0) unit.slashCooldown = Math.max(0, unit.slashCooldown - dt);

  // Decay buffs
  for (let i = unit.buffs.length - 1; i >= 0; i--) {
    unit.buffs[i].remainingSec -= dt;
    if (unit.buffs[i].remainingSec <= 0) {
      unit.buffs.splice(i, 1);
    }
  }

  // Dead respawn timer
  if (unit.zone === 'dead') {
    unit.respawnTimer -= dt;
    if (unit.respawnTimer <= 0) {
      unit.zone = 'castle';
      unit.hp = unit.maxHp;
      unit.recoverableHp = unit.maxHp;
      unit.y = unit.team === 'player' ? 0.95 : 0.05;
      unit.targetY = unit.y;
      unit.gunAmmo = 3;
      unit.gunReloadTimer = 0;
      if (unit.team === 'player') {
        pushCallout(state, `${unit.card.nameJp} 復活!`, `${unit.card.nameEn} READY`, unit.x, 0.88, '#34d399');
      }
    }
    return;
  }

  // Inside Castle: rapid heal!
  if (unit.zone === 'castle') {
    healUnit(unit, unit.maxHp * 0.18 * dt);
    unit.gunAmmo = 3;
    unit.gunReloadTimer = 0;
    unit.chargeAura = false;
    unit.chargeDistance = 0;
    return;
  }

  // Deploying animation + Deploy Clash Nudge (出城乱戦)
  if (unit.zone === 'deploying') {
    unit.deployTimer -= dt;
    if (unit.deployTimer <= 0) {
      unit.zone = 'field';
      unit.spearActive = unit.card.unitClass === 'spear';
      // Authentic arcade Castle Rotation trick: deploying onto a sieging enemy nudges their siege gauge!
      for (const e of state.units) {
        if (e.team !== unit.team && e.zone === 'field' && e.siegeZone !== 'none' && dist(unit.x, unit.y, e.x, e.y) < 0.11) {
          e.siegeProgress = Math.max(0, e.siegeProgress - 16);
        }
      }
    }
    return;
  }

  // Spirit (気合) passive red-HP recovery
  if (unit.card.traits.includes('spirit') && unit.hp < unit.recoverableHp) {
    unit.hp = Math.min(unit.recoverableHp, unit.hp + unit.maxHp * 0.04 * dt);
  }

  // Check current Terrain Zones (Forest 森 / River 川)
  unit.inForest = false;
  unit.inRiver = false;
  for (const tz of state.terrains) {
    const normD = Math.hypot((unit.x - tz.x) / tz.rx, (unit.y - tz.y) / tz.ry);
    if (normD <= 1.0) {
      if (tz.kind === 'forest') unit.inForest = true;
      if (tz.kind === 'river') unit.inRiver = true;
    }
  }

  // Movement on field
  const dx = unit.targetX - unit.x;
  const dy = unit.targetY - unit.y;
  const d = Math.hypot(dx, dy);

  const inMeleePenalty = unit.inMelee ? 0.35 : 1.0;
  const speed = CLASS_BASE_SPEED[unit.card.unitClass] * getEffectiveSpeedMult(unit) * inMeleePenalty;
  let movedDist = 0;

  if (d > 0.004) {
    const step = Math.min(d, speed * dt);
    let nx = unit.x + (dx / d) * step;
    let ny = unit.y + (dy / d) * step;

    // Rock / Cliff Terrain obstacle deflection (岩)
    for (const tz of state.terrains) {
      if (tz.kind !== 'rock') continue;
      const rx = tz.rx + 0.025;
      const ry = tz.ry + 0.025;
      const relX = (nx - tz.x) / rx;
      const relY = (ny - tz.y) / ry;
      const rDist = Math.hypot(relX, relY);
      if (rDist < 1.0 && rDist > 0.0001) {
        nx = tz.x + (relX / rDist) * rx;
        ny = tz.y + (relY / rDist) * ry;
        // Rocks break Cavalry straight-line charges
        if (unit.card.unitClass === 'cavalry') {
          unit.chargeDistance = Math.max(0, unit.chargeDistance - dt * 0.45);
        }
      }
    }

    // Fence collision check against enemy fences
    let blockedByFence: FenceObstacle | null = null;
    for (const f of state.fences) {
      if (f.team === unit.team || f.hp <= 0) continue;
      if (Math.abs(nx - f.x) < f.width * 0.55 && Math.abs(ny - f.y) < 0.032) {
        blockedByFence = f;
        break;
      }
    }

    if (blockedByFence) {
      // Attack fence!
      const might = getEffectiveMight(unit, state.elapsedSec);
      blockedByFence.hp -= (14 + might * 2.2) * dt;
      unit.chargeDistance = 0;
      unit.chargeAura = false;
      if (blockedByFence.hp <= 0) {
        pushCallout(state, '柵破壊!', 'FENCE BROKEN', blockedByFence.x, blockedByFence.y, '#f59e0b');
      }
    } else {
      movedDist = Math.hypot(nx - unit.x, ny - unit.y);
      unit.x = clamp(nx, FIELD_MIN_X, FIELD_MAX_X);
      unit.y = clamp(ny, 0.05, 0.95);
    }

    // Smoothly turn facing direction
    unit.facingAngle = Math.atan2(dy, dx);
  }

  // Remove destroyed fences
  state.fences = state.fences.filter((f) => f.hp > 0);

  // Check Retreat into Own Castle (帰城 / 城内ローテ — now works even in melee at castle edge via 0.55s channel!)
  const wantsCastle =
    unit.team === 'player'
      ? unit.targetY >= 0.91 && unit.y >= 0.855
      : unit.targetY <= 0.09 && unit.y <= 0.145;
  if (wantsCastle) {
    const instantRetreat =
      !unit.inMelee && (unit.team === 'player' ? unit.y >= 0.895 : unit.y <= 0.105);
    if (instantRetreat) {
      unit.retreatChannelTimer = 0.6;
    } else {
      unit.retreatChannelTimer += dt;
    }
    if (unit.retreatChannelTimer >= 0.55) {
      unit.retreatChannelTimer = 0;
      unit.zone = 'castle';
      unit.inMelee = false;
      unit.meleeEnemyIds = [];
      unit.y = unit.team === 'player' ? 0.95 : 0.05;
      unit.chargeAura = false;
      unit.chargeDistance = 0;
      unit.siegeZone = 'none';
      unit.siegeProgress = 0;
      if (unit.team === 'player') {
        state.drillRetreatHealCount += 1;
        pushCallout(state, '城内ローテ!', 'CASTLE ROTATE HEAL', unit.x, 0.87, '#34d399');
      }
      return;
    }
  } else {
    unit.retreatChannelTimer = Math.max(0, unit.retreatChannelTimer - dt * 2);
  }

  // Cavalry Charge Aura accumulation (突撃 — slowed by Forest & River terrain!)
  if (unit.card.unitClass === 'cavalry') {
    if (!unit.inMelee && unit.interceptSlowTimer <= 0 && unit.chargeCooldown <= 0 && movedDist > 0.0008) {
      const terrainChargeMult = unit.inForest ? 0.35 : unit.inRiver ? 0.5 : 1.0;
      unit.chargeDistance += movedDist * terrainChargeMult;
      if (!unit.chargeAura && unit.chargeDistance >= 0.155) {
        unit.chargeAura = true;
        if (unit.team === 'player') state.pendingSfx.push('charge_ready');
      }
    } else if (unit.inMelee || movedDist <= 0.0003) {
      unit.chargeDistance = Math.max(0, unit.chargeDistance - dt * 0.25);
      if (unit.chargeDistance < 0.05) unit.chargeAura = false;
    }
  }

  // Spearman passive Spear Aura (槍オーラ)
  if (unit.card.unitClass === 'spear') {
    unit.spearActive = !unit.inMelee && unit.siegeZone === 'none' && !unit.isAmbushHidden;
  } else {
    unit.spearActive = false;
  }

  // Archer Run-and-Shoot state (走射)
  if (unit.card.unitClass === 'archer') {
    if (!unit.inMelee && unit.siegeZone === 'none' && movedDist > 0.0005) {
      unit.bowMoveDuration += dt;
      unit.isRunAndShoot = unit.bowMoveDuration >= 1.15;
    } else {
      unit.bowMoveDuration = 0;
      unit.isRunAndShoot = false;
    }
  }

  // Stealth (忍) visibility check
  if (unit.card.traits.includes('stealth') && !unit.inMelee && unit.siegeZone === 'none') {
    const enemyCastleY = unit.team === 'player' ? ENEMY_CASTLE_Y : PLAYER_CASTLE_Y;
    const nearCastle = Math.abs(unit.y - enemyCastleY) < 0.16;
    let nearEnemy = false;
    for (const other of state.units) {
      if (other.team !== unit.team && other.zone === 'field' && dist(unit.x, unit.y, other.x, other.y) < 0.17) {
        nearEnemy = true;
        break;
      }
    }
    unit.isStealthHidden = !nearCastle && !nearEnemy;
  } else {
    unit.isStealthHidden = false;
  }
}

function resolveInteractionsAndCombat(state: BattleState, dt: number): void {
  const fieldUnits = state.units.filter((u) => u.zone === 'field');

  // Reset melee flags before recomputing
  for (const u of fieldUnits) {
    u.inMelee = false;
    u.meleeEnemyIds = [];
  }

  // 1. Check Spearman Intercept (迎撃) against Charging Cavalry BEFORE melee!
  for (const spear of fieldUnits) {
    if (!spear.spearActive) continue;
    const spearLen = getEffectiveSpearLength(spear);

    for (const cav of fieldUnits) {
      if (cav.team === spear.team || cav.zone !== 'field') continue;
      if (!cav.chargeAura || hasAntiIntercept(cav)) continue;

      const d = dist(spear.x, spear.y, cav.x, cav.y);
      if (d <= spearLen + 0.036) {
        const angleToCav = Math.atan2(cav.y - spear.y, cav.x - spear.x);
        if (angleDiff(spear.facingAngle, angleToCav) <= 0.68) {
          // INTERCEPT (迎撃)!
          const spearMight = getEffectiveMight(spear, state.elapsedSec);
          const cavMight = getEffectiveMight(cav, state.elapsedSec);
          const dmg = Math.max(22, (32 + (spearMight - cavMight) * 2.5) * (0.9 + spear.card.cost * 0.1));

          cav.chargeAura = false;
          cav.chargeDistance = 0;
          cav.chargeCooldown = 2.6;
          cav.interceptSlowTimer = 2.5;
          applyDamage(state, spear, cav, dmg, 'intercept');

          const st = spear.team === 'player' ? state.stats : state.enemyStats;
          st.interceptsLanded += 1;
          const teamState = spear.team === 'player' ? state.player : state.enemy;
          teamState.styleGauge = Math.min(300, teamState.styleGauge + 18 + spear.card.cost * 6);

          state.pendingSfx.push('intercept');
          state.pendingVoices.push({ kind: 'announcer', clipId: 'intercept', textJp: '迎撃！' });
          state.replayMarkers.push({
            elapsedSec: state.elapsedSec,
            count: getDisplayCount(state),
            kind: 'intercept',
            label: `${spear.card.nameJp} 迎撃!`,
            color: '#facc15',
          });
          state.screenShake = Math.max(state.screenShake, 0.72);
          state.areaVfxs.push({
            id: nextId('vfx'),
            kind: 'intercept',
            x: cav.x,
            y: cav.y,
            radius: 0.085,
            color: '#facc15',
            age: 0,
            duration: 0.65,
          });
          pushCallout(
            state,
            '迎撃!',
            'INTERCEPT!',
            cav.x,
            cav.y - 0.05,
            '#facc15',
            'major',
            `${spear.card.nameEn} stopped ${cav.card.nameEn}'s Charge!`
          );

          if (cav.team === 'player') {
            setCoachTip(
              state,
              '迎撃を受けた!',
              'Intercepted by Spears!',
              'Never charge Cavalry straight into a glowing Spear aura! Flank from the side or clash the Spearman with your own frontline first.',
              'warn'
            );
          }
        }
      }
    }
  }

  // 2. Pairwise contact: Ambush Reveal, Cavalry Charge Hit, and Melee Clash (乱戦)
  const MELEE_DIST = 0.048;
  for (let i = 0; i < fieldUnits.length; i++) {
    const a = fieldUnits[i];
    if (a.zone !== 'field') continue;

    for (let j = i + 1; j < fieldUnits.length; j++) {
      const b = fieldUnits[j];
      if (b.zone !== 'field' || a.team === b.team) continue;

      const d = dist(a.x, a.y, b.x, b.y);
      if (d <= MELEE_DIST + 0.012) {
        // Ambush trigger (伏兵)
        if (a.isAmbushHidden) triggerAmbush(state, a, b);
        if (b.isAmbushHidden) triggerAmbush(state, b, a);
        if (a.zone !== 'field' || b.zone !== 'field') continue;

        // Cavalry Charge Hit (突撃)!
        if (a.chargeAura && d <= MELEE_DIST + 0.012) {
          executeCavalryChargeHit(state, a, b);
        }
        if (b.chargeAura && a.zone === 'field' && d <= MELEE_DIST + 0.012) {
          executeCavalryChargeHit(state, b, a);
        }
        if (a.zone !== 'field' || b.zone !== 'field') continue;

        // Melee Clash (乱戦)
        if (d <= MELEE_DIST) {
          a.inMelee = true;
          b.inMelee = true;
          a.meleeEnemyIds.push(b.uid);
          b.meleeEnemyIds.push(a.uid);
          // Cancel gun firing in melee
          a.gunLockTimer = 0;
          a.gunFiringTimer = 0;
          b.gunLockTimer = 0;
          b.gunFiringTimer = 0;

          const aMight = getEffectiveMight(a, state.elapsedSec);
          const bMight = getEffectiveMight(b, state.elapsedSec);
          const aDps = 7.8 * clamp(1 + (aMight - bMight) * 0.14, 0.35, 2.75);
          const bDps = 7.8 * clamp(1 + (bMight - aMight) * 0.14, 0.35, 2.75);

          applyDamage(state, a, b, aDps * dt, 'melee');
          if (b.zone === 'field') {
            applyDamage(state, b, a, bDps * dt, 'melee');
          }
        }
      }
    }
  }
}

function triggerAmbush(state: BattleState, ambusher: BattlefieldUnit, victim: BattlefieldUnit): void {
  ambusher.isAmbushHidden = false;
  const attInt = getEffectiveIntel(ambusher, state.elapsedSec);
  const defInt = getEffectiveIntel(victim, state.elapsedSec);
  const dmg = Math.max(16, 26 + (attInt - defInt) * 6.5);
  applyDamage(state, ambusher, victim, dmg, 'ambush');
  state.pendingSfx.push('ambush');
  state.areaVfxs.push({
    id: nextId('vfx'),
    kind: 'ambush',
    x: victim.x,
    y: victim.y,
    radius: 0.08,
    color: '#c084fc',
    age: 0,
    duration: 0.65,
  });
  pushCallout(
    state,
    '伏兵!',
    'AMBUSH!',
    victim.x,
    victim.y - 0.04,
    '#c084fc',
    'major',
    `${ambusher.card.nameEn} (${attInt} Int vs ${defInt})`
  );
}

function executeCavalryChargeHit(
  state: BattleState,
  cav: BattlefieldUnit,
  victim: BattlefieldUnit
): void {
  const cavMight = getEffectiveMight(cav, state.elapsedSec);
  const vicMight = getEffectiveMight(victim, state.elapsedSec);
  const dmg = Math.max(14, (22 + (cavMight - vicMight) * 2.4) * (0.9 + cav.card.cost * 0.12));

  cav.chargeAura = false;
  cav.chargeDistance = 0;
  cav.chargeCooldown = 1.65;

  // Cancel enemy Gunner volley!
  if (victim.card.unitClass === 'gun' && (victim.gunLockTimer > 0 || victim.gunFiringTimer > 0)) {
    victim.gunLockTimer = 0;
    victim.gunFiringTimer = 0;
    pushCallout(state, '射撃中断!', 'SHOT CANCELLED', victim.x, victim.y - 0.07, '#f97316');
  }

  victim.siegeProgress = Math.max(0, victim.siegeProgress - 22);
  applyDamage(state, cav, victim, dmg, 'charge');

  const st = cav.team === 'player' ? state.stats : state.enemyStats;
  st.chargesLanded += 1;
  const teamState = cav.team === 'player' ? state.player : state.enemy;
  teamState.styleGauge = Math.min(300, teamState.styleGauge + 14 + cav.card.cost * 5);

  state.pendingSfx.push('charge_hit');
  state.screenShake = Math.max(state.screenShake, 0.48);
  state.areaVfxs.push({
    id: nextId('vfx'),
    kind: 'charge_impact',
    x: victim.x,
    y: victim.y,
    radius: 0.075,
    color: '#f97316',
    age: 0,
    duration: 0.5,
  });
  pushCallout(state, '突撃!', 'CHARGE!', victim.x, victim.y - 0.04, '#fb923c', 'major');
}

function resolveRangedCombat(state: BattleState, dt: number): void {
  const fieldUnits = state.units.filter((u) => u.zone === 'field');

  for (const u of fieldUnits) {
    if (u.inMelee || u.siegeZone !== 'none' || u.isAmbushHidden) continue;

    // ARCHER (弓兵)
    if (u.card.unitClass === 'archer') {
      const range = 0.255;
      u.bowFireTimer -= dt;
      if (u.bowFireTimer <= 0) {
        // Prefer visible enemy closest (or sieging own castle)
        let target: BattlefieldUnit | null = null;
        let bestScore = Infinity;
        for (const e of fieldUnits) {
          if (e.team === u.team || e.isAmbushHidden || e.isStealthHidden) continue;
          const d = dist(u.x, u.y, e.x, e.y);
          if (d <= range) {
            const siegePriority = e.siegeZone !== 'none' ? -0.15 : 0;
            if (d + siegePriority < bestScore) {
              bestScore = d + siegePriority;
              target = e;
            }
          }
        }

        if (target) {
          u.bowTargetUid = target.uid;
          u.bowFireTimer = u.isRunAndShoot ? 1.0 : 0.92;
          const attMight = getEffectiveMight(u, state.elapsedSec);
          const defMight = getEffectiveMight(target, state.elapsedSec);
          const base = u.isRunAndShoot ? 7.2 : 6.4;
          const dmg = Math.max(3.5, base + (attMight - defMight) * 0.9);
          applyDamage(state, u, target, dmg, 'arrow');
          target.siegeProgress = Math.max(0, target.siegeProgress - (u.isRunAndShoot ? 9 : 6));
          state.projectiles.push({
            id: nextId('arrow'),
            team: u.team,
            kind: 'arrow',
            x: u.x,
            y: u.y,
            targetX: target.x,
            targetY: target.y,
            progress: 0,
            color: u.isRunAndShoot ? '#fde047' : '#e2e8f0',
          });
          if (u.isRunAndShoot) {
            const st = u.team === 'player' ? state.stats : state.enemyStats;
            st.runAndShootHits += 1;
            const teamState = u.team === 'player' ? state.player : state.enemy;
            teamState.styleGauge = Math.min(300, teamState.styleGauge + 3 + u.card.cost * 1.5);
          }
          state.pendingSfx.push('arrow_hit');
        } else {
          u.bowTargetUid = null;
          u.bowFireTimer = 0.25;
        }
      }
    }

    // GUNNER (鉄砲隊)
    if (u.card.unitClass === 'gun') {
      if (u.gunAmmo <= 0) {
        u.gunReloadTimer += dt;
        if (u.gunReloadTimer >= 3.4) {
          u.gunAmmo = 3;
          u.gunReloadTimer = 0;
        }
      }

      if (u.gunLockTimer > 0) {
        u.gunLockTimer -= dt;
        if (u.gunLockTimer <= 0) {
          u.gunFiringTimer = 0.6;
          u.gunShotIntervalTimer = 0;
          const st = u.team === 'player' ? state.stats : state.enemyStats;
          st.gunVolleysFired += 1;
          pushCallout(state, '射撃!', 'VOLLEY!', u.x, u.y - 0.05, '#fbbf24');
        }
      } else if (u.gunFiringTimer > 0) {
        u.gunFiringTimer -= dt;
        u.gunShotIntervalTimer -= dt;
        if (u.gunShotIntervalTimer <= 0 && u.gunAmmo > 0) {
          u.gunAmmo -= 1;
          u.gunShotIntervalTimer = 0.17;
          fireSingleGunShot(state, u, fieldUnits);
        }
      }
    }
  }
}

function fireSingleGunShot(
  state: BattleState,
  gunner: BattlefieldUnit,
  fieldUnits: BattlefieldUnit[]
): void {
  const range = 0.275;
  const piercing = hasPiercingShots(gunner);

  const candidates = fieldUnits
    .filter((e) => {
      if (e.team === gunner.team || e.zone !== 'field' || e.isAmbushHidden || e.isStealthHidden) {
        return false;
      }
      const d = dist(gunner.x, gunner.y, e.x, e.y);
      if (d > range) return false;
      const ang = Math.atan2(e.y - gunner.y, e.x - gunner.x);
      return angleDiff(gunner.gunAimAngle, ang) <= 0.65;
    })
    .sort((a, b) => dist(gunner.x, gunner.y, a.x, a.y) - dist(gunner.x, gunner.y, b.x, b.y));

  state.pendingSfx.push('gun_volley');

  if (candidates.length === 0) {
    // Fire visual muzzle shot forward even if target dodged
    state.projectiles.push({
      id: nextId('bullet'),
      team: gunner.team,
      kind: 'bullet',
      x: gunner.x,
      y: gunner.y,
      targetX: gunner.x + Math.cos(gunner.gunAimAngle) * range,
      targetY: gunner.y + Math.sin(gunner.gunAimAngle) * range,
      progress: 0,
      color: piercing ? '#38bdf8' : '#fbbf24',
    });
    return;
  }

  const hits = piercing ? candidates.slice(0, 3) : [candidates[0]];
  const attMight = getEffectiveMight(gunner, state.elapsedSec);
  const teamState = gunner.team === 'player' ? state.player : state.enemy;

  for (const target of hits) {
    const defMight = getEffectiveMight(target, state.elapsedSec);
    const dmg = Math.max(6, (9.5 + (attMight - defMight) * 1.15) * (0.9 + gunner.card.cost * 0.1));
    applyDamage(state, gunner, target, dmg, 'bullet');
    target.siegeProgress = Math.max(0, target.siegeProgress - 11);
    teamState.styleGauge = Math.min(300, teamState.styleGauge + 3.5 + gunner.card.cost * 1.8);

    state.projectiles.push({
      id: nextId('bullet'),
      team: gunner.team,
      kind: 'bullet',
      x: gunner.x,
      y: gunner.y,
      targetX: target.x,
      targetY: target.y,
      progress: 0,
      color: piercing ? '#38bdf8' : '#fbbf24',
    });
  }
}

function resolveCastleSieges(state: BattleState, dt: number): void {
  for (const u of state.units) {
    if (u.zone !== 'field') {
      u.siegeZone = 'none';
      u.siegeProgress = 0;
      continue;
    }

    const atEnemyCastle =
      u.team === 'player' ? u.y <= ENEMY_CASTLE_Y + 0.025 : u.y >= PLAYER_CASTLE_Y - 0.025;

    if (!atEnemyCastle) {
      u.siegeZone = 'none';
      u.siegeProgress = Math.max(0, u.siegeProgress - 35 * dt);
      continue;
    }

    // Reveal ambush/stealth at enemy wall
    u.isAmbushHidden = false;
    u.isStealthHidden = false;
    u.siegeZone = u.x >= GATE_MIN_X && u.x <= GATE_MAX_X ? 'gate' : u.x < GATE_MIN_X ? 'wall_left' : 'wall_right';

    // Melee clash pauses siege progress!
    if (u.inMelee) continue;

    // Authentic rule: Intelligence (知力) increases Siege Speed!
    const intel = getEffectiveIntel(u, state.elapsedSec);
    const siegeSpeed = 14.5 + intel * 1.25; // ~21-28%/sec -> ~3.6-4.8s per hit
    u.siegeProgress += siegeSpeed * dt;

    if (u.team === 'enemy' && u.siegeZone === 'gate' && u.siegeProgress > 45) {
      setCoachTip(
        state,
        '城門攻城注意!',
        'Defend Your Gate!',
        `${u.card.nameEn} is sieging your Center Gate (1.6× damage)! Clash them in melee or pepper them with arrows/gunfire to stop it!`,
        'warn'
      );
    }

    if (u.siegeProgress >= 100) {
      u.siegeProgress = 0;
      const classBase = CLASS_BASE_SIEGE[u.card.unitClass];
      const costFactor = 0.55 + u.card.cost * 0.28;
      const zoneMult = u.siegeZone === 'gate' ? 1.6 : 1.0;
      const siegeDamage =
        Math.round(classBase * costFactor * zoneMult * getEffectiveSiegeMult(u) * 10) / 10;

      const enemyTeam = u.team === 'player' ? state.enemy : state.player;
      const myTeam = u.team === 'player' ? state.player : state.enemy;
      const myStats = u.team === 'player' ? state.stats : state.enemyStats;

      enemyTeam.castleHp = Math.max(0, Math.round((enemyTeam.castleHp - siegeDamage) * 10) / 10);
      myStats.siegesLanded += 1;
      if (u.siegeZone === 'gate') myStats.gateSiegesLanded += 1;
      myStats.siegeDamageDealt += siegeDamage;

      // Both sides gain Style Gauge on castle damage (authentic comeback mechanic!)
      myTeam.styleGauge = Math.min(300, myTeam.styleGauge + 16);
      enemyTeam.styleGauge = Math.min(300, enemyTeam.styleGauge + 26);

      state.pendingSfx.push('siege_hit');
      state.pendingVoices.push({
        kind: 'announcer',
        clipId: u.siegeZone === 'gate' ? 'gate_siege' : 'siege',
        textJp: u.siegeZone === 'gate' ? '城門攻城！' : '攻城成功！',
      });
      state.replayMarkers.push({
        elapsedSec: state.elapsedSec,
        count: getDisplayCount(state),
        kind: 'siege',
        label: `${u.card.nameJp} -${siegeDamage.toFixed(1)}%`,
        color: u.team === 'player' ? '#fbbf24' : '#ef4444',
      });
      state.screenShake = Math.max(state.screenShake, u.siegeZone === 'gate' ? 0.92 : 0.52);
      state.areaVfxs.push({
        id: nextId('siege'),
        kind: 'siege_hit',
        x: u.x,
        y: u.team === 'player' ? ENEMY_CASTLE_Y : PLAYER_CASTLE_Y,
        radius: u.siegeZone === 'gate' ? 0.14 : 0.095,
        color: u.team === 'player' ? '#fbbf24' : '#ef4444',
        age: 0,
        duration: 0.75,
      });

      pushCallout(
        state,
        u.siegeZone === 'gate' ? `城門攻城! -${siegeDamage.toFixed(1)}%` : `城壁攻城! -${siegeDamage.toFixed(1)}%`,
        u.siegeZone === 'gate' ? `GATE SIEGE -${siegeDamage.toFixed(1)}%` : `WALL SIEGE -${siegeDamage.toFixed(1)}%`,
        u.x,
        u.team === 'player' ? 0.16 : 0.84,
        u.team === 'player' ? '#fbbf24' : '#ef4444',
        'major'
      );
    }
  }
}

function updateCoachHints(state: BattleState): void {
  if (state.drillId) return;
  // Alert player if Style Tier is ready and unused for a while
  const nextTier = state.player.styleTierUsed + 1;
  if (nextTier <= 3 && state.player.styleGauge >= nextTier * 100 + 25) {
    setCoachTip(
      state,
      `流派・${nextTier === 1 ? '壱' : nextTier === 2 ? '弐' : '参'}之型 発動可能!`,
      `Style Tier ${nextTier} Ready!`,
      `Press 🟣 流派 (R) to unleash your Tier ${nextTier} Style boost during the next clash.`,
      'good'
    );
  }
}

function updateDrillProgress(state: BattleState): void {
  if (!state.drillId) return;
  const drill = getDrillById(state.drillId);
  if (!drill) return;

  let allDone = true;
  for (let i = 0; i < drill.objectives.length; i++) {
    const def = drill.objectives[i];
    const obj = state.drillObjectives[i];
    if (!obj) continue;

    switch (def.metric) {
      case 'deploy':
        obj.current = state.drillDeployCount;
        break;
      case 'retreat_heal':
        obj.current = state.drillRetreatHealCount;
        break;
      case 'charge':
        obj.current = state.stats.chargesLanded;
        break;
      case 'intercept':
        obj.current = state.stats.interceptsLanded;
        break;
      case 'spear_thrust':
        obj.current = state.stats.spearThrustsLanded;
        break;
      case 'slash':
        obj.current = state.stats.slashesLanded;
        break;
      case 'gun_volley':
        obj.current = state.stats.gunVolleysFired;
        break;
      case 'run_and_shoot':
        obj.current = state.stats.runAndShootHits;
        break;
      case 'lock_unit':
        obj.current = state.drillLockCount;
        break;
      case 'cast_stratagem':
        obj.current = state.stats.stratagemsCast;
        break;
      case 'siege_hit':
        obj.current = state.stats.siegesLanded;
        break;
      case 'activate_style':
        obj.current = state.stats.stylesActivated;
        break;
      case 'activate_artifact':
        obj.current = state.stats.artifactActivated ? 1 : 0;
        break;
      case 'cast_tankei':
        obj.current = state.drillTankeiCount;
        break;
      case 'win_skirmish':
        obj.current = state.winner === 'player' ? 1 : 0;
        break;
    }

    if (obj.current < obj.target) {
      allDone = false;
    }
  }

  // Drills 1–5 complete immediately once all objectives are cleared!
  if (allDone && drill.id !== 'drill_6_mock_skirmish' && !state.drillCompleted) {
    state.drillCompleted = true;
    state.phase = 'finished';
    state.winner = 'player';
    state.winReasonJp = '訓練達成！';
    state.winReasonEn = 'DRILL MASTERED!';
    state.pendingSfx.push('gong_end');
  }
}

function checkVictory(state: BattleState): void {
  if (state.phase === 'finished') return;

  if (state.enemy.castleHp <= 0) {
    state.phase = 'finished';
    state.winner = 'player';
    state.winReasonJp = '落城勝利！';
    state.winReasonEn = 'ENEMY CASTLE DESTROYED!';
    state.pendingSfx.push('gong_end');
    state.pendingVoices.push({ kind: 'announcer', clipId: 'victory', textJp: '落城！貴軍の勝利！' });
  } else if (state.player.castleHp <= 0) {
    state.phase = 'finished';
    state.winner = 'enemy';
    state.winReasonJp = '落城敗北…';
    state.winReasonEn = 'YOUR CASTLE FELL';
    state.pendingSfx.push('gong_end');
    state.pendingVoices.push({ kind: 'announcer', clipId: 'defeat', textJp: '落城…敗北です' });
  } else if (state.timeRemainingSec <= 0) {
    state.phase = 'finished';
    state.pendingSfx.push('gong_end');
    if (state.player.castleHp > state.enemy.castleHp) {
      state.winner = 'player';
      state.winReasonJp = '判定勝利！';
      state.winReasonEn = 'VICTORY BY CASTLE GAUGE!';
      state.pendingVoices.push({ kind: 'announcer', clipId: 'timeup_win', textJp: '試合終了！勝利！' });
    } else if (state.enemy.castleHp > state.player.castleHp) {
      state.winner = 'enemy';
      state.winReasonJp = '判定敗北…';
      state.winReasonEn = 'DEFEAT BY CASTLE GAUGE';
      state.pendingVoices.push({ kind: 'announcer', clipId: 'defeat', textJp: '試合終了…敗北' });
    } else {
      state.winner = 'draw';
      state.winReasonJp = '引き分け';
      state.winReasonEn = 'DRAW MATCH';
    }
  }

  if (state.phase === 'finished' && state.drillId === 'drill_6_mock_skirmish') {
    updateDrillProgress(state);
    if (state.winner === 'player') state.drillCompleted = true;
  }
}
