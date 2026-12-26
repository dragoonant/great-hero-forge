import { getDrillById } from '../data/drills';
import {
  activateArtifact,
  activateStratagem,
  activateStyle,
  ENEMY_CASTLE_Y,
  getDisplayCount,
  PLAYER_CASTLE_Y,
  setUnitTarget,
  triggerGunVolley,
  triggerSpearThrust,
  triggerSwordSlash,
} from '../engine/battleEngine';
import { AIDifficulty, BattlefieldUnit, BattleState } from '../types/game';

interface AiConfig {
  thinkIntervalSec: number;
  retreatHpRatio: number;
  interceptCavalry: boolean;
  useClassMicro: boolean;
  useCombos: boolean;
  splitSiege: boolean;
}

const DIFFICULTY_CONFIG: Record<AIDifficulty, AiConfig> = {
  novice: {
    thinkIntervalSec: 1.35,
    retreatHpRatio: 0.0,
    interceptCavalry: false,
    useClassMicro: false,
    useCombos: false,
    splitSiege: false,
  },
  ashigaru: {
    thinkIntervalSec: 0.8,
    retreatHpRatio: 0.24,
    interceptCavalry: false,
    useClassMicro: true,
    useCombos: false,
    splitSiege: false,
  },
  samurai: {
    thinkIntervalSec: 0.42,
    retreatHpRatio: 0.3,
    interceptCavalry: true,
    useClassMicro: true,
    useCombos: true,
    splitSiege: false,
  },
  warlord: {
    thinkIntervalSec: 0.22,
    retreatHpRatio: 0.34,
    interceptCavalry: true,
    useClassMicro: true,
    useCombos: true,
    splitSiege: true,
  },
};

export class TacticalAI {
  private thinkAccum = 0;
  private cavPatrolFlip = false;

  public reset(): void {
    this.thinkAccum = 0;
    this.cavPatrolFlip = false;
  }

  public update(state: BattleState, dt: number, difficulty: AIDifficulty): void {
    if (state.phase !== 'battle' || state.paused) return;

    // Handle specialized Dojo Drill AI scripts
    if (state.drillId) {
      const drill = getDrillById(state.drillId);
      if (drill && drill.aiMode !== 'skirmish_novice') {
        this.thinkAccum += dt;
        if (this.thinkAccum < 0.4) return;
        this.thinkAccum = 0;
        this.runDrillAi(state, drill.aiMode);
        return;
      }
      // Drill 6 uses Novice full AI
      difficulty = 'novice';
    }

    const cfg = DIFFICULTY_CONFIG[difficulty];
    this.thinkAccum += dt;
    if (this.thinkAccum < cfg.thinkIntervalSec) return;
    this.thinkAccum = 0;

    const myUnits = state.units.filter((u) => u.team === 'enemy');
    const playerUnits = state.units.filter(
      (u) => u.team === 'player' && u.zone === 'field' && !u.isAmbushHidden && !u.isStealthHidden
    );

    // 1. Deploy any healed units sitting in enemy castle
    for (const u of myUnits) {
      if (u.zone === 'castle' && u.hp >= u.maxHp * 0.85) {
        setUnitTarget(state, u.uid, u.x, 0.26, false);
      }
    }

    const activeMine = myUnits.filter((u) => u.zone === 'field');
    if (activeMine.length === 0) return;

    // Detect player threats near enemy castle
    const castleThreats = playerUnits.filter((p) => p.y < 0.36);
    const chargingPlayerCav = playerUnits.find((p) => p.card.unitClass === 'cavalry' && p.chargeAura);

    // 2. Unit-by-unit tactical positioning & class micro
    for (let idx = 0; idx < activeMine.length; idx++) {
      const u = activeMine[idx];

      // Retreat wounded units back into castle (Ashigaru+)
      if (cfg.retreatHpRatio > 0 && u.hp / u.maxHp < cfg.retreatHpRatio && !u.inMelee) {
        setUnitTarget(state, u.uid, u.x, 0.04, false);
        continue;
      }

      // Samurai/Warlord Spearman intercepts charging player Cavalry!
      if (cfg.interceptCavalry && u.card.unitClass === 'spear' && chargingPlayerCav) {
        const dCav = Math.hypot(u.x - chargingPlayerCav.x, u.y - chargingPlayerCav.y);
        if (dCav < 0.34) {
          const interceptX = chargingPlayerCav.x * 0.7 + u.x * 0.3;
          const interceptY = Math.max(0.16, chargingPlayerCav.y - 0.06);
          setUnitTarget(state, u.uid, interceptX, interceptY, false);
          if (cfg.useClassMicro && dCav < 0.14) {
            const ang = Math.atan2(chargingPlayerCav.y - u.y, chargingPlayerCav.x - u.x);
            triggerSpearThrust(state, u.uid, ang);
          }
          continue;
        }
      }

      // Castle Defense priority
      if (castleThreats.length > 0 && (u.y < 0.55 || castleThreats.some((t) => t.siegeZone !== 'none'))) {
        const target = castleThreats.sort((a, b) => a.y - b.y)[0];
        if (u.card.unitClass === 'archer' || u.card.unitClass === 'gun') {
          setUnitTarget(state, u.uid, target.x, Math.max(0.12, target.y - 0.16), false);
        } else {
          setUnitTarget(state, u.uid, target.x, target.y, false);
        }
        this.tryClassMicro(state, u, target, cfg);
        continue;
      }

      // Offensive / Skirmish behavior by class
      const nearestPlayer = findNearest(u, playerUnits);
      const canPushHard =
        activeMine.length >= playerUnits.length ||
        u.buffs.some((b) => !b.isDebuff && b.mightDelta >= 3) ||
        getDisplayCount(state) < 20;

      if (u.card.unitClass === 'cavalry') {
        if (nearestPlayer) {
          const d = Math.hypot(nearestPlayer.x - u.x, nearestPlayer.y - u.y);
          // Avoid charging headfirst into a player Spearman on Samurai/Warlord
          const riskySpear =
            cfg.interceptCavalry &&
            nearestPlayer.card.unitClass === 'spear' &&
            nearestPlayer.spearActive;

          if (riskySpear) {
            // Flank wide around the spearman!
            const flankX = u.x < 0.5 ? Math.min(0.88, nearestPlayer.x + 0.24) : Math.max(0.12, nearestPlayer.x - 0.24);
            setUnitTarget(state, u.uid, flankX, Math.min(0.82, nearestPlayer.y + 0.08), false);
          } else if (u.chargeAura) {
            setUnitTarget(state, u.uid, nearestPlayer.x, nearestPlayer.y, false);
          } else if (d < 0.18) {
            // Pull back briefly to build charge distance
            setUnitTarget(state, u.uid, u.x, Math.max(0.18, u.y - 0.2), false);
          } else {
            setUnitTarget(state, u.uid, nearestPlayer.x, nearestPlayer.y, false);
          }
        } else {
          setUnitTarget(state, u.uid, idx % 2 === 0 ? 0.25 : 0.75, PLAYER_CASTLE_Y - 0.01, false);
        }
      } else if (u.card.unitClass === 'archer' || u.card.unitClass === 'gun') {
        if (nearestPlayer) {
          const d = Math.hypot(nearestPlayer.x - u.x, nearestPlayer.y - u.y);
          if (d < 0.15) {
            // Kite backward to avoid melee lock
            setUnitTarget(state, u.uid, u.x, Math.max(0.15, u.y - 0.12), false);
          } else if (d > 0.25) {
            setUnitTarget(state, u.uid, nearestPlayer.x, Math.min(0.78, nearestPlayer.y - 0.18), false);
          } else if (u.card.unitClass === 'archer' && cfg.useClassMicro) {
            // Strafe slightly to trigger Run-and-Shoot (走射)
            const strafeX = u.x + (idx % 2 === 0 ? 0.08 : -0.08);
            setUnitTarget(state, u.uid, strafeX, u.y, false);
          }
          this.tryClassMicro(state, u, nearestPlayer, cfg);
        } else {
          setUnitTarget(state, u.uid, u.x, PLAYER_CASTLE_Y - 0.01, false);
        }
      } else {
        // Spearman & Swordsman frontline march / siege
        if (canPushHard || !nearestPlayer) {
          const siegeX = cfg.splitSiege
            ? idx === 0
              ? 0.5
              : idx % 2 === 1
              ? 0.22
              : 0.78
            : 0.45 + (idx % 3) * 0.05;
          setUnitTarget(state, u.uid, siegeX, PLAYER_CASTLE_Y - 0.01, false);
        } else {
          setUnitTarget(state, u.uid, nearestPlayer.x, Math.min(0.84, nearestPlayer.y - 0.02), false);
        }
        if (nearestPlayer) {
          this.tryClassMicro(state, u, nearestPlayer, cfg);
        }
      }
    }

    // 3. Stratagem, Style & Artifact Decision Making
    this.decideAbilities(state, activeMine, playerUnits, cfg);
  }

  private tryClassMicro(
    state: BattleState,
    u: BattlefieldUnit,
    target: BattlefieldUnit,
    cfg: AiConfig
  ): void {
    if (!cfg.useClassMicro) return;
    const d = Math.hypot(target.x - u.x, target.y - u.y);
    const ang = Math.atan2(target.y - u.y, target.x - u.x);

    if (u.card.unitClass === 'spear' && d <= 0.145 && !u.inMelee) {
      triggerSpearThrust(state, u.uid, ang);
    } else if (u.card.unitClass === 'sword' && d <= 0.115) {
      triggerSwordSlash(state, u.uid, ang);
    } else if (u.card.unitClass === 'gun' && d <= 0.27 && u.gunAmmo > 0 && !u.inMelee) {
      triggerGunVolley(state, u.uid, ang);
    }
  }

  private decideAbilities(
    state: BattleState,
    activeMine: BattlefieldUnit[],
    playerUnits: BattlefieldUnit[],
    cfg: AiConfig
  ): void {
    const enemy = state.enemy;

    // Style activation (Ashigaru+)
    const nextStyleTier = enemy.styleTierUsed + 1;
    if (nextStyleTier <= 3 && enemy.styleGauge >= nextStyleTier * 100) {
      const waitForTier2 = cfg.useCombos && nextStyleTier === 1 && enemy.castleHp > 75 && getDisplayCount(state) > 55;
      if (!waitForTier2) {
        activateStyle(state, 'enemy');
      }
    }

    // Stratagem decision
    const engaged = activeMine.some((u) =>
      playerUnits.some((p) => Math.hypot(u.x - p.x, u.y - p.y) < 0.24)
    );
    const nearCap = enemy.morale >= enemy.maxMorale - 1.0;

    if (engaged || nearCap) {
      // Pick best affordable caster
      const affordable = activeMine
        .filter((u) => u.card.stratagem.moraleCost <= enemy.morale)
        .sort((a, b) => {
          // Prefer team commands when >= 2 allies nearby
          const aScore =
            (a.card.stratagem.category === 'command' && activeMine.length >= 2 ? 12 : 0) +
            a.card.stratagem.moraleCost;
          const bScore =
            (b.card.stratagem.category === 'command' && activeMine.length >= 2 ? 12 : 0) +
            b.card.stratagem.moraleCost;
          return bScore - aScore;
        });

      if (affordable.length > 0) {
        const chosen = affordable[0];
        enemy.activeUnitUid = chosen.uid;
        enemy.lockedUnitUid = null;
        if (activateStratagem(state, 'enemy')) {
          // Samurai/Warlord combos Artifact right on top of a big Command push!
          if (cfg.useCombos && !enemy.artifactUsed && activeMine.length >= 2 && chosen.y > 0.45) {
            activateArtifact(state, 'enemy');
          }
        }
      }
    }

    // Emergency Artifact if castle under pressure or late match
    if (!enemy.artifactUsed && (enemy.castleHp < 55 || getDisplayCount(state) <= 22)) {
      enemy.activeUnitUid = activeMine[0]?.uid ?? null;
      activateArtifact(state, 'enemy');
    }
  }

  private runDrillAi(
    state: BattleState,
    mode: 'passive_dummy' | 'charging_cavalry' | 'sieging_enemy'
  ): void {
    const enemyUnits = state.units.filter((u) => u.team === 'enemy');
    const playerUnits = state.units.filter((u) => u.team === 'player' && u.zone === 'field');

    // Keep drill targets alive/respawning quickly so the learner never runs out of practice dummies!
    for (const u of enemyUnits) {
      if (u.zone === 'dead' && u.respawnTimer > 3) {
        u.respawnTimer = 2.5;
      }
      if (u.zone === 'castle') {
        setUnitTarget(state, u.uid, u.x, 0.34, false);
        continue;
      }
      if (u.zone !== 'field') continue;

      if (mode === 'passive_dummy') {
        // Hold steady in mid-field for practice
        setUnitTarget(state, u.uid, u.x, 0.42, false);
        if (u.hp < u.maxHp * 0.25) u.hp = u.maxHp * 0.7;
      } else if (mode === 'charging_cavalry') {
        if (u.card.unitClass === 'cavalry') {
          const playerSpear = playerUnits.find((p) => p.card.unitClass === 'spear');
          if (u.y < 0.25) this.cavPatrolFlip = true;
          if (u.y > 0.65 || u.interceptSlowTimer > 0) this.cavPatrolFlip = false;
          if (this.cavPatrolFlip && playerSpear) {
            setUnitTarget(state, u.uid, playerSpear.x, playerSpear.y, false);
          } else if (this.cavPatrolFlip) {
            setUnitTarget(state, u.uid, 0.5, 0.72, false);
          } else {
            setUnitTarget(state, u.uid, 0.38, 0.22, false);
          }
        } else {
          // Archer dummy sits on right flank for Cavalry Charge target!
          setUnitTarget(state, u.uid, 0.72, 0.42, false);
          if (u.hp < u.maxHp * 0.2) u.hp = u.maxHp * 0.8;
        }
      } else if (mode === 'sieging_enemy') {
        // Stays near left side so player can freely siege Gate
        setUnitTarget(state, u.uid, 0.2, 0.35, false);
      }
    }

    // Keep enemy castle from collapsing during Drill 5 before 2 hits
    if (state.drillId === 'drill_5_siege_style_artifact' && state.enemy.castleHp < 20) {
      state.enemy.castleHp = 40;
    }
  }
}

function findNearest(unit: BattlefieldUnit, list: BattlefieldUnit[]): BattlefieldUnit | null {
  let best: BattlefieldUnit | null = null;
  let bestD = Infinity;
  for (const other of list) {
    const d = Math.hypot(unit.x - other.x, unit.y - other.y);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  return best;
}

export function getEnemyCastlePosition(): { x: number; y: number } {
  return { x: 0.5, y: ENEMY_CASTLE_Y };
}
