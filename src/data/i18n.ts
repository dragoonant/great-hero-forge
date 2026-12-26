import { FactionId, LanguageMode, TraitId, UnitClass } from '../types/game';

export const FACTION_META: Record<
  FactionId,
  {
    kanji: string;
    nameEn: string;
    eraSummaryEn: string;
    color: string;
    bg: string;
    border: string;
    glow: string;
  }
> = {
  ao: {
    kanji: '蒼',
    nameEn: 'Azure (Ao)',
    eraSummaryEn: 'Oda, Bakumatsu Tosa & Three Kingdoms Wu',
    color: '#38bdf8',
    bg: '#0c2740',
    border: '#0284c7',
    glow: 'rgba(56, 189, 248, 0.45)',
  },
  hi: {
    kanji: '緋',
    nameEn: 'Crimson (Hi)',
    eraSummaryEn: 'Takeda, Choshu/Satsuma & Imperial',
    color: '#f87171',
    bg: '#3f1218',
    border: '#dc2626',
    glow: 'rgba(248, 113, 113, 0.45)',
  },
  heki: {
    kanji: '碧',
    nameEn: 'Jade (Heki)',
    eraSummaryEn: 'Shinsengumi, Tokugawa & Hojo',
    color: '#34d399',
    bg: '#0b2e26',
    border: '#059669',
    glow: 'rgba(52, 211, 153, 0.45)',
  },
  gen: {
    kanji: '玄',
    nameEn: 'Obsidian (Gen)',
    eraSummaryEn: 'Uesugi, Minamoto & Lu Bu Vanguard',
    color: '#a78bfa',
    bg: '#1e1635',
    border: '#7c3aed',
    glow: 'rgba(167, 139, 250, 0.45)',
  },
  shi: {
    kanji: '紫',
    nameEn: 'Violet (Shi)',
    eraSummaryEn: 'Heian Court, Imagawa & Ashikaga',
    color: '#e879f9',
    bg: '#331238',
    border: '#c026d3',
    glow: 'rgba(232, 121, 249, 0.45)',
  },
  ko: {
    kanji: '琥',
    nameEn: 'Amber (Ko)',
    eraSummaryEn: 'Three Kingdoms Shu/Han & Otomo',
    color: '#fbbf24',
    bg: '#3b2508',
    border: '#d97706',
    glow: 'rgba(251, 191, 36, 0.45)',
  },
};

export const CLASS_META: Record<
  UnitClass,
  {
    jp: string;
    en: string;
    shortJp: string;
    actionJp: string;
    actionEn: string;
    controlHint: string;
    speedRating: number;
    siegeRating: number;
  }
> = {
  cavalry: {
    jp: '騎兵',
    en: 'Cavalry',
    shortJp: '騎',
    actionJp: '突撃',
    actionEn: 'Charge',
    controlHint: 'Slide steadily in a line to build red aura → slam into enemies. Avoid enemy Spears!',
    speedRating: 5,
    siegeRating: 1,
  },
  spear: {
    jp: '槍兵',
    en: 'Spearman',
    shortJp: '槍',
    actionJp: '槍撃 / 迎撃',
    actionEn: 'Thrust / Intercept',
    controlHint: 'Face enemy Cavalry to auto-Intercept (迎撃). Quick flick (or W) launches Spear Thrust!',
    speedRating: 2,
    siegeRating: 5,
  },
  sword: {
    jp: '剣豪',
    en: 'Swordsman',
    shortJp: '剣',
    actionJp: '斬撃',
    actionEn: 'Slash',
    controlHint: 'Swirl card (or Right-Click / S) to unleash a wide AoE sword slash around you!',
    speedRating: 3,
    siegeRating: 4,
  },
  archer: {
    jp: '弓兵',
    en: 'Archer',
    shortJp: '弓',
    actionJp: '走射',
    actionEn: 'Run & Shoot',
    controlHint: 'Auto-fires when stationary. Keep sliding steadily to enter faster Run-and-Shoot!',
    speedRating: 3,
    siegeRating: 3,
  },
  gun: {
    jp: '鉄砲隊',
    en: 'Gunner',
    shortJp: '鉄',
    actionJp: '射撃',
    actionEn: 'Volley',
    controlHint: 'When ammo is full, flick card (or Right-Click / D) to lock on and fire a 3-round burst!',
    speedRating: 2,
    siegeRating: 3,
  },
};

export const TRAIT_META: Record<
  TraitId,
  { jp: string; en: string; descEn: string; color: string }
> = {
  ambush: {
    jp: '伏兵',
    en: 'Ambush',
    descEn: 'Starts hidden & slow; bursts on first contact for Int-difference damage.',
    color: '#c084fc',
  },
  fence: {
    jp: '防柵',
    en: 'Fence',
    descEn: 'Spawns a wooden barricade in front of starting position.',
    color: '#d97706',
  },
  uplift: {
    jp: '昂揚',
    en: 'Uplift',
    descEn: 'Starts the match with bonus Morale (+0.5 per unit cost tier).',
    color: '#38bdf8',
  },
  revive: {
    jp: '復活',
    en: 'Revive',
    descEn: 'Reduces defeat respawn timer by 35%.',
    color: '#34d399',
  },
  spirit: {
    jp: '気合',
    en: 'Spirit',
    descEn: 'Slowly recovers red/recoverable HP when not taking ranged fire.',
    color: '#fb7185',
  },
  stealth: {
    jp: '忍',
    en: 'Stealth',
    descEn: 'Invisible while far from enemy units and the enemy castle.',
    color: '#94a3b8',
  },
  vanguard: {
    jp: '先陣',
    en: 'Vanguard',
    descEn: 'Gains +2 Might & +2 Intel for the first 15 counts of battle.',
    color: '#facc15',
  },
};

export function labelBi(jp: string, en: string, mode: LanguageMode): string {
  if (mode === 'jp') return jp;
  if (mode === 'en') return en;
  return `${jp} ${en}`;
}
