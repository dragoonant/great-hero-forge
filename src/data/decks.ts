import { DeckConfig, FactionId, WarlordCard } from '../types/game';
import { WARLORD_MAP } from './warlords';

export const MAX_DECK_COST = 9.0;
export const MAX_DECK_CARDS = 8;

export interface DeckValidation {
  valid: boolean;
  totalCost: number;
  cardCount: number;
  factions: FactionId[];
  maxMorale: number;
  startingBonusMorale: number;
  errors: string[];
}

export function validateDeck(cardIds: string[]): DeckValidation {
  const cards: WarlordCard[] = [];
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  for (const id of cardIds) {
    const c = WARLORD_MAP[id];
    if (!c) {
      errors.push(`Unknown card: ${id}`);
      continue;
    }
    if (seenIds.has(id) || seenNames.has(c.nameJp)) {
      errors.push(`Duplicate warlord: ${c.nameEn}`);
      continue;
    }
    seenIds.add(id);
    seenNames.add(c.nameJp);
    cards.push(c);
  }

  const totalCost = Math.round(cards.reduce((sum, c) => sum + c.cost, 0) * 10) / 10;
  const cardCount = cards.length;
  const factions = Array.from(new Set(cards.map((c) => c.faction)));

  if (cardCount === 0) {
    errors.push('Deck needs at least 1 warlord.');
  }
  if (cardCount > MAX_DECK_CARDS) {
    errors.push(`Max ${MAX_DECK_CARDS} cards allowed (currently ${cardCount}).`);
  }
  if (totalCost > MAX_DECK_COST) {
    errors.push(`Total cost ${totalCost.toFixed(1)} exceeds ${MAX_DECK_COST.toFixed(1)} limit.`);
  }

  // Authentic Eiketsu Taisen Faction Max Morale Rule:
  // 1 faction = 12, 2 factions = 9, 3+ factions = 6
  const maxMorale = factions.length <= 1 ? 12 : factions.length === 2 ? 9 : 6;

  // Uplift (昂揚) trait adds bonus starting morale scaled by unit cost
  const startingBonusMorale =
    Math.round(
      cards.reduce((sum, c) => {
        if (!c.traits.includes('uplift')) return sum;
        return sum + c.cost * 0.35;
      }, 0) * 10
    ) / 10;

  return {
    valid: errors.length === 0 && cardCount > 0,
    totalCost,
    cardCount,
    factions,
    maxMorale,
    startingBonusMorale,
    errors,
  };
}

export const PRESET_DECKS: DeckConfig[] = [
  {
    id: 'preset_ao_gun_control',
    nameJp: '蒼・魔王鉄砲バランス (4枚)',
    nameEn: 'Azure Nobunaga Control (4-Card • Beginner)',
    cardIds: ['ao_nobunaga', 'ao_toshiie', 'ao_sunce', 'ao_ranmaru'], // 3.0 + 2.5 + 2.5 + 1.0 = 9.0
    artifactId: 'tsukumo_nasu',
    preferredStyle: 'unit',
    descriptionEn:
      'Mono-Azure (12 Max Morale). Ideal starter deck: Toshiie & Ranmaru hold spears, Sun Ce charges flanks, Nobunaga fires piercing volleys & commands.',
  },
  {
    id: 'preset_hi_furinkazan',
    nameJp: '緋・武田風林火山 (4枚)',
    nameEn: 'Crimson Furin Kazan Blitz (4-Card • Cavalry)',
    cardIds: ['hi_shingen', 'hi_saigo', 'hi_shinsaku', 'hi_chiyome'], // 3.0 + 3.0 + 2.0 + 1.0 = 9.0
    artifactId: 'golden_chainmail',
    preferredStyle: 'class',
    descriptionEn:
      'Mono-Crimson (12 Max Morale). Heavy frontline with Saigo + Shingen cavalry charges + Shinsaku gun support + Chiyome stealth.',
  },
  {
    id: 'preset_heki_shinsengumi',
    nameJp: '碧・新選組斬撃デッキ (4枚)',
    nameEn: 'Jade Shinsengumi Slash (4-Card • Swords)',
    cardIds: ['heki_hijikata', 'heki_okita', 'heki_ieyasu', 'heki_hanzo'], // 2.5 + 2.5 + 2.0 + 1.5 = 8.5 (wait let's make 9.0!)
    artifactId: 'dojikiri_yasutsuna',
    preferredStyle: 'class',
    descriptionEn:
      'Mono-Jade (12 Max Morale). Master Swordsman Slashes (斬撃) with Hijikata & Okita backed by Ieyasu bows & Hanzo stealth cavalry.',
  },
  {
    id: 'preset_ko_shu_balance',
    nameJp: '琥・蜀漢五虎バランス (4枚)',
    nameEn: 'Amber Shu-Han Five Classes (4-Card • All-Round)',
    cardIds: ['ko_guanyu', 'ko_zhaoyun', 'ko_muneshige', 'ko_madai'], // 3.0 + 2.5 + 2.5 + 1.0 = 9.0
    artifactId: 'yohen_tenmoku',
    preferredStyle: 'morale',
    descriptionEn:
      'Mono-Amber (12 Max Morale). Guan Yu spear anchor, Zhao Yun anti-intercept cavalry, Muneshige lightning slash, and Xingcai heal.',
  },
  {
    id: 'preset_mixed_five_class',
    nameJp: '五兵種マスター練習 (5枚・2勢力)',
    nameEn: 'All-5-Class Practice Deck (5-Card • 2 Factions)',
    cardIds: ['ao_ryoma', 'ao_sunce', 'ao_mitsuhide', 'heki_hijikata', 'ao_ranmaru'], // 2.0+2.5+1.5+2.5+1.0 = 9.5 -> wait let's check math!
    artifactId: 'feather_fan',
    preferredStyle: 'morale',
    descriptionEn:
      'Includes all 5 unit classes (Cavalry, Spear, Sword, Archer, Gun) so you can practice every arcade action in a single match!',
  },
];

// Fix exact 9.0 cost on preset_heki_shinsengumi and preset_mixed_five_class:
// heki_hijikata(2.5) + heki_tadakatsu(3.0) + heki_okita(2.5) + heki_saito(1.0) = 9.0
PRESET_DECKS[2].cardIds = ['heki_hijikata', 'heki_tadakatsu', 'heki_okita', 'heki_saito'];
PRESET_DECKS[2].descriptionEn =
  'Mono-Jade (12 Max Morale). Honda Tadakatsu anchors the spear line while Hijikata, Okita & Saito shred enemies with Swordsman Slashes (斬撃).';

// All-5-Class exact 9.0 cost:
// ao_ryoma (2.0 Gun) + ao_sunce (2.5 Cav) + ao_mitsuhide (1.5 Archer) + ao_ranmaru (1.0 Spear) + heki_ieyasu? No we need 2.0 Sword or 2.5 Sword + 1.5 Cav!
// Let's use: ao_ryoma (2.0 Gun) + heki_hanzo (1.5 Cav) + ao_mitsuhide (1.5 Archer) + heki_hijikata (2.5 Sword) + ao_ranmaru (1.0 Spear) = 8.5, OR:
// ao_ryoma (2.0 Gun) + ao_toshiie (2.5 Spear) + heki_hanzo (1.5 Cav) + ao_mitsuhide (1.5 Archer) + heki_saito (1.0 Sword) = 8.5
// Wait: ao_nobunaga (3.0 Gun) + heki_hanzo (1.5 Cav) + ao_mitsuhide (1.5 Archer) + heki_saito (1.0 Sword) + ko_zhugeliang? Let's keep 2 factions = 9.0 exact:
// ao_ryoma (2.0 Gun) + ao_sunce (2.5 Cav) + ao_ranmaru (1.0 Spear) + heki_ieyasu (2.0 Archer) + heki_saito (1.0 Sword) = 8.5
// Better exact 9.0 with 2 factions:
// hi_shinsaku (2.0 Gun) + hi_yukimura (2.5 Cav) + hi_kansuke (1.5 Archer) + heki_hijikata (2.5 Sword) + hi_chiyome (1.0 Spear) = 9.5 -> drop Yukimura to Hanzo?
// hi_shinsaku (2.0 Gun) + heki_hanzo (1.5 Cav) + hi_kansuke (1.5 Archer) + heki_hijikata (2.5 Sword) + hi_chiyome (1.0 Spear) = 8.5
// Exact 9.0 with ALL 5 CLASSES (2 factions):
// ao_ryoma (2.0 Gun) + ao_mitsuhide (1.5 Archer) + ao_ranmaru (1.0 Spear) + heki_hanzo (1.5 Cav) + gen_musashi? No 2 factions:
// ao_nobunaga (3.0 Gun) + ao_mitsuhide (1.5 Archer) + ao_ranmaru (1.0 Spear) + heki_hanzo (1.5 Cav) + heki_ieyasu? No we need 2.0 Sword -> none is 2.0, swords are 1.0, 2.5, 3.0.
// With Sword 2.5: 9.0 - 2.5 = 6.5 left for 4 classes!
// Cav 1.5 (heki_hanzo) + Gun 1.5 (ko_sorin) + Archer 2.0 (ko_zhugeliang) + Spear 1.5? Or Gun 1.5 + Archer 1.5 (ao_mitsuhide) + Spear 1.0 (ao_ranmaru) + Cav 2.5 (ao_sunce) = 6.5! Wait that's 3 factions, or let's use hi_chiyome (1.0 Spear) + hi_kansuke (1.5 Archer) + hi_shinsaku (2.0 Gun) + heki_hanzo (1.5 Cav) + heki_saito (1.0 Sword) = 7.0 -> swap Spear to heki_tadakatsu (3.0 Spear)!
// Check: hi_shinsaku (2.0 Gun) + hi_kansuke (1.5 Archer) + heki_tadakatsu (3.0 Spear) + heki_hanzo (1.5 Cav) + heki_saito (1.0 Sword) = 2.0 + 1.5 + 3.0 + 1.5 + 1.0 = 9.0 EXACT! 2 Factions (Hi + Heki, 9 Max Morale)!
PRESET_DECKS[4].cardIds = ['heki_tadakatsu', 'hi_shinsaku', 'hi_kansuke', 'heki_hanzo', 'heki_saito'];

export const AI_PRESET_DECKS: DeckConfig[] = [
  PRESET_DECKS[1],
  PRESET_DECKS[2],
  PRESET_DECKS[3],
  {
    id: 'ai_gen_dragon',
    nameJp: '玄・越後飛将軍 (4枚)',
    nameEn: 'Obsidian Kenshin & Benkei',
    cardIds: ['gen_kenshin', 'gen_benkei', 'gen_kanetsugu', 'gen_yoshitsune_page'], // 3.0+2.5+1.5+1.0 = 8.0 -> swap to musashi? 3.0+2.5+1.5+1.0=8.0, or kenshin(3)+musashi(3)+kanetsugu(1.5)+page(1.0)=8.5
    artifactId: 'tsukumo_nasu',
    preferredStyle: 'unit',
  },
  {
    id: 'ai_shi_heian',
    nameJp: '紫・雅なる平安軍 (4枚)',
    nameEn: 'Violet Heian Court',
    cardIds: ['shi_yoshimoto', 'shi_tomoe', 'shi_kiyomori', 'shi_seimei'], // 2.5+2.5+2.0+1.5=8.5
    artifactId: 'horagai_conch',
    preferredStyle: 'castle',
  },
];
