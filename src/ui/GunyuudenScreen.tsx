import React from 'react';
import { ArrowLeft, CheckCircle2, MapPin, Play, Sparkles, Swords } from 'lucide-react';
import { labelBi } from '../data/i18n';
import { getMapById, GUNYUUDEN_CHAPTERS, GunyuudenChapter } from '../data/mapsAndCampaigns';
import { getWarlordById } from '../data/warlords';
import { LanguageMode } from '../types/game';

interface GunyuudenScreenProps {
  lang: LanguageMode;
  clearedChapters: string[];
  enBalance: number;
  onStartChapter: (chapter: GunyuudenChapter) => void;
  onBack: () => void;
}

export const GunyuudenScreen: React.FC<GunyuudenScreenProps> = ({
  lang,
  clearedChapters,
  enBalance,
  onStartChapter,
  onBack,
}) => {
  return (
    <div className="safe-area-pad flex flex-col w-full h-full bg-[#0b0a10] text-stone-100">
      <header className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-amber-500/30 bg-[#151220]">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs sm:text-sm font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{labelBi('戻る', 'Lobby', lang)}</span>
        </button>

        <div className="text-center">
          <h1 className="font-serif font-black text-lg sm:text-2xl text-amber-200 tracking-wide">
            {labelBi('群雄伝 — 歴史合戦モード', 'GUNYUUDEN STORY CAMPAIGN', lang)}
          </h1>
          <p className="text-[10px] sm:text-xs text-stone-400">
            Classic single-player arcade chapters across authentic Japanese terrain maps
          </p>
        </div>

        <div className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-xs font-black text-amber-300 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{enBalance} 縁</span>
        </div>
      </header>

      <main className="flex-1 arcade-scroll p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-4 pb-10">
        {GUNYUUDEN_CHAPTERS.map((ch) => {
          const cleared = clearedChapters.includes(ch.id);
          const mapDef = getMapById(ch.mapId);
          const bossCard = getWarlordById(ch.enemyDeck.cardIds[0]);

          return (
            <div
              key={ch.id}
              className={`rounded-2xl border-2 overflow-hidden bg-gradient-to-r from-[#171323] via-[#14111c] to-[#11131d] shadow-xl flex flex-col sm:flex-row ${
                cleared ? 'border-emerald-500/55' : 'border-amber-500/30 hover:border-amber-400/70'
              }`}
            >
              {/* Boss Portrait Artwork */}
              <div className="relative sm:w-44 h-36 sm:h-auto shrink-0 overflow-hidden bg-black">
                <img
                  src={`./art/warlords/${bossCard.id}.jpg`}
                  alt={bossCard.nameEn}
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />
                <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 border border-amber-400/50 text-[10px] font-black text-amber-300">
                  {ch.eraJp}
                </div>
                <div className="absolute bottom-2 left-2 right-2">
                  <div className="text-[10px] text-red-300 font-bold uppercase">BOSS GENERAL</div>
                  <div className="font-serif font-black text-sm text-white">
                    {bossCard.nameJp} ({bossCard.nameEn})
                  </div>
                </div>
              </div>

              {/* Chapter Info */}
              <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-serif font-black text-base sm:text-xl text-amber-200">
                        {lang === 'jp' ? ch.titleJp : ch.titleEn}
                      </h2>
                      {cleared && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" /> CLEARED
                        </span>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-black">
                      +{ch.enReward} 縁 (En)
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    {ch.storyBriefEn}
                  </p>

                  {/* Map + Terrain + Enemy Roster Badges */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200 font-bold">
                      <MapPin className="w-3 h-3" />
                      {mapDef.nameJp} • {mapDef.nameEn}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-950/70 border border-red-500/40 text-red-200 font-bold">
                      <Swords className="w-3 h-3" />
                      AI: {ch.difficulty.toUpperCase()}
                    </span>
                    <span className="text-amber-300/90 font-semibold">
                      ★ {ch.bonusObjectiveEn}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex items-center gap-1.5">
                    {ch.enemyDeck.cardIds.map((cid) => {
                      const w = getWarlordById(cid);
                      return (
                        <img
                          key={cid}
                          src={`./art/warlords/${cid}.jpg`}
                          alt={w.nameEn}
                          title={`${w.nameJp} (${w.nameEn})`}
                          className="w-8 h-8 rounded-md object-cover border border-red-500/60"
                        />
                      );
                    })}
                  </div>

                  <button
                    onClick={() => onStartChapter(ch)}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:brightness-110 text-black font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
                  >
                    <Play className="w-4 h-4 fill-black" />
                    <span>{cleared ? 'Replay Chapter' : 'Sortie! 出陣'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </main>
    </div>
  );
};
