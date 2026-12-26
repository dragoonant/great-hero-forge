import React from 'react';
import { CutInEvent, LanguageMode, UnitClass } from '../types/game';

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
          background: `radial-gradient(circle at center, transparent 35%, ${cutIn.color}33 100%)`,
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
          boxShadow: `0 0 36px ${cutIn.color}88, inset 0 0 24px rgba(0,0,0,0.8)`,
        }}
      >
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
        <div className="absolute top-1 inset-x-0 h-[1px] bg-amber-300/70" />
        <div className="absolute bottom-1 inset-x-0 h-[1px] bg-amber-300/70" />

        {/* Main Ribbon Content */}
        <div
          className={`relative px-5 sm:px-8 py-2.5 sm:py-3.5 flex items-center gap-3 sm:gap-5 max-w-2xl mx-auto ${
            isEnemy ? 'flex-row-reverse text-right' : 'flex-row text-left'
          }`}
        >
          {/* Stylized Ukiyo-e Warlord Bust / Hanko Stamp Portrait */}
          <div className="relative shrink-0 w-16 h-16 sm:w-24 sm:h-24">
            <div
              className="absolute inset-0 rounded-full blur-md opacity-60"
              style={{ backgroundColor: cutIn.color }}
            />
            <WarlordPortraitSvg
              kind={cutIn.kind}
              unitClass={cutIn.unitClass}
              emblemKanji={cutIn.emblemKanji}
              accentColor={cutIn.color}
              isEnemy={isEnemy}
            />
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

            {/* Giant Brush-Calligraphy Move Title */}
            <div className="font-serif font-black text-xl sm:text-3xl leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate mt-0.5">
              {lang === 'en' ? cutIn.titleEn : cutIn.titleJp}
              {lang === 'bilingual' && (
                <span className="font-sans text-xs sm:text-base font-bold text-amber-200 ml-2">
                  {cutIn.titleEn}
                </span>
              )}
            </div>

            {/* Warlord Name + Dramatic Battle Cry Quote */}
            <div className="text-[11px] sm:text-sm font-bold text-amber-100/95 italic truncate mt-0.5">
              「{lang === 'en' ? cutIn.quoteEn : cutIn.quoteJp}」
              {lang === 'bilingual' && (
                <span className="not-italic text-[10px] sm:text-xs text-stone-300 ml-1.5 hidden sm:inline">
                  — {cutIn.quoteEn}
                </span>
              )}
            </div>

            {/* Crisp Effect Strip */}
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

const WarlordPortraitSvg: React.FC<{
  kind: CutInEvent['kind'];
  unitClass?: UnitClass;
  emblemKanji: string;
  accentColor: string;
  isEnemy: boolean;
}> = ({ kind, unitClass, emblemKanji, accentColor, isEnemy }) => {
  if (kind === 'style') {
    // Crimson/Gold Japanese Hanko Seal Stamp for Style Tiers (壱 / 弐 / 参)!
    return (
      <svg viewBox="0 0 100 100" className="relative w-full h-full drop-shadow-xl">
        <rect
          x="10"
          y="10"
          width="80"
          height="80"
          rx="14"
          fill="#1b0e28"
          stroke={accentColor}
          strokeWidth="5"
        />
        <rect
          x="17"
          y="17"
          width="66"
          height="66"
          rx="9"
          fill="none"
          stroke="#fde047"
          strokeWidth="2"
          strokeDasharray="6 3"
        />
        <text
          x="50"
          y="67"
          textAnchor="middle"
          fontFamily='"Noto Serif JP", serif'
          fontWeight="900"
          fontSize="48"
          fill="#fef08a"
        >
          {emblemKanji}
        </text>
      </svg>
    );
  }

  if (kind === 'artifact') {
    // Golden Legendary Battle Art Lacquer Crest (戦器)!
    return (
      <svg viewBox="0 0 100 100" className="relative w-full h-full drop-shadow-xl">
        <circle cx="50" cy="50" r="44" fill="#1d1608" stroke="#fbbf24" strokeWidth="4" />
        <polygon
          points="50,12 60,38 88,38 66,55 74,82 50,66 26,82 34,55 12,38 40,38"
          fill={accentColor}
          fillOpacity="0.28"
          stroke="#fef08a"
          strokeWidth="2"
        />
        <text
          x="50"
          y="64"
          textAnchor="middle"
          fontFamily='"Noto Serif JP", serif'
          fontWeight="900"
          fontSize="40"
          fill="#fef3c7"
        >
          {emblemKanji}
        </text>
      </svg>
    );
  }

  // Stylized Ukiyo-e Samurai / General Bust Portrait for Stratagems!
  return (
    <svg
      viewBox="0 0 100 100"
      className={`relative w-full h-full drop-shadow-xl ${isEnemy ? '-scale-x-100' : ''}`}
    >
      <defs>
        <clipPath id="portraitClip">
          <circle cx="50" cy="50" r="45" />
        </clipPath>
      </defs>

      {/* Circular Lacquer Frame */}
      <circle cx="50" cy="50" r="46" fill="#0d0b14" stroke={accentColor} strokeWidth="4" />

      <g clipPath="url(#portraitClip)">
        {/* Sunburst clan aura behind warrior */}
        <circle cx="50" cy="48" r="36" fill={accentColor} fillOpacity="0.22" />
        <text
          x="50"
          y="64"
          textAnchor="middle"
          fontFamily='"Noto Serif JP", serif'
          fontWeight="900"
          fontSize="58"
          fill={accentColor}
          fillOpacity="0.22"
        >
          {emblemKanji}
        </text>

        {/* Armored Shoulders (O-Yoroi) */}
        <path d="M12,96 C16,68 32,64 50,64 C68,64 84,68 88,96 Z" fill="#18181b" stroke={accentColor} strokeWidth="2.5" />
        <path d="M24,96 L38,68 L50,78 L62,68 L76,96 Z" fill={accentColor} fillOpacity="0.38" />

        {/* Face / Shadowed Helmet Visor */}
        <ellipse cx="50" cy="48" rx="16" ry="18" fill="#f5d0b5" />
        {/* Dramatic Kabuto Helmet Shadow across brow */}
        <path d="M30,44 C32,26 68,26 70,44 L66,48 L34,48 Z" fill="#1c1917" stroke={accentColor} strokeWidth="2" />

        {/* Fierce Glowing Arcade Eyes */}
        <path d="M38,48 L46,50 L44,52 L37,50 Z" fill="#fef08a" />
        <path d="M62,48 L54,50 L56,52 L63,50 Z" fill="#fef08a" />

        {/* Class-specific Kabuto Crest or Weapon Accent */}
        {unitClass === 'sword' ? (
          // Gleaming diagonal Katana slash across samurai portrait!
          <path d="M14,84 L86,20 L90,25 L18,89 Z" fill="#f8fafc" fillOpacity="0.88" />
        ) : unitClass === 'gun' || unitClass === 'archer' ? (
          // Commander High Crest Ornament
          <polygon points="50,10 58,32 50,28 42,32" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
        ) : (
          // Iconic Horned Samurai Crescent Kabuto Crest (鍬形 Kuwagata)
          <path
            d="M24,18 Q36,34 50,33 Q64,34 76,18 Q66,40 50,39 Q34,40 24,18 Z"
            fill="#fbbf24"
            stroke="#92400e"
            strokeWidth="1.5"
          />
        )}
      </g>

      {/* Outer Gold Ring Highlight */}
      <circle cx="50" cy="50" r="46" fill="none" stroke="#fde68a" strokeWidth="1.5" strokeOpacity="0.7" />
    </svg>
  );
};
