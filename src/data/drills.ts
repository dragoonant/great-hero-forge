import { DrillDef } from '../types/game';

export const DOJO_DRILLS: DrillDef[] = [
  {
    id: 'drill_1_reader',
    number: 1,
    titleJp: '基礎①：フラットリーダーと出城・帰城',
    titleEn: 'Basics 1: Flat Reader, Deploy & Castle Heal',
    subtitleEn: 'Slide cards out of your castle (出城), push together, and pull wounded cards back to 城内 to heal.',
    playerDeckIds: ['ao_toshiie', 'ao_sunce', 'ao_ranmaru'],
    enemyDeckIds: ['hi_chiyome'],
    playerStyle: 'unit',
    playerArtifact: 'tsukumo_nasu',
    startingCount: 45,
    startingMorale: 4,
    aiMode: 'passive_dummy',
    tips: [
      {
        jp: 'カードを盤面へスライドして「出城」しよう',
        en: 'Drag cards upward out of the bottom 城内 (Castle Zone) onto the Flat Reader to deploy them.',
      },
      {
        jp: '右ドラッグ（またはAキー）で全部隊をまとめて動かせる',
        en: 'Right-drag a box (or press A / use multi-touch fingers) to advance multiple cards at once like pushing cards on the real arcade board.',
      },
      {
        jp: '兵力が減ったら城内へ下げて「帰城」回復しよう',
        en: 'Drag any unit back into the bottom 城内 strip to retreat & rapidly heal instead of losing it for 28 seconds!',
      },
    ],
    objectives: [
      {
        id: 'obj_deploy',
        metric: 'deploy',
        labelJp: '部隊を出城させる',
        labelEn: 'Deploy 2 units onto the field',
        target: 2,
      },
      {
        id: 'obj_retreat',
        metric: 'retreat_heal',
        labelJp: '城内に帰城させる',
        labelEn: 'Retreat 1 unit back into Castle (城内)',
        target: 1,
      },
    ],
  },
  {
    id: 'drill_2_charge_intercept',
    number: 2,
    titleJp: '兵種①：騎兵「突撃」と槍兵「迎撃・槍撃」',
    titleEn: 'Classes 1: Cavalry Charge & Spear Intercept',
    subtitleEn: 'Master the #1 arcade interaction: Charge (突撃) with Cavalry, and stop enemy Cavalry with Spear Intercept (迎撃).',
    focusClass: 'cavalry',
    playerDeckIds: ['ao_sunce', 'ao_toshiie'],
    enemyDeckIds: ['hi_yukimura', 'hi_kansuke'],
    playerStyle: 'class',
    playerArtifact: 'golden_chainmail',
    startingCount: 55,
    startingMorale: 5,
    aiMode: 'charging_cavalry',
    tips: [
      {
        jp: '騎兵はまっすぐ走ると赤い「突撃オーラ」を纏う！',
        en: 'Slide Sun Ce (騎 Cavalry) smoothly across open space for ~1.4s until the red Charge Aura ignites, then slam into the enemy Archer!',
      },
      {
        jp: '槍兵の正面で敵騎兵を待ち受けると「迎撃」発生！',
        en: 'Hold Maeda Toshiie (槍 Spear) facing Yukimura’s charging Cavalry to trigger massive 迎撃 (Intercept) counter-damage!',
      },
      {
        jp: '槍兵を素早くフリック（またはWキー）で「槍撃」が出せる',
        en: 'Quick-flick Toshiie forward (or press W) to launch a Spear Thrust (槍撃) poke.',
      },
    ],
    objectives: [
      {
        id: 'obj_charge',
        metric: 'charge',
        labelJp: '騎兵で突撃 (突撃) を決める',
        labelEn: 'Land 2 Cavalry Charges (突撃)',
        target: 2,
      },
      {
        id: 'obj_intercept',
        metric: 'intercept',
        labelJp: '槍兵で敵騎兵を迎撃 (迎撃)',
        labelEn: 'Land 1 Spear Intercept (迎撃)',
        target: 1,
      },
      {
        id: 'obj_thrust',
        metric: 'spear_thrust',
        labelJp: '槍撃 (W / フリック) を当てる',
        labelEn: 'Land 1 Spear Thrust (槍撃)',
        target: 1,
      },
    ],
  },
  {
    id: 'drill_3_sword_gun_bow',
    number: 3,
    titleJp: '兵種②：剣豪「斬撃」・鉄砲「射撃」・弓「走射」',
    titleEn: 'Classes 2: Sword Slash, Gun Volley & Run-and-Shoot',
    subtitleEn: 'Practice the remaining 3 unit actions: Slash (斬撃), Gun Volley (射撃), and Archer Run-and-Shoot (走射).',
    focusClass: 'sword',
    playerDeckIds: ['heki_hijikata', 'ao_nobunaga', 'ao_mitsuhide'],
    enemyDeckIds: ['hi_saigo', 'hi_chiyome'],
    playerStyle: 'class',
    playerArtifact: 'tsukumo_nasu',
    startingCount: 60,
    startingMorale: 6,
    aiMode: 'passive_dummy',
    tips: [
      {
        jp: '剣豪：カードを旋回（または右クリック / S）で広範囲「斬撃」',
        en: 'Hijikata (剣 Sword): Move close and swirl his card (or Right-Click / press S) to unleash a sweeping AoE Slash (斬撃)!',
      },
      {
        jp: '鉄砲隊：リロード完了時にフリック（または右クリック / D）で「射撃」',
        en: 'Nobunaga (鉄 Gun): Point toward an enemy and flick (or Right-Click / press D) to fire a 3-round Volley (射撃)!',
      },
      {
        jp: '弓兵：立ち止まらず一定時間スライドし続けると「走射」になる',
        en: 'Mitsuhide (弓 Archer): Keep sliding smoothly for ~1.5s within range to trigger faster mobile Run-and-Shoot (走射)!',
      },
    ],
    objectives: [
      {
        id: 'obj_slash',
        metric: 'slash',
        labelJp: '剣豪で斬撃 (S / 旋回) を当てる',
        labelEn: 'Land 2 Sword Slashes (斬撃)',
        target: 2,
      },
      {
        id: 'obj_gun',
        metric: 'gun_volley',
        labelJp: '鉄砲隊で射撃 (D / フリック)',
        labelEn: 'Fire 2 Gun Volleys (射撃)',
        target: 2,
      },
      {
        id: 'obj_bow',
        metric: 'run_and_shoot',
        labelJp: '弓兵で走射攻撃を当てる',
        labelEn: 'Land 3 Archer Run-and-Shoot hits (走射)',
        target: 3,
      },
    ],
  },
  {
    id: 'drill_4_stratagem_lock',
    number: 4,
    titleJp: '戦術①：士気・計略と「計略ロック」ボタン',
    titleEn: 'Tactics 1: Morale, Stratagems & the Lock Button',
    subtitleEn: 'Prevent the #1 arcade beginner mistake: lock your commander with 🟢 計略ロック (E) before moving other cards!',
    playerDeckIds: ['ao_nobunaga', 'ao_toshiie', 'ao_ranmaru'],
    enemyDeckIds: ['hi_saigo', 'hi_kansuke'],
    playerStyle: 'morale',
    playerArtifact: 'feather_fan',
    startingCount: 50,
    startingMorale: 8.5,
    aiMode: 'passive_dummy',
    tips: [
      {
        jp: '最後に触ったカードが「アクティブ武将」になる',
        en: 'On the real cabinet, the last card you touch becomes Active. Touch Nobunaga so his Stratagem ring appears!',
      },
      {
        jp: '緑ボタン【計略ロック (E)】で発動武将を固定しよう',
        en: 'Press the Green 🟢 計略ロック (E) button to LOCK Nobunaga—now you can move Toshiie freely without losing Nobunaga’s cast!',
      },
      {
        jp: '赤ボタン【計略 (Space)】で必殺の号令を発動！',
        en: 'Group your Azure allies inside the glowing circle and hit Red 🔴 計略 (Space) to unleash Demon King’s Volley!',
      },
    ],
    objectives: [
      {
        id: 'obj_lock',
        metric: 'lock_unit',
        labelJp: '計略ロック (E) を使う',
        labelEn: 'Use Stratagem Lock (計略ロック / E)',
        target: 1,
      },
      {
        id: 'obj_strat',
        metric: 'cast_stratagem',
        labelJp: '計略 (Space) を発動する',
        labelEn: 'Cast a Stratagem (計略 / Space)',
        target: 1,
      },
    ],
  },
  {
    id: 'drill_5_siege_style_artifact',
    number: 5,
    titleJp: '戦術②：攻城（城門 vs 城壁）・流派・戦器',
    titleEn: 'Tactics 2: Castle Siege, Styles (流派) & Artifacts (戦器)',
    subtitleEn: 'Push a Spearman to the enemy Gate (城門), unleash your Style Tier (🟣 R) and Battle Art (🔵 F)!',
    playerDeckIds: ['heki_tadakatsu', 'heki_hijikata', 'heki_saito'],
    enemyDeckIds: ['hi_chiyome'],
    playerStyle: 'unit',
    playerArtifact: 'dojikiri_yasutsuna',
    startingCount: 55,
    startingMorale: 6,
    startingStyleGauge: 150,
    aiMode: 'sieging_enemy',
    tips: [
      {
        jp: '敵城の中央「城門」は城壁の約1.6倍の特大ダメージ！',
        en: 'Push Tadakatsu (槍 Spearman — highest siege class!) straight to the center Gate (城門) for massive ~1.6x damage!',
      },
      {
        jp: '紫ボタン【流派 (R)】と青ボタン【戦器 (F)】を重ねて一気に決めろ',
        en: 'Press Purple 🟣 流派 (R) to trigger Style Tier 1 and Blue 🔵 戦器 (F) for your once-per-match Artifact spike!',
      },
    ],
    objectives: [
      {
        id: 'obj_style',
        metric: 'activate_style',
        labelJp: '流派 (R) を発動する',
        labelEn: 'Activate a Style Tier (流派 / R)',
        target: 1,
      },
      {
        id: 'obj_art',
        metric: 'activate_artifact',
        labelJp: '戦器 (F) を発動する',
        labelEn: 'Activate your Battle Art (戦器 / F)',
        target: 1,
      },
      {
        id: 'obj_siege',
        metric: 'siege_hit',
        labelJp: '敵城に攻城ダメージを与える',
        labelEn: 'Land 2 Castle Siege hits (攻城)',
        target: 2,
      },
    ],
  },
  {
    id: 'drill_6_mock_skirmish',
    number: 6,
    titleJp: '卒業試験：実戦模擬戦 (45カウント)',
    titleEn: 'Graduation Exam: 45-Count Arcade Skirmish',
    subtitleEn: 'Put everything together in a real 45-count mini-match against a Novice AI with live coaching!',
    playerDeckIds: ['ao_nobunaga', 'ao_toshiie', 'ao_sunce', 'ao_ranmaru'],
    enemyDeckIds: ['hi_shingen', 'hi_saigo', 'hi_shinsaku', 'hi_chiyome'],
    playerStyle: 'unit',
    playerArtifact: 'tsukumo_nasu',
    startingCount: 45,
    startingMorale: 3,
    aiMode: 'skirmish_novice',
    tips: [
      {
        jp: '相手の騎兵（信玄）を槍兵（利家）で迎え撃とう',
        en: 'Use Toshiie (Spear) to screen Takeda Shingen’s cavalry charges.',
      },
      {
        jp: '士気が6溜まったら信長の号令＋戦器で敵城門を狙え！',
        en: 'When Morale hits 6, push together and combo Nobunaga’s Stratagem + Artifact for a decisive Gate siege!',
      },
    ],
    objectives: [
      {
        id: 'obj_win',
        metric: 'win_skirmish',
        labelJp: '模擬戦に勝利する',
        labelEn: 'Win the 45-Count Skirmish',
        target: 1,
      },
    ],
  },
];

export function getDrillById(id: string): DrillDef | undefined {
  return DOJO_DRILLS.find((d) => d.id === id);
}
