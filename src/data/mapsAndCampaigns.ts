import { AIDifficulty, DeckConfig, StyleId } from '../types/game';

export type TerrainKind = 'forest' | 'rock' | 'river';

export interface TerrainZone {
  id: string;
  kind: TerrainKind;
  x: number; // normalized center 0..1
  y: number; // normalized center 0..1
  rx: number; // half-width normalized
  ry: number; // half-height normalized
  labelJp?: string;
}

export interface BattlefieldMapDef {
  id: string;
  nameJp: string;
  nameEn: string;
  descriptionEn: string;
  groundTint: [string, string, string];
  terrains: TerrainZone[];
}

export const BATTLEFIELD_MAPS: BattlefieldMapDef[] = [
  {
    id: 'map_plains',
    nameJp: '古戦場・平野',
    nameEn: 'Open Plains (Classic)',
    descriptionEn: 'Balanced central road with two flanking forests — ideal for all-around practice.',
    groundTint: ['#30231e', '#2f432c', '#1a2433'],
    terrains: [
      { id: 'p_f1', kind: 'forest', x: 0.19, y: 0.48, rx: 0.09, ry: 0.095, labelJp: '森' },
      { id: 'p_f2', kind: 'forest', x: 0.81, y: 0.52, rx: 0.09, ry: 0.095, labelJp: '森' },
    ],
  },
  {
    id: 'map_okehazama',
    nameJp: '桶狭間・密林渓谷',
    nameEn: 'Okehazama Forest Gorge',
    descriptionEn: 'Dense ambush woods & rocky ridge — slows Cavalry charges and rewards Spears & Ambushes!',
    groundTint: ['#25221b', '#223824', '#162520'],
    terrains: [
      { id: 'ok_r1', kind: 'rock', x: 0.5, y: 0.5, rx: 0.075, ry: 0.06, labelJp: '岩' },
      { id: 'ok_f1', kind: 'forest', x: 0.23, y: 0.38, rx: 0.11, ry: 0.1, labelJp: '森' },
      { id: 'ok_f2', kind: 'forest', x: 0.77, y: 0.62, rx: 0.11, ry: 0.1, labelJp: '森' },
      { id: 'ok_f3', kind: 'forest', x: 0.25, y: 0.67, rx: 0.085, ry: 0.08, labelJp: '森' },
    ],
  },
  {
    id: 'map_kawanakajima',
    nameJp: '川中島・千曲川',
    nameEn: 'Kawanakajima River Crossing',
    descriptionEn: 'A shallow river bisects the flanks with a central stone bridge — control the bridge to launch Cavalry charges!',
    groundTint: ['#24262b', '#2a3d35', '#172330'],
    terrains: [
      { id: 'kw_w1', kind: 'river', x: 0.21, y: 0.5, rx: 0.19, ry: 0.065, labelJp: '川' },
      { id: 'kw_w2', kind: 'river', x: 0.79, y: 0.5, rx: 0.19, ry: 0.065, labelJp: '川' },
      { id: 'kw_f1', kind: 'forest', x: 0.78, y: 0.34, rx: 0.085, ry: 0.07, labelJp: '森' },
    ],
  },
  {
    id: 'map_ikedaya',
    nameJp: '京・池田屋狭路',
    nameEn: 'Kyoto Choke-Point Alleys',
    descriptionEn: 'Twin stone walls narrow the battlefield into intense close-quarters lanes — Swordsman Slash heaven!',
    groundTint: ['#292226', '#2e2b33', '#191824'],
    terrains: [
      { id: 'ik_r1', kind: 'rock', x: 0.29, y: 0.49, rx: 0.075, ry: 0.065, labelJp: '岩' },
      { id: 'ik_r2', kind: 'rock', x: 0.71, y: 0.49, rx: 0.075, ry: 0.065, labelJp: '岩' },
    ],
  },
  {
    id: 'map_redcliffs',
    nameJp: '赤壁・長江炎上',
    nameEn: 'Red Cliffs Riverbank',
    descriptionEn: 'Wide riverbanks with twin rocky islands — ideal for ranged firefights and Fire/Lightning Stratagems!',
    groundTint: ['#331c18', '#2a2e2c', '#181e2c'],
    terrains: [
      { id: 'rc_w1', kind: 'river', x: 0.5, y: 0.49, rx: 0.22, ry: 0.06, labelJp: '長江' },
      { id: 'rc_r1', kind: 'rock', x: 0.18, y: 0.5, rx: 0.065, ry: 0.055, labelJp: '岩' },
      { id: 'rc_r2', kind: 'rock', x: 0.82, y: 0.5, rx: 0.065, ry: 0.055, labelJp: '岩' },
    ],
  },
];

export function getMapById(id?: string): BattlefieldMapDef {
  return BATTLEFIELD_MAPS.find((m) => m.id === id) ?? BATTLEFIELD_MAPS[0];
}

export interface GunyuudenChapter {
  id: string;
  chapterNum: number;
  eraJp: string;
  eraEn: string;
  titleJp: string;
  titleEn: string;
  subtitleEn: string;
  storyBriefEn: string;
  mapId: string;
  difficulty: AIDifficulty;
  enReward: number;
  recommendedDeck?: DeckConfig;
  enemyDeck: DeckConfig;
  enemyStyle: StyleId;
  bonusObjectiveEn: string;
}

export const GUNYUUDEN_CHAPTERS: GunyuudenChapter[] = [
  {
    id: 'gy_1_okehazama',
    chapterNum: 1,
    eraJp: '戦国・1560',
    eraEn: 'Sengoku • 1560',
    titleJp: '第一章：桶狭間の奇襲',
    titleEn: 'Ch. 1: Ambush at Okehazama',
    subtitleEn: 'Break Imagawa Yoshimoto’s noble host in the rain-soaked forest gorge!',
    storyBriefEn:
      'Imagawa Yoshimoto marches toward Kyoto with aristocratic archers and spears. Use the Okehazama forest cover to dodge arrows, strike from the flanks, and shatter his center Gate!',
    mapId: 'map_okehazama',
    difficulty: 'novice',
    enReward: 120,
    enemyDeck: {
      id: 'gy_e1',
      nameJp: '今川本陣',
      nameEn: 'Imagawa Main Host',
      cardIds: ['shi_yoshimoto', 'shi_kiyomori', 'shi_yoichi', 'shi_tomoe'],
      artifactId: 'horagai_conch',
      preferredStyle: 'castle',
    },
    enemyStyle: 'castle',
    bonusObjectiveEn: 'Win while keeping your Castle above 70% HP.',
  },
  {
    id: 'gy_2_kawanakajima',
    chapterNum: 2,
    eraJp: '戦国・1561',
    eraEn: 'Sengoku • 1561',
    titleJp: '第二章：川中島の激闘',
    titleEn: 'Ch. 2: Dragon vs. Tiger at Kawanakajima',
    subtitleEn: 'Hold the Chikuma River bridge against Takeda Shingen’s Furin Kazan cavalry!',
    storyBriefEn:
      'The Tiger of Kai unleashes his legendary Crimson cavalry across Kawanakajima. Control the river crossing with Spear Intercepts (迎撃) and punish his charges!',
    mapId: 'map_kawanakajima',
    difficulty: 'ashigaru',
    enReward: 160,
    enemyDeck: {
      id: 'gy_e2',
      nameJp: '武田騎馬軍団',
      nameEn: 'Takeda Cavalry Corps',
      cardIds: ['hi_shingen', 'hi_yukimura', 'hi_kansuke', 'hi_chiyome'],
      artifactId: 'golden_chainmail',
      preferredStyle: 'class',
    },
    enemyStyle: 'class',
    bonusObjectiveEn: 'Land at least 2 Spear Intercepts (迎撃).',
  },
  {
    id: 'gy_3_ikedaya',
    chapterNum: 3,
    eraJp: '幕末・1864',
    eraEn: 'Bakumatsu • 1864',
    titleJp: '第三章：池田屋・誠の剣',
    titleEn: 'Ch. 3: Shinsengumi at Ikedaya',
    subtitleEn: 'Survive Hijikata & Okita’s lethal AoE Sword Slashes in Kyoto’s tight alleys!',
    storyBriefEn:
      'The Wolves of Mibu corner their foes in narrow stone alleys. Watch your spacing between the twin boulders—avoid clumping up against Hijikata’s Shinsengumi Iron Code!',
    mapId: 'map_ikedaya',
    difficulty: 'samurai',
    enReward: 220,
    enemyDeck: {
      id: 'gy_e3',
      nameJp: '新選組精鋭隊',
      nameEn: 'Shinsengumi Elite Squad',
      cardIds: ['heki_hijikata', 'heki_okita', 'heki_tadakatsu', 'heki_saito'],
      artifactId: 'dojikiri_yasutsuna',
      preferredStyle: 'unit',
    },
    enemyStyle: 'unit',
    bonusObjectiveEn: 'Use Castle Rotation (帰城) to lose fewer than 3 units.',
  },
  {
    id: 'gy_4_redcliffs',
    chapterNum: 4,
    eraJp: '三国志・208',
    eraEn: 'Three Kingdoms • 208',
    titleJp: '第四章：赤壁・龍の軍略',
    titleEn: 'Ch. 4: Strategy of Red Cliffs',
    subtitleEn: 'Overcome Guan Yu, Zhao Yun & Zhuge Liang across the Yangtze!',
    storyBriefEn:
      'Zhuge Liang’s Eight Trigrams Formation empowers Guan Yu and Zhao Yun’s intercept-immune charges. Time your Styles (流派) and Battle Art (戦器) to break through!',
    mapId: 'map_redcliffs',
    difficulty: 'samurai',
    enReward: 260,
    enemyDeck: {
      id: 'gy_e4',
      nameJp: '蜀漢五虎軍',
      nameEn: 'Shu-Han Dragon Alliance',
      cardIds: ['ko_guanyu', 'ko_zhaoyun', 'ko_zhugeliang', 'ko_madai'],
      artifactId: 'feather_fan',
      preferredStyle: 'morale',
    },
    enemyStyle: 'morale',
    bonusObjectiveEn: 'Destroy the enemy castle or finish ahead by 30%+.',
  },
  {
    id: 'gy_5_sekigahara',
    chapterNum: 5,
    eraJp: '乱世終結・覇王',
    eraEn: 'Grand Finale • Warlord',
    titleJp: '最終章：天下分け目の大合戦',
    titleEn: 'Final Ch.: Clash of Legends',
    subtitleEn: 'Face Lu Bu, Uesugi Kenshin & Benkei at Warlord AI difficulty!',
    storyBriefEn:
      'The ultimate arcade challenge. Lu Bu’s Unrivaled Under Heaven (+10 Might, Anti-Intercept!) will test your Castle Rotation, Morale management, and Stratagem timing to the limit.',
    mapId: 'map_plains',
    difficulty: 'warlord',
    enReward: 400,
    enemyDeck: {
      id: 'gy_e5',
      nameJp: '覇王連合軍',
      nameEn: 'Unrivaled Warlord Host',
      cardIds: ['gen_lubu', 'gen_kenshin', 'gen_benkei'], // 3.5+3.0+2.5=9.0!
      artifactId: 'tsukumo_nasu',
      preferredStyle: 'unit',
    },
    enemyStyle: 'unit',
    bonusObjectiveEn: 'Defeat Warlord-tier AI to earn the Grand Master crown!',
  },
];

export function getChapterById(id: string): GunyuudenChapter | undefined {
  return GUNYUUDEN_CHAPTERS.find((c) => c.id === id);
}
