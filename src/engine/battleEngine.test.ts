import { describe, expect, it } from 'vitest';
import { TacticalAI } from '../ai/tacticalAi';
import { AI_PRESET_DECKS, PRESET_DECKS, validateDeck } from '../data/decks';
import { DOJO_DRILLS } from '../data/drills';
import { BATTLEFIELD_MAPS, GUNYUUDEN_CHAPTERS } from '../data/mapsAndCampaigns';
import { ARTIFACTS, STYLES } from '../data/stylesAndArtifacts';
import { getTankeiForCard, getWarlordRarity } from '../data/tankeiAndRarity';
import { WARLORDS } from '../data/warlords';
import { getWarlordQuote } from '../data/warlordQuotes';
import { getViewportMetrics, projectToScreen, screenToField } from '../renderer/battlefieldRenderer';
import { AIDifficulty } from '../types/game';
import {
  activateArtifact,
  activateStratagem,
  activateStyle,
  activateTankei,
  COUNT_DURATION_SEC,
  createBattleState,
  getCasterUnit,
  getDisplayCount,
  pivotUnitFacing,
  setUnitTarget,
  stepBattleState,
  toggleStratagemLock,
  triggerGunVolley,
  triggerSpearThrust,
  triggerSwordSlash,
} from './battleEngine';

function advanceSec(state: ReturnType<typeof createBattleState>, seconds: number): void {
  const steps = Math.ceil(seconds / 0.05);
  for (let i = 0; i < steps; i++) {
    stepBattleState(state, 0.05);
  }
}

describe('Eiketsu Taisen Deck Rules', () => {
  it('validates all preset player and AI decks within 9.0 cost', () => {
    for (const deck of [...PRESET_DECKS, ...AI_PRESET_DECKS]) {
      const res = validateDeck(deck.cardIds);
      expect(res.valid, `Deck ${deck.id} errors: ${res.errors.join(', ')}`).toBe(true);
      expect(res.totalCost).toBeLessThanOrEqual(9.0);
    }
  });

  it('enforces 9.0 cost limit, no duplicates, and 12/9/6 faction Max Morale', () => {
    // 1 faction -> 12 max morale
    const mono = validateDeck(['ao_nobunaga', 'ao_toshiie', 'ao_sunce', 'ao_ranmaru']);
    expect(mono.valid).toBe(true);
    expect(mono.totalCost).toBe(9.0);
    expect(mono.maxMorale).toBe(12);

    // 2 factions -> 9 max morale
    const dual = validateDeck(['ao_nobunaga', 'hi_shingen', 'ao_ranmaru']);
    expect(dual.valid).toBe(true);
    expect(dual.maxMorale).toBe(9);

    // 3 factions -> 6 max morale
    const tri = validateDeck(['ao_ranmaru', 'hi_chiyome', 'heki_saito']);
    expect(tri.valid).toBe(true);
    expect(tri.maxMorale).toBe(6);

    // Over 9.0 cost rejected
    const over = validateDeck(['gen_lubu', 'gen_kenshin', 'gen_musashi']); // 9.5
    expect(over.valid).toBe(false);

    // Duplicate rejected
    const dup = validateDeck(['ao_ranmaru', 'ao_ranmaru']);
    expect(dup.valid).toBe(false);
  });

  it('has 36 curated warlords across all 6 factions and 5 unit classes', () => {
    expect(WARLORDS.length).toBe(36);
    const factions = new Set(WARLORDS.map((w) => w.faction));
    const classes = new Set(WARLORDS.map((w) => w.unitClass));
    expect(factions.size).toBe(6);
    expect(classes.size).toBe(5);
  });
});

describe('Eiketsu Taisen 60Hz Battle Engine', () => {
  it('runs a 99-count match at 2.4s per count', () => {
    const state = createBattleState({
      playerDeck: PRESET_DECKS[0],
      enemyDeck: PRESET_DECKS[1],
      skipScout: true,
    });
    expect(getDisplayCount(state)).toBe(99);
    // Finish countdown
    advanceSec(state, 2.5);
    expect(state.phase).toBe('battle');
    // Advance 5 counts
    advanceSec(state, 5 * COUNT_DURATION_SEC);
    expect(getDisplayCount(state)).toBe(94);
  });

  it('triggers Cavalry Charge (突撃) and Spearman Intercept (迎撃)', () => {
    const state = createBattleState({
      playerDeck: {
        id: 'p',
        nameJp: 'p',
        nameEn: 'p',
        cardIds: ['ao_toshiie'], // Spear
        artifactId: 'tsukumo_nasu',
        preferredStyle: 'unit',
      },
      enemyDeck: {
        id: 'e',
        nameJp: 'e',
        nameEn: 'e',
        cardIds: ['hi_yukimura'], // Cavalry
        artifactId: 'tsukumo_nasu',
        preferredStyle: 'unit',
      },
      skipScout: true,
    });
    advanceSec(state, 2.5);

    const spear = state.units.find((u) => u.team === 'player')!;
    const cav = state.units.find((u) => u.team === 'enemy')!;
    spear.x = 0.5;
    spear.y = 0.65;
    spear.targetX = 0.5;
    spear.targetY = 0.65;
    spear.facingAngle = -Math.PI / 2;

    cav.x = 0.5;
    cav.y = 0.25;
    setUnitTarget(state, cav.uid, 0.5, 0.72, false);

    advanceSec(state, 3.2);
    expect(state.stats.interceptsLanded).toBeGreaterThanOrEqual(1);
    expect(cav.hp).toBeLessThan(cav.maxHp);
  });

  it('executes Spear Thrust (槍撃), Sword Slash (斬撃), Gun Volley (射撃), and Archer Run-and-Shoot (走射)', () => {
    const state = createBattleState({
      playerDeck: {
        id: 'p_all',
        nameJp: 'p',
        nameEn: 'p',
        cardIds: ['ao_toshiie', 'heki_hijikata', 'ao_nobunaga', 'ao_mitsuhide'],
        artifactId: 'tsukumo_nasu',
        preferredStyle: 'class',
      },
      enemyDeck: {
        id: 'e_dummy',
        nameJp: 'e',
        nameEn: 'e',
        cardIds: ['hi_saigo'],
        artifactId: 'tsukumo_nasu',
        preferredStyle: 'unit',
      },
      skipScout: true,
    });
    advanceSec(state, 2.5);

    const enemy = state.units.find((u) => u.team === 'enemy')!;
    enemy.x = 0.5;
    enemy.y = 0.45;
    enemy.targetX = 0.5;
    enemy.targetY = 0.45;
    enemy.maxHp = 500;
    enemy.hp = 500;

    const spear = state.units.find((u) => u.card.unitClass === 'spear' && u.team === 'player')!;
    spear.x = 0.5;
    spear.y = 0.54;
    expect(triggerSpearThrust(state, spear.uid, -Math.PI / 2)).toBe(true);
    expect(state.stats.spearThrustsLanded).toBe(1);

    const sword = state.units.find((u) => u.card.unitClass === 'sword' && u.team === 'player')!;
    sword.x = 0.53;
    sword.y = 0.5;
    expect(triggerSwordSlash(state, sword.uid, -Math.PI / 2)).toBe(true);
    expect(state.stats.slashesLanded).toBe(1);

    const gun = state.units.find((u) => u.card.unitClass === 'gun' && u.team === 'player')!;
    gun.x = 0.5;
    gun.y = 0.64;
    expect(triggerGunVolley(state, gun.uid, -Math.PI / 2)).toBe(true);
    advanceSec(state, 1.2);
    expect(state.stats.gunVolleysFired).toBe(1);
    expect(gun.gunAmmo).toBe(0);

    const archer = state.units.find((u) => u.card.unitClass === 'archer' && u.team === 'player')!;
    archer.isAmbushHidden = false;
    archer.x = 0.36;
    archer.y = 0.52;
    setUnitTarget(state, archer.uid, 0.64, 0.52, false);
    advanceSec(state, 2.5);
    expect(state.stats.runAndShootHits).toBeGreaterThanOrEqual(1);
  });

  it('scales Gate Siege (城門 1.6x) higher than Wall Siege (城壁)', () => {
    const makeSiegeTest = (targetX: number) => {
      const s = createBattleState({
        playerDeck: {
          id: 'p_s',
          nameJp: 'p',
          nameEn: 'p',
          cardIds: ['heki_tadakatsu'],
          artifactId: 'tsukumo_nasu',
          preferredStyle: 'unit',
        },
        enemyDeck: {
          id: 'e_s',
          nameJp: 'e',
          nameEn: 'e',
          cardIds: ['hi_chiyome'],
          artifactId: 'tsukumo_nasu',
          preferredStyle: 'unit',
        },
        skipScout: true,
      });
      advanceSec(s, 2.5);
      // Move enemy out of the way
      const e = s.units.find((u) => u.team === 'enemy')!;
      e.x = 0.92;
      e.y = 0.7;
      e.targetX = 0.92;
      e.targetY = 0.7;

      const p = s.units.find((u) => u.team === 'player')!;
      p.x = targetX;
      p.y = 0.1;
      p.targetX = targetX;
      p.targetY = 0.1;
      advanceSec(s, 5.2);
      return 100 - s.enemy.castleHp;
    };

    const gateDmg = makeSiegeTest(0.5);
    const wallDmg = makeSiegeTest(0.18);
    expect(gateDmg).toBeGreaterThan(0);
    expect(wallDmg).toBeGreaterThan(0);
    expect(gateDmg / wallDmg).toBeCloseTo(1.6, 1);
  });

  it('supports Stratagem Lock (計略ロック), Stratagems, Styles (流派), and Artifacts (戦器)', () => {
    const state = createBattleState({
      playerDeck: PRESET_DECKS[0],
      enemyDeck: PRESET_DECKS[1],
      skipScout: true,
    });
    advanceSec(state, 2.5);

    const nobunaga = state.units.find((u) => u.card.id === 'ao_nobunaga')!;
    const ranmaru = state.units.find((u) => u.card.id === 'ao_ranmaru')!;

    state.player.activeUnitUid = nobunaga.uid;
    toggleStratagemLock(state, 'player');
    expect(state.player.lockedUnitUid).toBe(nobunaga.uid);

    // Moving Ranmaru changes activeUnitUid, but caster stays locked to Nobunaga!
    setUnitTarget(state, ranmaru.uid, 0.4, 0.5, true);
    expect(state.player.activeUnitUid).toBe(ranmaru.uid);
    expect(getCasterUnit(state, 'player')?.uid).toBe(nobunaga.uid);

    // Cast Nobunaga's 6-morale stratagem
    state.player.morale = 7;
    expect(activateStratagem(state, 'player')).toBe(true);
    expect(state.player.morale).toBeCloseTo(1, 1);
    expect(state.stats.stratagemsCast).toBe(1);
    expect(state.activeCutIn?.kind).toBe('stratagem');
    expect(state.activeCutIn?.titleJp).toBe('魔王の激昂');
    expect(state.screenShake).toBeGreaterThan(0);

    // Style Tier 1
    state.player.styleGauge = 110;
    expect(activateStyle(state, 'player')).toBe(true);
    expect(state.player.styleTierUsed).toBe(1);
    expect(state.activeCutIn?.kind).toBe('style');

    // Battle Art (once ready at count <= 92)
    state.player.artifactReadyCount = 99;
    expect(activateArtifact(state, 'player')).toBe(true);
    expect(state.player.artifactUsed).toBe(true);
    expect(state.activeCutIn?.kind).toBe('artifact');
    expect(activateArtifact(state, 'player')).toBe(false); // once per match
  });

  it('activates all 36 warlords stratagems, all 4 Styles (T1-T3), and all 6 Artifacts cleanly', () => {
    for (const w of WARLORDS) {
      const s = createBattleState({
        playerDeck: {
          id: 'p_w',
          nameJp: 'p',
          nameEn: 'p',
          cardIds: [w.id],
          artifactId: ARTIFACTS[0].id,
          preferredStyle: 'unit',
        },
        enemyDeck: PRESET_DECKS[1],
        skipScout: true,
      });
      advanceSec(s, 2.5);
      s.player.morale = 12;
      const u = s.units.find((x) => x.team === 'player')!;
      u.x = 0.5;
      u.y = 0.35;
      s.player.activeUnitUid = u.uid;
      expect(activateStratagem(s, 'player'), `Stratagem failed for ${w.id}`).toBe(true);
    }

    for (const style of STYLES) {
      const s = createBattleState({
        playerDeck: PRESET_DECKS[0],
        enemyDeck: PRESET_DECKS[1],
        playerStyle: style.id,
        skipScout: true,
      });
      advanceSec(s, 2.5);
      s.player.styleGauge = 300;
      expect(activateStyle(s, 'player')).toBe(true);
      expect(activateStyle(s, 'player')).toBe(true);
      expect(activateStyle(s, 'player')).toBe(true);
      expect(activateStyle(s, 'player')).toBe(false);
    }

    for (const art of ARTIFACTS) {
      const s = createBattleState({
        playerDeck: { ...PRESET_DECKS[0], artifactId: art.id },
        enemyDeck: PRESET_DECKS[1],
        skipScout: true,
      });
      advanceSec(s, 2.5);
      s.player.artifactReadyCount = 99;
      expect(activateArtifact(s, 'player'), `Artifact failed: ${art.id}`).toBe(true);
    }
  });

  it('initializes and runs all 6 Dojo Drills and all 4 AI Tiers with zero NaNs', () => {
    for (const drill of DOJO_DRILLS) {
      const s = createBattleState({
        playerDeck: {
          id: 'dp',
          nameJp: drill.titleJp,
          nameEn: drill.titleEn,
          cardIds: drill.playerDeckIds,
          artifactId: drill.playerArtifact,
          preferredStyle: drill.playerStyle,
        },
        enemyDeck: {
          id: 'de',
          nameJp: 'e',
          nameEn: 'e',
          cardIds: drill.enemyDeckIds,
          artifactId: 'tsukumo_nasu',
          preferredStyle: 'unit',
        },
        drillId: drill.id,
      });
      const ai = new TacticalAI();
      for (let i = 0; i < 80; i++) {
        stepBattleState(s, 0.05);
        ai.update(s, 0.05, 'novice');
      }
      for (const u of s.units) {
        expect(Number.isNaN(u.x)).toBe(false);
        expect(Number.isNaN(u.y)).toBe(false);
        expect(Number.isNaN(u.hp)).toBe(false);
      }
    }

    const tiers: AIDifficulty[] = ['novice', 'ashigaru', 'samurai', 'warlord'];
    for (const tier of tiers) {
      const s = createBattleState({
        playerDeck: PRESET_DECKS[0],
        enemyDeck: PRESET_DECKS[1],
        skipScout: true,
      });
      const ai = new TacticalAI();
      for (let i = 0; i < 400; i++) {
        stepBattleState(s, 0.05);
        ai.update(s, 0.05, tier);
      }
      expect(s.phase).toBe('battle');
      for (const u of s.units) {
        expect(Number.isNaN(u.x)).toBe(false);
        expect(Number.isNaN(u.y)).toBe(false);
      }
    }
  });

  it('accurately roundtrips 2.5D viewport projection across Desktop, iPhone Portrait & iPhone Duo', () => {
    const viewports = [
      { w: 1280, h: 480 }, // Desktop 16:9 upper canvas
      { w: 390, h: 410 },  // iPhone Portrait upper canvas
      { w: 430, h: 720 },  // Unfolded iPhone Duo / Foldable book-mode canvas
    ];
    for (const vp of viewports) {
      const m = getViewportMetrics(vp.w, vp.h);
      for (const pt of [
        { x: 0.2, y: 0.2 },
        { x: 0.5, y: 0.5 },
        { x: 0.8, y: 0.85 },
      ]) {
        const scr = projectToScreen(pt.x, pt.y, m);
        const back = screenToField(scr.sx, scr.sy, m);
        expect(back.fx).toBeCloseTo(pt.x, 2);
        expect(back.fy).toBeCloseTo(pt.y, 2);
      }
    }
  });

  it('supports Terrain Maps, Castle Rotation (城内ローテ), Short Stratagems (短計), Pivot, Replay & all Gunyuuden chapters', () => {
    expect(BATTLEFIELD_MAPS.length).toBeGreaterThanOrEqual(5);
    expect(GUNYUUDEN_CHAPTERS.length).toBe(5);
    for (const ch of GUNYUUDEN_CHAPTERS) {
      expect(validateDeck(ch.enemyDeck.cardIds).valid).toBe(true);
    }

    const s = createBattleState({
      playerDeck: PRESET_DECKS[0],
      enemyDeck: PRESET_DECKS[1],
      mapId: 'map_okehazama',
      skipScout: true,
    });
    advanceSec(s, 2.5);

    // Rock obstacle exists & replay frames are recording
    expect(s.terrains.some((t) => t.kind === 'rock')).toBe(true);
    expect(s.replayFrames.length).toBeGreaterThan(0);

    // Short Stratagem (短計)
    const u = s.units.find((x) => x.team === 'player')!;
    s.player.activeUnitUid = u.uid;
    s.player.morale = 4;
    expect(activateTankei(s, 'player')).toBe(true);
    expect(s.drillTankeiCount).toBe(1);
    expect(u.tankeiCooldown).toBeGreaterThan(0);

    // In-place card pivot
    pivotUnitFacing(s, u.uid, 0.5);
    expect(u.facingAngle).toBeCloseTo(0.5, 2);

    // True Castle Rotation even while in melee near own castle!
    u.x = 0.5;
    u.y = 0.87;
    u.inMelee = true;
    setUnitTarget(s, u.uid, 0.5, 0.95, true);
    advanceSec(s, 0.7);
    expect(u.zone).toBe('castle');
  });

  it('provides Rarity, Short Stratagem (短計), and authentic Battle Cry Quotes for all 36 warlords', () => {
    for (const w of WARLORDS) {
      expect(['N', 'R', 'SR', 'ER']).toContain(getWarlordRarity(w.id));
      expect(getTankeiForCard(w.id, w.unitClass).moraleCost).toBeLessThanOrEqual(2);
      expect(getWarlordQuote(w.id).jp.length).toBeGreaterThan(3);
    }
  });
});
