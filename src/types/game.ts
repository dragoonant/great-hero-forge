import { TerrainZone } from '../data/mapsAndCampaigns';

export type FactionId = 'ao' | 'hi' | 'heki' | 'gen' | 'shi' | 'ko';

export type UnitClass = 'cavalry' | 'spear' | 'sword' | 'archer' | 'gun';

export type TraitId =
  | 'ambush'    // 伏兵
  | 'fence'     // 防柵
  | 'uplift'    // 昂揚
  | 'revive'    // 復活
  | 'spirit'    // 気合
  | 'stealth'   // 忍
  | 'vanguard'; // 先陣

export type StratagemCategory =
  | 'command'   // 号令 (Team buff in aura)
  | 'enhance'   // 強化 (Self super-buff)
  | 'damage'    // ダメージ計略 (Fire/Lightning/Water AoE scaled by Int diff)
  | 'debuff'    // 妨害 (Slow/Might down in area)
  | 'heal'      // 回復 (Restore HP to allies)
  | 'siege';    // 攻城強化 (Massive siege buff)

export type StratagemTargetShape = 'self' | 'circle' | 'cone' | 'faction_circle' | 'global';

export interface StratagemDef {
  id: string;
  nameJp: string;
  nameEn: string;
  moraleCost: number;
  category: StratagemCategory;
  targetShape: StratagemTargetShape;
  range: number; // normalized battlefield units (0..1 width)
  durationSec: number; // base duration (scales with Int)
  mightDelta?: number;
  speedMult?: number;
  siegeMult?: number;
  healPercent?: number;
  baseDamage?: number; // for damage stratagems (scales with Int diff)
  spearLengthMult?: number;
  slashRadiusMult?: number;
  antiIntercept?: boolean;
  piercingShots?: boolean;
  factionOnly?: boolean;
  descriptionEn: string;
  descriptionJp: string;
}

export interface WarlordCard {
  id: string;
  nameJp: string;
  nameEn: string;
  titleJp: string;
  titleEn: string;
  eraJp: string;
  eraEn: string;
  faction: FactionId;
  unitClass: UnitClass;
  cost: 1.0 | 1.5 | 2.0 | 2.5 | 3.0 | 3.5;
  might: number; // 武力
  intel: number; // 知力
  traits: TraitId[];
  stratagem: StratagemDef;
  emblemKanji: string; // Large brush emblem on card/token
  accentColor: string;
}

export type StyleId = 'unit' | 'morale' | 'castle' | 'class';

export interface StyleTierDef {
  tier: 1 | 2 | 3;
  nameJp: string;
  nameEn: string;
  gaugeCost: number; // 100 / 200 / 300
  descriptionEn: string;
  descriptionJp: string;
}

export interface StyleDef {
  id: StyleId;
  nameJp: string;
  nameEn: string;
  color: string;
  summaryEn: string;
  tiers: [StyleTierDef, StyleTierDef, StyleTierDef];
}

export interface ArtifactDef {
  id: string;
  nameJp: string;
  nameEn: string;
  categoryJp: string;
  categoryEn: string;
  color: string;
  durationSec: number;
  effectType: 'might_speed' | 'heal_revive' | 'mega_siege' | 'fortress_guard' | 'morale_intel' | 'enemy_slow';
  descriptionEn: string;
  descriptionJp: string;
}

export type AIDifficulty = 'novice' | 'ashigaru' | 'samurai' | 'warlord';

export type LanguageMode = 'bilingual' | 'jp' | 'en';

export type LayoutMode = 'auto' | 'vertical' | 'horizontal';

export type TeamSide = 'player' | 'enemy';

export interface DeckConfig {
  id: string;
  nameJp: string;
  nameEn: string;
  cardIds: string[];
  artifactId: string;
  preferredStyle: StyleId;
  descriptionEn?: string;
}

export interface ActiveBuff {
  id: string;
  sourceNameJp: string;
  sourceNameEn: string;
  remainingSec: number;
  mightDelta: number;
  intelDelta: number;
  speedMult: number;
  siegeMult: number;
  spearLengthMult: number;
  slashRadiusMult: number;
  antiIntercept: boolean;
  piercingShots: boolean;
  isDebuff?: boolean;
}

export type UnitZone = 'castle' | 'deploying' | 'field' | 'retreating' | 'dead';

export interface BattlefieldUnit {
  uid: string;
  card: WarlordCard;
  team: TeamSide;
  zone: UnitZone;

  // Normalized battlefield coordinates: x in [0.05..0.95], y in [0.0..1.0]
  // Player castle is at y = 1.0, Enemy castle is at y = 0.0
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facingAngle: number; // radians, -PI/2 is up (toward enemy castle)

  hp: number;
  maxHp: number;
  recoverableHp: number; // for 気合 (Spirit) trait

  // Timers
  deployTimer: number;
  respawnTimer: number;
  maxRespawnTimer: number;

  // Combat states
  inMelee: boolean;
  meleeEnemyIds: string[];
  siegeZone: 'none' | 'wall_left' | 'gate' | 'wall_right';
  siegeProgress: number; // 0..100

  // Traits runtime
  isAmbushHidden: boolean;
  isStealthHidden: boolean;

  // Class Action States
  // Cavalry Charge (突撃)
  chargeDistance: number;
  chargeAura: boolean;
  chargeCooldown: number;
  interceptSlowTimer: number;

  // Spearman Aura & Thrust (槍撃 — live sweeping hitbox!)
  spearActive: boolean;
  spearThrustTimer: number;
  spearThrustCooldown: number;
  spearThrustAngle: number;
  spearThrustHitUids: string[];

  // Short Stratagem (短計) & Castle Rotation (城内ローテ) & Terrain state
  tankeiCooldown: number;
  retreatChannelTimer: number;
  inForest: boolean;
  inRiver: boolean;

  // Swordsman Slash (斬撃)
  slashTimer: number;
  slashCooldown: number;
  slashAngle: number;

  // Archer Volley & Run-and-Shoot (走射)
  bowMoveDuration: number;
  isRunAndShoot: boolean;
  bowFireTimer: number;
  bowTargetUid: string | null;

  // Gunner Shoot & Reload (射撃)
  gunAmmo: number; // 0..3
  gunReloadTimer: number;
  gunLockTimer: number;
  gunFiringTimer: number;
  gunAimAngle: number;
  gunShotIntervalTimer: number;

  // Active buffs / debuffs
  buffs: ActiveBuff[];

  // Visual helpers
  hitFlashTimer: number;
  lastActionLabel?: string;
}

export interface FenceObstacle {
  id: string;
  team: TeamSide;
  x: number;
  y: number;
  width: number;
  hp: number;
  maxHp: number;
}

export interface ProjectileVfx {
  id: string;
  team: TeamSide;
  kind: 'arrow' | 'bullet' | 'fireball' | 'lightning';
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number; // 0..1
  color: string;
}

export interface AreaVfx {
  id: string;
  kind: 'slash' | 'spear_thrust' | 'charge_impact' | 'intercept' | 'stratagem' | 'siege_hit' | 'ambush' | 'damage_spell';
  x: number;
  y: number;
  radius: number;
  angle?: number;
  color: string;
  age: number;
  duration: number;
}

export interface CalloutEvent {
  id: string;
  textJp: string;
  textEn: string;
  subtextEn?: string;
  x: number;
  y: number;
  color: string;
  age: number;
  duration: number;
  team?: TeamSide;
  priority?: 'normal' | 'major';
}

export interface CoachTip {
  id: string;
  titleJp: string;
  titleEn: string;
  bodyEn: string;
  severity: 'info' | 'warn' | 'good';
  timestampSec: number;
}

export interface TeamRuntimeState {
  castleHp: number; // 0..100
  morale: number;
  maxMorale: number;
  moraleRegenMult: number;
  moraleSpent: number;
  moraleWastedSec: number;

  styleId: StyleId;
  styleGauge: number; // 0..300
  styleTierUsed: 0 | 1 | 2 | 3;

  artifactId: string;
  artifactUsed: boolean;
  artifactReadyCount: number; // becomes ready at or below this count (99 = immediate)

  activeUnitUid: string | null;
  lockedUnitUid: string | null;
}

export interface MatchStats {
  chargesLanded: number;
  interceptsLanded: number;
  spearThrustsLanded: number;
  slashesLanded: number;
  gunVolleysFired: number;
  runAndShootHits: number;
  siegesLanded: number;
  gateSiegesLanded: number;
  stratagemsCast: number;
  stylesActivated: number;
  artifactActivated: boolean;
  unitsLost: number;
  enemyUnitsDefeated: number;
  damageDealt: number;
  siegeDamageDealt: number;
  castleHpHistory: Array<{ count: number; player: number; enemy: number }>;
}

export type MatchPhase = 'scout' | 'countdown' | 'battle' | 'finished';

export interface DrillObjective {
  id: string;
  labelJp: string;
  labelEn: string;
  current: number;
  target: number;
}

export interface DrillDef {
  id: string;
  number: number;
  titleJp: string;
  titleEn: string;
  subtitleEn: string;
  focusClass?: UnitClass;
  playerDeckIds: string[];
  enemyDeckIds: string[];
  playerStyle: StyleId;
  playerArtifact: string;
  startingCount: number;
  startingMorale: number;
  startingStyleGauge?: number;
  aiMode: 'passive_dummy' | 'charging_cavalry' | 'sieging_enemy' | 'skirmish_novice';
  tips: Array<{ jp: string; en: string }>;
  objectives: Array<{
    id: string;
    metric:
      | 'deploy'
      | 'retreat_heal'
      | 'charge'
      | 'intercept'
      | 'spear_thrust'
      | 'slash'
      | 'gun_volley'
      | 'run_and_shoot'
      | 'lock_unit'
      | 'cast_stratagem'
      | 'siege_hit'
      | 'activate_style'
      | 'activate_artifact'
      | 'cast_tankei'
      | 'win_skirmish';
    labelJp: string;
    labelEn: string;
    target: number;
  }>;
}

export interface CutInEvent {
  id: string;
  kind: 'stratagem' | 'style' | 'artifact';
  team: TeamSide;
  faction?: FactionId;
  unitClass?: UnitClass;
  emblemKanji: string;
  artPath?: string;
  actorNameJp: string;
  actorNameEn: string;
  titleJp: string;
  titleEn: string;
  quoteJp: string;
  quoteEn: string;
  effectEn: string;
  color: string;
  bgColor: string;
  age: number;
  duration: number;
}

export interface ReplayUnitSnap {
  uid: string;
  cardId: string;
  team: TeamSide;
  zone: UnitZone;
  x: number;
  y: number;
  facingAngle: number;
  hpRatio: number;
  chargeAura: boolean;
  spearActive: boolean;
  inMelee: boolean;
  siegeProgress: number;
}

export interface ReplayFrame {
  elapsedSec: number;
  count: number;
  playerCastleHp: number;
  enemyCastleHp: number;
  playerMorale: number;
  units: ReplayUnitSnap[];
}

export interface ReplayMarker {
  elapsedSec: number;
  count: number;
  kind: 'stratagem' | 'intercept' | 'siege' | 'style' | 'artifact';
  label: string;
  color: string;
}

export type AnnouncerClipId =
  | 'start'
  | 'intercept'
  | 'charge'
  | 'gate_siege'
  | 'siege'
  | 'count10'
  | 'danger'
  | 'victory'
  | 'defeat'
  | 'timeup_win';

export type VoiceEvent =
  | { kind: 'announcer'; clipId: AnnouncerClipId; textJp: string }
  | { kind: 'quote'; cardId: string; textJp: string; isEnemy?: boolean };

export interface BattleState {
  phase: MatchPhase;
  scoutTimer: number; // 15s pre-battle
  countdownTimer: number; // 3s 開戦 countdown
  timeRemainingSec: number; // starts at 99 * 2.4 = 237.6s (or drill duration)
  maxTimeSec: number;
  elapsedSec: number;
  paused: boolean;
  speedMultiplier: 1 | 1.5;

  player: TeamRuntimeState;
  enemy: TeamRuntimeState;

  mapId: string;
  terrains: TerrainZone[];
  chapterId: string | null;

  units: BattlefieldUnit[];
  fences: FenceObstacle[];
  projectiles: ProjectileVfx[];
  areaVfxs: AreaVfx[];
  callouts: CalloutEvent[];
  activeCutIn: CutInEvent | null;
  screenShake: number; // 0..1 intensity decaying rapidly
  coachTip: CoachTip | null;

  winner: 'player' | 'enemy' | 'draw' | null;
  winReasonJp: string;
  winReasonEn: string;

  stats: MatchStats;
  enemyStats: MatchStats;

  // Drill mode metadata
  drillId: string | null;
  drillObjectives: DrillObjective[];
  drillCompleted: boolean;
  drillDeployCount: number;
  drillRetreatHealCount: number;
  drillLockCount: number;
  drillTankeiCount: number;

  // Replay recording
  replayFrames: ReplayFrame[];
  replayMarkers: ReplayMarker[];
  replaySampleAccum: number;
  announcedCount10: boolean;
  announcedCastleDanger: boolean;

  // Pending SFX & Japanese Voice events consumed each tick
  pendingSfx: SfxEvent[];
  pendingVoices: VoiceEvent[];
}

export type SfxEvent =
  | 'gong_start'
  | 'gong_end'
  | 'charge_ready'
  | 'charge_hit'
  | 'intercept'
  | 'spear_thrust'
  | 'slash'
  | 'gun_volley'
  | 'arrow_hit'
  | 'stratagem'
  | 'style'
  | 'artifact'
  | 'siege_hit'
  | 'unit_defeat'
  | 'ambush'
  | 'tankei'
  | 'castle_siren'
  | 'button_click';
