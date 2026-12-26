import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Lock, Plus, Shield, Sparkles, Trash2 } from 'lucide-react';
import { MAX_DECK_CARDS, MAX_DECK_COST, PRESET_DECKS, validateDeck } from '../data/decks';
import { CLASS_META, FACTION_META, labelBi, TRAIT_META } from '../data/i18n';
import { ARTIFACTS, STYLES } from '../data/stylesAndArtifacts';
import { getTankeiForCard, getWarlordRarity, RARITY_META } from '../data/tankeiAndRarity';
import { WARLORDS } from '../data/warlords';
import { DeckConfig, FactionId, LanguageMode, StyleId, UnitClass, WarlordCard } from '../types/game';

interface DeckBuilderScreenProps {
  currentDeck: DeckConfig;
  lang: LanguageMode;
  unlockedIds: string[];
  freePlayUnlockAll: boolean;
  onSaveDeck: (deck: DeckConfig) => void;
  onBack: () => void;
}

const FACTIONS: FactionId[] = ['ao', 'hi', 'heki', 'gen', 'shi', 'ko'];
const CLASSES: UnitClass[] = ['cavalry', 'spear', 'sword', 'archer', 'gun'];

export const DeckBuilderScreen: React.FC<DeckBuilderScreenProps> = ({
  currentDeck,
  lang,
  unlockedIds,
  freePlayUnlockAll,
  onSaveDeck,
  onBack,
}) => {
  const [cardIds, setCardIds] = useState<string[]>(currentDeck.cardIds);
  const [artifactId, setArtifactId] = useState<string>(currentDeck.artifactId);
  const [preferredStyle, setPreferredStyle] = useState<StyleId>(currentDeck.preferredStyle);
  const [deckName, setDeckName] = useState<string>(currentDeck.nameEn);
  const [filterFaction, setFilterFaction] = useState<FactionId | 'all'>('all');
  const [filterClass, setFilterClass] = useState<UnitClass | 'all'>('all');
  const [inspected, setInspected] = useState<WarlordCard | null>(WARLORDS[0]);

  const validation = useMemo(() => validateDeck(cardIds), [cardIds]);

  const filteredCards = useMemo(() => {
    return WARLORDS.filter((w) => {
      if (filterFaction !== 'all' && w.faction !== filterFaction) return false;
      if (filterClass !== 'all' && w.unitClass !== filterClass) return false;
      return true;
    });
  }, [filterFaction, filterClass]);

  const toggleCard = (card: WarlordCard) => {
    setInspected(card);
    const isLocked = !freePlayUnlockAll && !unlockedIds.includes(card.id);
    if (cardIds.includes(card.id)) {
      setCardIds(cardIds.filter((id) => id !== card.id));
    } else {
      if (isLocked) return;
      if (cardIds.length >= MAX_DECK_CARDS) return;
      if (validation.totalCost + card.cost > MAX_DECK_COST + 0.001) return;
      setCardIds([...cardIds, card.id]);
    }
  };

  const loadPreset = (preset: DeckConfig) => {
    setCardIds([...preset.cardIds]);
    setArtifactId(preset.artifactId);
    setPreferredStyle(preset.preferredStyle);
    setDeckName(preset.nameEn);
  };

  const handleSave = () => {
    if (!validation.valid) return;
    onSaveDeck({
      id: `custom_${Date.now()}`,
      nameJp: deckName || 'カスタムデッキ',
      nameEn: deckName || 'Custom 9.0 Deck',
      cardIds,
      artifactId,
      preferredStyle,
    });
    onBack();
  };

  return (
    <div className="safe-area-pad flex flex-col w-full h-full bg-[#0c0b10] text-stone-100">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-amber-500/25 bg-[#14121b] shrink-0">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs sm:text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{labelBi('戻る', 'Back', lang)}</span>
        </button>

        <div className="text-center">
          <h1 className="font-serif font-black text-base sm:text-xl text-amber-300 tracking-wide">
            {labelBi('デッキ編成 (9.0コスト)', '9.0-COST DECKBUILDER', lang)}
          </h1>
        </div>

        <button
          onClick={handleSave}
          disabled={!validation.valid}
          className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition ${
            validation.valid
              ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-lg shadow-amber-500/25'
              : 'bg-stone-700 text-stone-400 cursor-not-allowed'
          }`}
        >
          <Check className="w-4 h-4" />
          <span>{labelBi('決定', 'Use Deck', lang)}</span>
        </button>
      </header>

      {/* Main Responsive Split */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left/Top: Active Deck Tray + Presets + Artifact/Style */}
        <section className="lg:w-[360px] xl:w-[400px] shrink-0 border-b lg:border-b-0 lg:border-r border-amber-500/20 bg-[#121018] p-3 flex flex-col gap-3 arcade-scroll max-h-[42vh] lg:max-h-none">
          {/* Cost & Max Morale Summary */}
          <div className="rounded-xl bg-[#1a1724] border border-amber-500/30 p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <input
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                className="bg-black/40 border border-stone-700 rounded px-2 py-1 text-xs sm:text-sm font-bold text-amber-100 w-full focus:outline-none focus:border-amber-400"
                placeholder="Deck name..."
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-black/45 p-1.5 border border-stone-800">
                <div className="text-[10px] text-stone-400">{labelBi('総コスト', 'COST', lang)}</div>
                <div
                  className={`text-sm sm:text-base font-black ${
                    validation.totalCost > MAX_DECK_COST ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {validation.totalCost.toFixed(1)} / 9.0
                </div>
              </div>
              <div className="rounded-lg bg-black/45 p-1.5 border border-stone-800">
                <div className="text-[10px] text-stone-400">{labelBi('最大士気', 'MAX MORALE', lang)}</div>
                <div className="text-sm sm:text-base font-black text-sky-300">
                  {validation.maxMorale}.0
                </div>
                <div className="text-[9px] text-stone-400">
                  {validation.factions.length <= 1
                    ? 'Mono-Faction'
                    : `${validation.factions.length} Factions`}
                </div>
              </div>
              <div className="rounded-lg bg-black/45 p-1.5 border border-stone-800">
                <div className="text-[10px] text-stone-400">{labelBi('昂揚ボーナス', 'UPLIFT', lang)}</div>
                <div className="text-sm sm:text-base font-black text-emerald-300">
                  +{validation.startingBonusMorale.toFixed(1)}
                </div>
              </div>
            </div>

            {/* Selected Cards Strip */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {cardIds.map((id) => {
                const c = WARLORDS.find((w) => w.id === id);
                if (!c) return null;
                const f = FACTION_META[c.faction];
                return (
                  <button
                    key={id}
                    onClick={() => toggleCard(c)}
                    style={{ backgroundColor: f.bg, borderColor: f.border }}
                    className="group relative flex items-center gap-1.5 px-2 py-1 rounded-lg border text-left hover:brightness-125"
                    title="Click to remove"
                  >
                    <span className="font-serif font-black text-sm text-amber-200">
                      {c.emblemKanji}
                    </span>
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">
                        {lang === 'en' ? c.nameEn : c.nameJp}
                      </div>
                      <div className="text-[9px] text-stone-300">
                        {c.cost.toFixed(1)} • {CLASS_META[c.unitClass].shortJp} • 武{c.might}/知{c.intel}
                      </div>
                    </div>
                    <Trash2 className="w-3 h-3 text-red-300 opacity-60 group-hover:opacity-100" />
                  </button>
                );
              })}
              {cardIds.length === 0 && (
                <div className="text-xs text-stone-400 italic py-2">
                  Tap warlords on the right to add them (max 9.0 cost).
                </div>
              )}
            </div>

            {validation.errors.length > 0 && (
              <div className="mt-2 text-xs text-red-400 font-semibold">
                {validation.errors.join(' ')}
              </div>
            )}
          </div>

          {/* Preset Decks Quick Load */}
          <div>
            <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1.5">
              {labelBi('おすすめプリセット', 'Preset Starter Decks', lang)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_DECKS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p)}
                  className="px-2.5 py-1 rounded-lg bg-stone-800/90 hover:bg-amber-500/20 border border-stone-700 hover:border-amber-400/50 text-[11px] font-semibold text-stone-200"
                >
                  {lang === 'jp' ? p.nameJp : p.nameEn.split(' (')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Artifact & Default Style */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            <div>
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                {labelBi('戦器選択', 'Battle Art (Senki)', lang)}
              </div>
              <div className="flex items-center gap-2">
                <img
                  src={`./art/artifacts/${artifactId}.jpg`}
                  alt="Battle Art"
                  className="w-10 h-10 rounded-lg object-cover border border-amber-400/50 shrink-0"
                />
                <select
                  value={artifactId}
                  onChange={(e) => setArtifactId(e.target.value)}
                  className="w-full rounded-lg bg-[#1a1724] border border-stone-700 px-2.5 py-1.5 text-xs font-semibold text-stone-100"
                >
                  {ARTIFACTS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nameJp} — {a.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[10px] text-stone-400 mt-1">
                {ARTIFACTS.find((a) => a.id === artifactId)?.descriptionEn}
              </p>
            </div>

            <div>
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-purple-400" />
                {labelBi('初期流派', 'Default Style (Ryuuha)', lang)}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {STYLES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setPreferredStyle(s.id)}
                    style={{
                      borderColor: preferredStyle === s.id ? s.color : undefined,
                    }}
                    className={`py-1.5 px-1 rounded-lg border text-center text-[10px] font-bold transition ${
                      preferredStyle === s.id
                        ? 'bg-stone-800 text-white'
                        : 'bg-black/30 border-stone-800 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <div>{s.nameJp.replace('流派', '')}</div>
                    <div className="text-[9px] opacity-80">{s.nameEn.replace(' Style', '')}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Inspected Card Detail Panel (Desktop) */}
          {inspected && (
            <div className="hidden lg:block rounded-xl bg-black/45 border border-stone-700/70 p-3 mt-auto">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs text-stone-400">
                    {inspected.eraJp} • {inspected.titleEn}
                  </div>
                  <div className="font-serif font-black text-lg text-amber-200">
                    {inspected.nameJp} <span className="text-sm font-sans text-stone-300">{inspected.nameEn}</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-black">
                  Cost {inspected.cost.toFixed(1)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {inspected.traits.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-stone-800 border border-stone-700"
                    style={{ color: TRAIT_META[t].color }}
                    title={TRAIT_META[t].descEn}
                  >
                    {TRAIT_META[t].jp} {TRAIT_META[t].en}
                  </span>
                ))}
              </div>
              <div className="mt-2.5 p-2 rounded-lg bg-[#191624] border border-amber-500/25">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>
                    計略: {inspected.stratagem.nameJp} ({inspected.stratagem.nameEn})
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                    士気 {inspected.stratagem.moraleCost}
                  </span>
                </div>
                <p className="text-[11px] text-stone-300 mt-1">{inspected.stratagem.descriptionEn}</p>
              </div>
            </div>
          )}
        </section>

        {/* Right/Bottom: Warlord Catalog */}
        <section className="flex-1 min-h-0 flex flex-col p-3 overflow-hidden">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-1.5 mb-3 shrink-0">
            <button
              onClick={() => setFilterFaction('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                filterFaction === 'all'
                  ? 'bg-amber-500 text-black border-amber-400'
                  : 'bg-stone-900 text-stone-300 border-stone-700'
              }`}
            >
              All ({WARLORDS.length})
            </button>
            {FACTIONS.map((fid) => {
              const f = FACTION_META[fid];
              return (
                <button
                  key={fid}
                  onClick={() => setFilterFaction(fid)}
                  style={{
                    borderColor: filterFaction === fid ? f.color : undefined,
                    backgroundColor: filterFaction === fid ? f.bg : undefined,
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                    filterFaction === fid ? 'text-white' : 'bg-stone-900 text-stone-400 border-stone-800'
                  }`}
                >
                  {f.kanji} {f.nameEn.split(' ')[0]}
                </button>
              );
            })}

            <div className="w-px h-5 bg-stone-700 mx-1 hidden sm:block" />

            <button
              onClick={() => setFilterClass('all')}
              className={`px-2 py-1 rounded-lg text-xs font-bold border ${
                filterClass === 'all'
                  ? 'bg-stone-200 text-black border-white'
                  : 'bg-stone-900 text-stone-400 border-stone-800'
              }`}
            >
              All Classes
            </button>
            {CLASSES.map((cls) => (
              <button
                key={cls}
                onClick={() => setFilterClass(cls)}
                className={`px-2 py-1 rounded-lg text-xs font-bold border ${
                  filterClass === cls
                    ? 'bg-sky-600 text-white border-sky-400'
                    : 'bg-stone-900 text-stone-400 border-stone-800'
                }`}
              >
                {CLASS_META[cls].shortJp} {CLASS_META[cls].en}
              </button>
            ))}
          </div>

          {/* Cards Grid */}
          <div className="flex-1 arcade-scroll grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 pb-6 content-start">
            {filteredCards.map((card) => {
              const inDeck = cardIds.includes(card.id);
              const isLocked = !freePlayUnlockAll && !unlockedIds.includes(card.id);
              const tooExpensive = !inDeck && validation.totalCost + card.cost > MAX_DECK_COST + 0.001;
              const f = FACTION_META[card.faction];
              const rarity = getWarlordRarity(card.id);
              const rMeta = RARITY_META[rarity];
              const tankei = getTankeiForCard(card.id, card.unitClass);
              return (
                <div
                  key={card.id}
                  onClick={() => toggleCard(card)}
                  onMouseEnter={() => setInspected(card)}
                  style={{
                    borderColor: inDeck ? '#fbbf24' : f.border,
                    background: `linear-gradient(155deg, ${f.bg} 0%, #121018 100%)`,
                    boxShadow: inDeck ? '0 0 16px rgba(251,191,36,0.35)' : rMeta.foilGlow,
                  }}
                  className={`relative rounded-xl border-2 overflow-hidden cursor-pointer transition flex flex-col justify-between ${
                    inDeck
                      ? 'ring-2 ring-amber-400/70'
                      : isLocked || tooExpensive
                      ? 'opacity-45 hover:opacity-70'
                      : 'hover:brightness-115'
                  }`}
                >
                  {/* Full-Art Warlord Portrait Header */}
                  <div className="relative h-24 sm:h-28 w-full overflow-hidden bg-black">
                    <img
                      src={`./art/warlords/${card.id}.jpg`}
                      alt={card.nameEn}
                      className={`w-full h-full object-cover object-top ${isLocked ? 'grayscale' : ''}`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121018] via-transparent to-black/45" />
                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-black shadow"
                        style={{ backgroundColor: rMeta.badgeBg, color: rMeta.badgeText }}
                      >
                        {rarity}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-black/75 text-stone-100 text-[9px] font-bold">
                        {CLASS_META[card.unitClass].jp}
                      </span>
                    </div>
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-amber-300 text-[11px] font-black border border-amber-400/40">
                      {card.cost.toFixed(1)}
                    </span>
                    <div className="absolute bottom-1 left-2 right-2 flex items-end justify-between">
                      <div className="leading-tight min-w-0">
                        <div className="font-serif font-black text-sm text-white drop-shadow truncate">
                          {lang === 'en' ? card.nameEn : card.nameJp}
                        </div>
                        <div className="text-[10px] text-amber-200/90 truncate">
                          {lang === 'bilingual' ? card.nameEn : card.eraEn}
                        </div>
                      </div>
                      <span className="flex items-center gap-1 text-[11px] font-black bg-black/70 px-1.5 py-0.5 rounded shrink-0">
                        <span className="text-amber-300">武{card.might}</span>
                        <span className="text-sky-300">知{card.intel}</span>
                      </span>
                    </div>
                  </div>

                  <div className="p-2 flex-1 flex flex-col justify-between">
                    {/* Traits */}
                    <div className="flex flex-wrap gap-1">
                      {card.traits.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded bg-black/50 text-[9px] font-bold"
                          style={{ color: TRAIT_META[t].color }}
                        >
                          {TRAIT_META[t].jp} {TRAIT_META[t].en}
                        </span>
                      ))}
                    </div>

                    {/* Stratagem + Short Stratagem Preview */}
                    <div className="mt-1.5 pt-1.5 border-t border-white/10 text-[10px] leading-snug">
                      <div className="flex justify-between font-bold text-amber-200">
                        <span className="truncate">{card.stratagem.nameJp}</span>
                        <span className="text-sky-300 shrink-0 ml-1">士気{card.stratagem.moraleCost}</span>
                      </div>
                      <div className="text-stone-400 line-clamp-2 mt-0.5">
                        {card.stratagem.descriptionEn}
                      </div>
                      <div className="mt-1 text-[9px] text-orange-300 font-bold truncate">
                        {tankei.nameJp} (士気{tankei.moraleCost})
                      </div>
                    </div>

                    {/* Selected / Locked Indicator */}
                    <div className="mt-1.5 flex items-center justify-end">
                      {inDeck ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-300">
                          <Check className="w-3.5 h-3.5" /> IN DECK
                        </span>
                      ) : isLocked ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-400">
                          <Lock className="w-3 h-3" /> Unlock in 探索
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-400">
                          <Plus className="w-3.5 h-3.5" /> Add
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
