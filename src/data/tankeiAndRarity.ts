export type CardRarity = 'N' | 'R' | 'SR' | 'ER';

export interface TankeiDef {
  id: string;
  nameJp: string;
  nameEn: string;
  moraleCost: 1 | 2;
  cooldownSec: number;
  kind: 'knockback' | 'speed_burst' | 'might_flash' | 'fire_bomb' | 'anti_intercept' | 'mini_heal';
  descriptionJp: string;
  descriptionEn: string;
}

export const RARITY_META: Record<
  CardRarity,
  {
    label: string;
    enCost: number; // 縁 (En) shop price
    borderGradient: string;
    badgeBg: string;
    badgeText: string;
    foilGlow: string;
  }
> = {
  N: {
    label: 'N',
    enCost: 60,
    borderGradient: 'linear-gradient(135deg, #64748b, #334155)',
    badgeBg: '#475569',
    badgeText: '#f8fafc',
    foilGlow: 'none',
  },
  R: {
    label: 'R',
    enCost: 120,
    borderGradient: 'linear-gradient(135deg, #cbd5e1, #64748b, #e2e8f0)',
    badgeBg: '#0284c7',
    badgeText: '#e0f2fe',
    foilGlow: '0 0 10px rgba(148, 163, 184, 0.45)',
  },
  SR: {
    label: 'SR',
    enCost: 220,
    borderGradient: 'linear-gradient(135deg, #fde047, #d97706, #fef08a)',
    badgeBg: '#d97706',
    badgeText: '#fefce8',
    foilGlow: '0 0 14px rgba(251, 191, 36, 0.55)',
  },
  ER: {
    label: 'ER',
    enCost: 360,
    borderGradient: 'linear-gradient(135deg, #f472b6, #facc15, #38bdf8, #c084fc)',
    badgeBg: '#9333ea',
    badgeText: '#fef08a',
    foilGlow: '0 0 18px rgba(232, 121, 249, 0.7)',
  },
};

export const WARLORD_RARITY: Record<string, CardRarity> = {
  // Azure
  ao_nobunaga: 'ER',
  ao_toshiie: 'SR',
  ao_ryoma: 'SR',
  ao_sunce: 'SR',
  ao_mitsuhide: 'R',
  ao_ranmaru: 'N',
  // Crimson
  hi_shingen: 'ER',
  hi_saigo: 'ER',
  hi_yukimura: 'SR',
  hi_shinsaku: 'R',
  hi_kansuke: 'R',
  hi_chiyome: 'N',
  // Jade
  heki_hijikata: 'ER',
  heki_tadakatsu: 'ER',
  heki_okita: 'SR',
  heki_ieyasu: 'SR',
  heki_hanzo: 'R',
  heki_saito: 'N',
  // Obsidian
  gen_kenshin: 'ER',
  gen_lubu: 'ER',
  gen_musashi: 'SR',
  gen_benkei: 'R',
  gen_kanetsugu: 'R',
  gen_yoshitsune_page: 'N',
  // Violet
  shi_yoshimoto: 'SR',
  shi_tomoe: 'SR',
  shi_yoshiteru: 'ER',
  shi_kiyomori: 'R',
  shi_seimei: 'SR',
  shi_yoichi: 'N',
  // Amber
  ko_guanyu: 'ER',
  ko_zhaoyun: 'SR',
  ko_muneshige: 'SR',
  ko_zhugeliang: 'ER',
  ko_sorin: 'R',
  ko_madai: 'N',
};

export function getWarlordRarity(cardId: string): CardRarity {
  return WARLORD_RARITY[cardId] ?? 'R';
}

// Authentic Eiketsu Taisen Short Stratagems (短計 - Tankei):
// Cheap 1–2 Morale instant tactical bursts usable on a quick cooldown!
const TANKEI_LIBRARY: Record<string, TankeiDef> = {
  knockback: {
    id: 'tk_knockback',
    nameJp: '短計・弾き飛ばし',
    nameEn: 'Tankei: Repulse',
    moraleCost: 1,
    cooldownSec: 8,
    kind: 'knockback',
    descriptionJp: '周囲の敵を吹き飛ばし、攻城ゲージを-25%削る',
    descriptionEn: 'Knock nearby enemies backward and cut their Siege gauge -25%.',
  },
  speed_burst: {
    id: 'tk_speed',
    nameJp: '短計・疾風',
    nameEn: 'Tankei: Gale Dash',
    moraleCost: 1,
    cooldownSec: 8,
    kind: 'speed_burst',
    descriptionJp: '自身の移動速度を4秒間+45%上昇',
    descriptionEn: 'Burst +45% Movement Speed for 4s (great for sudden charges or retreats!).',
  },
  might_flash: {
    id: 'tk_might',
    nameJp: '短計・剛腕',
    nameEn: 'Tankei: Might Flash',
    moraleCost: 2,
    cooldownSec: 10,
    kind: 'might_flash',
    descriptionJp: '自身の武力を5秒間+4上昇',
    descriptionEn: 'Instant +4 Might spike for 5s to win a close clash.',
  },
  fire_bomb: {
    id: 'tk_fire',
    nameJp: '短計・焙烙玉',
    nameEn: 'Tankei: Firebomb',
    moraleCost: 2,
    cooldownSec: 10,
    kind: 'fire_bomb',
    descriptionJp: '周囲の敵に即座に小範囲炎ダメージ',
    descriptionEn: 'Hurl a close-range firebomb dealing instant AoE damage.',
  },
  anti_intercept: {
    id: 'tk_feint',
    nameJp: '短計・見切り',
    nameEn: 'Tankei: Feint',
    moraleCost: 1,
    cooldownSec: 9,
    kind: 'anti_intercept',
    descriptionJp: '4秒間、迎撃無効＆移動速度+20%',
    descriptionEn: '4s Intercept Immunity & +20% Speed to slip past Spears!',
  },
  mini_heal: {
    id: 'tk_heal',
    nameJp: '短計・応急手当',
    nameEn: 'Tankei: Field Mend',
    moraleCost: 1,
    cooldownSec: 9,
    kind: 'mini_heal',
    descriptionJp: '自身の兵力を即座に+22%回復',
    descriptionEn: 'Instantly restore +22% HP mid-fight.',
  },
};

export function getTankeiForCard(cardId: string, unitClass: string): TankeiDef {
  // Deterministic class/warlord mapping so every warlord has a fitting Short Stratagem!
  if (cardId === 'ao_nobunaga' || cardId === 'ao_mitsuhide' || cardId === 'hi_shinsaku' || cardId === 'ko_sorin') {
    return TANKEI_LIBRARY.fire_bomb;
  }
  if (cardId === 'hi_shingen' || cardId === 'hi_yukimura' || cardId === 'ao_sunce' || cardId === 'gen_kenshin') {
    return TANKEI_LIBRARY.anti_intercept;
  }
  if (unitClass === 'cavalry') return TANKEI_LIBRARY.speed_burst;
  if (unitClass === 'spear') return TANKEI_LIBRARY.knockback;
  if (unitClass === 'sword') return TANKEI_LIBRARY.might_flash;
  if (unitClass === 'archer') return TANKEI_LIBRARY.mini_heal;
  return TANKEI_LIBRARY.fire_bomb;
}

// Default starter unlocked cards for Arcade Exploration progression mode
// (Players can also toggle "Free Play: Unlock All 36" anytime!)
export const STARTER_UNLOCKED_IDS: string[] = [
  'ao_nobunaga',
  'ao_toshiie',
  'ao_sunce',
  'ao_ranmaru',
  'ao_ryoma',
  'ao_mitsuhide',
  'hi_shingen',
  'hi_saigo',
  'hi_shinsaku',
  'hi_chiyome',
  'heki_hijikata',
  'heki_tadakatsu',
  'heki_okita',
  'heki_saito',
];
