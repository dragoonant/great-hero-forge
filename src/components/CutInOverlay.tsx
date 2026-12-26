import React from 'react';
import { CutInEvent, LanguageMode } from '../types/game';

interface CutInOverlayProps {
  cutIn: CutInEvent | null;
  lang: LanguageMode;
}

export const CutInOverlay: React.FC<CutInOverlayProps> = ({ cutIn, lang }) => {
  if (!cutIn) return null;

  const progress = cutIn.age / Math.max(0.1, cutIn.duration);
  const fadingOut = progress > 0.78;
  const isEnemy = cutIn.team === 'enemy';

  const kindLabel =
    cutIn.kind === 'stratagem'
      ? lang === 'jp'
        ? '計略発動'
        : lang === 'en'
        ? 'STRATAGEM ACTIVATED'
        : '計略発動 • STRATAGEM'
      : cutIn.kind === 'style'
      ? lang === 'jp'
        ? '流派開放'
        : lang === 'en'
        ? 'STYLE UNLEASHED'
        : '流派開放 • STYLE'
      : lang === 'jp'
      ? '戦器発動'
      : lang === 'en'
      ? 'BATTLE ART'
      : '戦器発動 • BATTLE ART';

  return (
    <div
      key={cutIn.id}
      className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Dramatic Brief Screen Vignette Flash */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at center, transparent 35%, ${cutIn.color}38 100%)`,
        }}
      />

      {/* Slanted SEGA-Style Arcade Cut-In Ribbon */}
      <div
        className={`relative w-[108%] -rotate-2 border-y-[3px] shadow-2xl overflow-hidden ${
          isEnemy ? 'cutin-enter-right' : 'cutin-enter-left'
        }`}
        style={{
          borderColor: cutIn.color,
          background: `linear-gradient(${isEnemy ? '265deg' : '95deg'}, rgba(8,7,12,0.96) 0%, ${cutIn.bgColor}f2 48%, rgba(12,10,18,0.95) 100%)`,
          boxShadow: `0 0 40px ${cutIn.color}99, inset 0 0 24px rgba(0,0,0,0.85)`,
        }}
      >
        {/* Subtle Ukiyo-e Storm Cloud Texture */}
        <img
          src="./art/bg_ukiyoe.jpg"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-screen"
        />

        {/* Dynamic Manga Speed Lines Backdrop */}
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage: `repeating-linear-gradient(${
              isEnemy ? '-12deg' : '12deg'
            }, transparent 0px, transparent 9px, ${cutIn.color} 9px, ${cutIn.color} 11px)`,
          }}
        />

        {/* Gold Foil Accent Top/Bottom Hairlines */}
        <div className="absolute top-1 inset-x-0 h-[1px] bg-amber-300/80" />
        <div className="absolute bottom-1 inset-x-0 h-[1px] bg-amber-300/80" />

        {/* Main Ribbon Content */}
        <div
          className={`relative px-5 sm:px-8 py-2 sm:py-3 flex items-center gap-3 sm:gap-5 max-w-2xl mx-auto ${
            isEnemy ? 'flex-row-reverse text-right' : 'flex-row text-left'
          }`}
        >
          {/* Full-Art Warlord Portrait / Battle Art Icon / Hanko Seal */}
          <div className="relative shrink-0 w-20 h-20 sm:w-28 sm:h-28">
            <div
              className="absolute -inset-1 rounded-xl blur-md opacity-75"
              style={{ backgroundColor: cutIn.color }}
            />
            {cutIn.artPath ? (
              <div
                className="relative w-full h-full rounded-xl overflow-hidden border-2 shadow-2xl bg-black"
                style={{ borderColor: '#fde047' }}
              >
                <img
                  src={cutIn.artPath}
                  alt={cutIn.actorNameEn}
                  className={`w-full h-full object-cover object-top ${
                    isEnemy ? '-scale-x-100' : ''
                  }`}
                />
                {cutIn.kind === 'style' && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                    <span className="font-serif font-black text-4xl sm:text-5xl text-amber-200 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                      {cutIn.emblemKanji}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="relative w-full h-full rounded-xl border-2 border-amber-300 bg-black flex items-center justify-center font-serif font-black text-4xl text-amber-200"
              >
                {cutIn.emblemKanji}
              </div>
            )}
          </div>

          {/* Calligraphy Title, Battle Cry & Effect */}
          <div className="flex-1 min-w-0">
            <div
              className={`flex items-center gap-2 text-[9px] sm:text-[11px] font-black tracking-widest uppercase ${
                isEnemy ? 'justify-end' : 'justify-start'
              }`}
            >
              <span
                className="px-1.5 py-0.5 rounded text-black font-black"
                style={{ backgroundColor: cutIn.color }}
              >
                {isEnemy ? '敵軍 ENEMY' : '自軍 PLAYER'}
              </span>
              <span className="text-amber-200">{kindLabel}</span>
            </div>

            <div className="font-serif font-black text-xl sm:text-3xl leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate mt-0.5">
              {lang === 'en' ? cutIn.titleEn : cutIn.titleJp}
              {lang === 'bilingual' && (
                <span className="font-sans text-xs sm:text-base font-bold text-amber-200 ml-2">
                  {cutIn.titleEn}
                </span>
              )}
            </div>

            <div className="text-[11px] sm:text-sm font-bold text-amber-100/95 italic truncate mt-0.5">
              「{lang === 'en' ? cutIn.quoteEn : cutIn.quoteJp}」
              {lang === 'bilingual' && (
                <span className="not-italic text-[10px] sm:text-xs text-stone-300 ml-1.5 hidden sm:inline">
                  — {cutIn.quoteEn}
                </span>
              )}
            </div>

            <div className="mt-1 text-[10px] sm:text-xs font-semibold text-stone-200/90 truncate">
              <span className="text-amber-300 font-bold">
                {lang === 'en' ? cutIn.actorNameEn : `${cutIn.actorNameJp} (${cutIn.actorNameEn})`}
              </span>
              {' • '}
              {cutIn.effectEn}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
