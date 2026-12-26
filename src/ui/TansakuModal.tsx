import React, { useState } from 'react';
import { Check, Lock, Sparkles, Unlock, X } from 'lucide-react';
import { CLASS_META, FACTION_META, labelBi } from '../data/i18n';
import { getWarlordRarity, RARITY_META } from '../data/tankeiAndRarity';
import { WARLORDS } from '../data/warlords';
import { getWarlordQuote } from '../data/warlordQuotes';
import { LanguageMode, WarlordCard } from '../types/game';

interface TansakuModalProps {
  lang: LanguageMode;
  enBalance: number;
  unlockedIds: string[];
  freePlayUnlockAll: boolean;
  onToggleFreePlay: () => void;
  onSpendEnForCard: (cardId: string, cost: number) => void;
  onExploreDraw: (drawnCard: WarlordCard, isDuplicate: boolean) => void;
  onClose: () => void;
}

const EXPLORE_COST = 80;

export const TansakuModal: React.FC<TansakuModalProps> = ({
  lang,
  enBalance,
  unlockedIds,
  freePlayUnlockAll,
  onToggleFreePlay,
  onSpendEnForCard,
  onExploreDraw,
  onClose,
}) => {
  const [drawnResult, setDrawnResult] = useState<{ card: WarlordCard; isDuplicate: boolean } | null>(
    null
  );

  const handleExplore = () => {
    if (enBalance < EXPLORE_COST) return;
    // Prefer unowned cards 75% of the time so exploration feels rewarding!
    const unowned = WARLORDS.filter((w) => !unlockedIds.includes(w.id));
    const pool = unowned.length > 0 && Math.random() < 0.78 ? unowned : WARLORDS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    const isDuplicate = unlockedIds.includes(picked.id);
    setDrawnResult({ card: picked, isDuplicate });
    onExploreDraw(picked, isDuplicate);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl h-[90dvh] rounded-2xl border-2 border-amber-400/55 bg-[#12101a] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-stone-800 bg-[#191525]">
          <div>
            <h2 className="font-serif font-black text-lg sm:text-xl text-amber-200 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              {labelBi('探索 & 縁ショップ (武将収集)', 'CARD EXPLORATION (探索) & EN SHOP', lang)}
            </h2>
            <p className="text-[11px] text-stone-400">
              Collected: <strong className="text-white">{unlockedIds.length} / {WARLORDS.length}</strong> • Earn 縁 (En) from AI Battles, Dojo Drills &amp; Gunyuuden!
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-xs sm:text-sm font-black text-amber-300">
              {enBalance} 縁 (En)
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 arcade-scroll p-4 space-y-4">
          {/* Free Play Practice Switch + Arcade Print Machine */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 rounded-xl border border-amber-500/35 bg-gradient-to-br from-[#1f172b] to-[#12101a] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-black text-amber-300 uppercase tracking-wider">
                  SEGA ARCADE EXPLORATION TERMINAL (探索)
                </div>
                <p className="text-xs text-stone-300 mt-1">
                  Draw a random historical warlord card to add to your collection! Duplicates automatically convert into +35 縁 (En) just like the arcade printer.
                </p>
              </div>
              <button
                onClick={handleExplore}
                disabled={enBalance < EXPLORE_COST}
                className={`w-full py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition ${
                  enBalance >= EXPLORE_COST
                    ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-black shadow-lg shadow-amber-500/25 hover:brightness-110 active:scale-[0.99]'
                    : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>探索する • EXPLORE &amp; PRINT CARD ({EXPLORE_COST} 縁)</span>
              </button>
            </div>

            <div className="md:col-span-5 rounded-xl border border-sky-500/30 bg-[#121724] p-4 flex flex-col justify-between gap-2">
              <div>
                <div className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                  {freePlayUnlockAll ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  PRACTICE FREE-PLAY MODE
                </div>
                <p className="text-[11px] text-stone-300 mt-1">
                  Keep <strong>Unlock All 36 Cards</strong> ON to test any deck immediately, or turn it OFF for authentic arcade collection progression!
                </p>
              </div>
              <button
                onClick={onToggleFreePlay}
                className={`w-full py-2 rounded-lg text-xs font-black border transition ${
                  freePlayUnlockAll
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-stone-800 border-stone-600 text-stone-200'
                }`}
              >
                {freePlayUnlockAll ? '✓ Free Play: ALL 36 UNLOCKED' : 'Arcade Progression Mode (Owned Only)'}
              </button>
            </div>
          </div>

          {/* Dramatic Drawn Card Reveal Banner */}
          {drawnResult && (
            <div
              className="rounded-2xl border-2 p-4 flex flex-col sm:flex-row items-center gap-4 bg-gradient-to-r from-[#1d142a] via-[#171324] to-[#141724] shadow-2xl"
              style={{
                borderColor: FACTION_META[drawnResult.card.faction].color,
                boxShadow: RARITY_META[getWarlordRarity(drawnResult.card.id)].foilGlow,
              }}
            >
              <img
                src={`./art/warlords/${drawnResult.card.id}.jpg`}
                alt={drawnResult.card.nameEn}
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl object-cover border-2 border-amber-300 shadow-lg"
              />
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <span
                    className="px-2 py-0.5 rounded text-xs font-black"
                    style={{
                      backgroundColor: RARITY_META[getWarlordRarity(drawnResult.card.id)].badgeBg,
                      color: RARITY_META[getWarlordRarity(drawnResult.card.id)].badgeText,
                    }}
                  >
                    {getWarlordRarity(drawnResult.card.id)}
                  </span>
                  <span className="text-xs font-bold text-amber-300">
                    {drawnResult.isDuplicate ? 'DUPLICATE (+35 縁 REFUNDED!)' : '★ NEW WARLORD UNLOCKED!'}
                  </span>
                </div>
                <div className="font-serif font-black text-2xl text-white mt-1">
                  {drawnResult.card.nameJp}{' '}
                  <span className="text-base font-sans text-amber-200">{drawnResult.card.nameEn}</span>
                </div>
                <div className="text-xs italic text-amber-100/90 mt-0.5">
                  「{getWarlordQuote(drawnResult.card.id).jp}」 — {getWarlordQuote(drawnResult.card.id).en}
                </div>
                <div className="text-xs text-stone-300 mt-1">
                  Cost {drawnResult.card.cost.toFixed(1)} • {CLASS_META[drawnResult.card.unitClass].jp} • 武{drawnResult.card.might} / 知{drawnResult.card.intel} • 計略: {drawnResult.card.stratagem.nameJp}
                </div>
              </div>
            </div>
          )}

          {/* Direct 縁 (En) Exchange Grid */}
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-stone-400 mb-2">
              縁交換所 • Direct En Exchange ({WARLORDS.length} Warlords)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {WARLORDS.map((w) => {
                const owned = unlockedIds.includes(w.id);
                const rarity = getWarlordRarity(w.id);
                const rMeta = RARITY_META[rarity];
                const canBuy = !owned && enBalance >= rMeta.enCost;
                return (
                  <div
                    key={w.id}
                    className={`rounded-xl border overflow-hidden flex flex-col bg-[#16131f] ${
                      owned ? 'border-emerald-500/45' : 'border-stone-800'
                    }`}
                  >
                    <div className="relative h-20 overflow-hidden bg-black">
                      <img
                        src={`./art/warlords/${w.id}.jpg`}
                        alt={w.nameEn}
                        className={`w-full h-full object-cover object-top ${owned ? '' : 'opacity-45 grayscale'}`}
                      />
                      <span
                        className="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-black"
                        style={{ backgroundColor: rMeta.badgeBg, color: rMeta.badgeText }}
                      >
                        {rarity}
                      </span>
                      <span className="absolute top-1 right-1 px-1 rounded bg-black/75 text-[9px] font-bold text-amber-300">
                        {w.cost.toFixed(1)}
                      </span>
                    </div>
                    <div className="p-1.5 flex-1 flex flex-col justify-between">
                      <div className="text-[11px] font-bold text-white truncate">
                        {lang === 'en' ? w.nameEn : w.nameJp}
                      </div>
                      {owned ? (
                        <div className="mt-1 text-[10px] font-black text-emerald-400 flex items-center gap-0.5">
                          <Check className="w-3 h-3" /> Owned
                        </div>
                      ) : (
                        <button
                          onClick={() => onSpendEnForCard(w.id, rMeta.enCost)}
                          disabled={!canBuy}
                          className={`mt-1 w-full py-1 rounded text-[10px] font-black ${
                            canBuy
                              ? 'bg-amber-500 hover:bg-amber-400 text-black'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                          }`}
                        >
                          {rMeta.enCost} 縁
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
