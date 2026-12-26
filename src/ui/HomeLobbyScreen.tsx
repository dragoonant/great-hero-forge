import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  GraduationCap,
  Layers,
  MapPin,
  Play,
  ScrollText,
  Smartphone,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AI_PRESET_DECKS, PRESET_DECKS, validateDeck } from '../data/decks';
import { DOJO_DRILLS } from '../data/drills';
import { CLASS_META, FACTION_META, labelBi } from '../data/i18n';
import { BATTLEFIELD_MAPS } from '../data/mapsAndCampaigns';
import { getWarlordRarity, RARITY_META } from '../data/tankeiAndRarity';
import { getWarlordById } from '../data/warlords';
import { AIDifficulty, DeckConfig, LanguageMode } from '../types/game';

interface HomeLobbyScreenProps {
  playerDeck: DeckConfig;
  difficulty: AIDifficulty;
  selectedMapId: string;
  lang: LanguageMode;
  muted: boolean;
  coachEnabled: boolean;
  enBalance: number;
  unlockedCount: number;
  completedDrills: string[];
  clearedChaptersCount: number;
  onSelectDeck: (deck: DeckConfig) => void;
  onSelectDifficulty: (d: AIDifficulty) => void;
  onSelectMap: (mapId: string) => void;
  onSetLang: (l: LanguageMode) => void;
  onToggleMute: () => void;
  onToggleCoach: () => void;
  onOpenDeckBuilder: () => void;
  onOpenGunyuuden: () => void;
  onOpenTansaku: () => void;
  onStartBattle: (enemyDeck: DeckConfig) => void;
  onStartDrill: (drillId: string) => void;
}

const DIFFICULTIES: Array<{
  id: AIDifficulty;
  jp: string;
  en: string;
  desc: string;
  color: string;
}> = [
  { id: 'novice', jp: '初級', en: 'Novice', desc: 'Forgiving AI for practicing controls & actions', color: '#34d399' },
  { id: 'ashigaru', jp: '中級', en: 'Ashigaru', desc: 'Defends castle, heals wounded units & casts Styles', color: '#38bdf8' },
  { id: 'samurai', jp: '上級', en: 'Samurai', desc: 'Spear intercepts, cavalry flanks & combo pushes', color: '#f59e0b' },
  { id: 'warlord', jp: '覇王', en: 'Warlord', desc: 'National-match tempo, micro thrusts & split sieges', color: '#ef4444' },
];

export const HomeLobbyScreen: React.FC<HomeLobbyScreenProps> = ({
  playerDeck,
  difficulty,
  selectedMapId,
  lang,
  muted,
  coachEnabled,
  enBalance,
  unlockedCount,
  completedDrills,
  clearedChaptersCount,
  onSelectDeck,
  onSelectDifficulty,
  onSelectMap,
  onSetLang,
  onToggleMute,
  onToggleCoach,
  onOpenDeckBuilder,
  onOpenGunyuuden,
  onOpenTansaku,
  onStartBattle,
  onStartDrill,
}) => {
  const [enemyDeckIdx, setEnemyDeckIdx] = useState<number>(0);
  const [showManual, setShowManual] = useState(false);

  const deckInfo = validateDeck(playerDeck.cardIds);

  const handleLaunchMatch = () => {
    const enemyDeck =
      enemyDeckIdx === -1
        ? AI_PRESET_DECKS[Math.floor(Math.random() * AI_PRESET_DECKS.length)]
        : AI_PRESET_DECKS[enemyDeckIdx] ?? AI_PRESET_DECKS[0];
    onStartBattle(enemyDeck);
  };

  return (
    <div className="safe-area-pad flex flex-col w-full h-full bg-[#0b0a10] text-stone-100">
      {/* Top Arcade Marquee Header */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-amber-500/30 bg-gradient-to-r from-[#17121f] via-[#1d1424] to-[#121622]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-500 to-amber-800 flex items-center justify-center font-serif font-black text-2xl text-black shadow-lg shadow-amber-500/20">
            英
          </div>
          <div>
            <h1 className="font-serif font-black text-lg sm:text-2xl tracking-wider text-amber-200 leading-none">
              英傑大戦 <span className="font-sans text-xs sm:text-sm font-bold text-amber-400/90 ml-1">WEB ARCADE TRAINER</span>
            </h1>
            <p className="text-[11px] text-stone-400 mt-0.5">
              1:1 Arcade Practice Replica • Desktop, iPhone Duo &amp; Mobile • <span className="text-amber-300 font-bold">v4.0 EVILAEGIS STUDIO AUDIO</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex rounded-lg overflow-hidden border border-stone-700 bg-black/40 text-[11px] font-bold">
            {(['bilingual', 'jp', 'en'] as LanguageMode[]).map((m) => (
              <button
                key={m}
                onClick={() => onSetLang(m)}
                className={`px-2 py-1 transition ${
                  lang === m ? 'bg-amber-500 text-black' : 'text-stone-400 hover:text-white'
                }`}
              >
                {m === 'bilingual' ? '日/EN' : m === 'jp' ? '日本語' : 'EN'}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowManual(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-bold"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">{labelBi('操作ガイド', 'Arcade Guide', lang)}</span>
          </button>

          <button
            onClick={onToggleMute}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700"
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <main className="flex-1 arcade-scroll p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6 pb-10">
        {/* Hero Grid: AI Battle Setup + Active Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Quick Match Setup */}
          <div className="lg:col-span-7 rounded-2xl border border-amber-500/35 bg-gradient-to-br from-[#191525] to-[#111018] p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-serif font-black text-lg sm:text-xl text-amber-200 flex items-center gap-2">
                  <Swords className="w-5 h-5 text-amber-400" />
                  {labelBi('全国模擬戦 (AI対戦)', 'Arcade Battle vs AI', lang)}
                </h2>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={coachEnabled}
                    onChange={onToggleCoach}
                    className="accent-amber-500"
                  />
                  <span>{labelBi('コーチ表示', 'Live Coach', lang)}</span>
                </label>
              </div>

              {/* Difficulty Tiers */}
              <div className="mb-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1.5 flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5" />
                  {labelBi('AI強さ選択', 'Select AI Opponent Tier', lang)}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DIFFICULTIES.map((d) => {
                    const selected = difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        onClick={() => onSelectDifficulty(d.id)}
                        style={{ borderColor: selected ? d.color : undefined }}
                        className={`rounded-xl p-2 border-2 text-left transition ${
                          selected
                            ? 'bg-stone-800/90 shadow-md'
                            : 'bg-black/35 border-stone-800 hover:border-stone-600'
                        }`}
                      >
                        <div className="font-black text-sm" style={{ color: d.color }}>
                          {d.jp} {d.en}
                        </div>
                        <div className="text-[10px] text-stone-400 leading-tight mt-0.5">
                          {d.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Map / Terrain Selector */}
              <div className="mb-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  {labelBi('戦場・地形マップ', 'Battlefield Terrain Map', lang)}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BATTLEFIELD_MAPS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onSelectMap(m.id)}
                      title={m.descriptionEn}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                        selectedMapId === m.id
                          ? 'bg-emerald-600/35 border-emerald-400 text-emerald-200'
                          : 'bg-black/40 border-stone-800 text-stone-400 hover:border-stone-600'
                      }`}
                    >
                      {lang === 'en' ? m.nameEn.split(' (')[0] : m.nameJp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Enemy Deck Selector */}
              <div className="mb-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                  {labelBi('敵軍デッキ', 'Opponent Deck', lang)}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setEnemyDeckIdx(-1)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                      enemyDeckIdx === -1
                        ? 'bg-red-600 text-white border-red-400'
                        : 'bg-black/40 text-stone-300 border-stone-800'
                    }`}
                  >
                    🎲 Random Opponent
                  </button>
                  {AI_PRESET_DECKS.map((d, idx) => (
                    <button
                      key={d.id}
                      onClick={() => setEnemyDeckIdx(idx)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                        enemyDeckIdx === idx
                          ? 'bg-red-700/80 text-white border-red-400'
                          : 'bg-black/40 text-stone-300 border-stone-800 hover:border-stone-600'
                      }`}
                    >
                      {lang === 'jp' ? d.nameJp : d.nameEn.split(' (')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleLaunchMatch}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:brightness-110 text-black font-black text-base sm:text-lg tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 active:scale-[0.99] transition"
            >
              <Play className="w-5 h-5 fill-black" />
              <span>{labelBi('出陣！ 99カウント戦を開始', 'START 99-COUNT ARCADE MATCH', lang)}</span>
            </button>
          </div>

          {/* Right: Your Active 9.0-Cost Deck */}
          <div className="lg:col-span-5 rounded-2xl border border-sky-500/30 bg-[#13131e] p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="font-serif font-black text-base sm:text-lg text-sky-300 flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  {labelBi('使用デッキ', 'Your Active Deck', lang)}
                </h2>
                <button
                  onClick={onOpenDeckBuilder}
                  className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
                >
                  {labelBi('編成変更', 'Edit Deck', lang)}
                </button>
              </div>

              <div className="text-sm font-bold text-white mb-1">
                {lang === 'jp' ? playerDeck.nameJp : playerDeck.nameEn}
              </div>
              <div className="flex items-center gap-3 text-xs text-stone-400 mb-3">
                <span>
                  Cost: <strong className="text-amber-300">{deckInfo.totalCost.toFixed(1)}/9.0</strong>
                </span>
                <span>
                  Max Morale: <strong className="text-sky-300">{deckInfo.maxMorale}.0</strong>
                </span>
                <span>
                  Cards: <strong className="text-white">{deckInfo.cardCount}</strong>
                </span>
              </div>

              {/* Full-Art Miniature Deck Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
                {playerDeck.cardIds.map((cid) => {
                  const w = getWarlordById(cid);
                  const f = FACTION_META[w.faction];
                  const rarity = getWarlordRarity(cid);
                  const rMeta = RARITY_META[rarity];
                  return (
                    <div
                      key={cid}
                      style={{ backgroundColor: f.bg, borderColor: f.border }}
                      className="rounded-xl border overflow-hidden flex items-center gap-2 pr-2"
                    >
                      <div className="relative w-12 h-12 shrink-0 bg-black">
                        <img
                          src={`./art/warlords/${cid}.jpg`}
                          alt={w.nameEn}
                          className="w-full h-full object-cover object-top"
                        />
                        <span
                          className="absolute bottom-0.5 left-0.5 px-1 rounded text-[7px] font-black"
                          style={{ backgroundColor: rMeta.badgeBg, color: rMeta.badgeText }}
                        >
                          {rarity}
                        </span>
                      </div>
                      <div className="min-w-0 leading-tight py-1">
                        <div className="text-xs font-bold text-white truncate">
                          {lang === 'en' ? w.nameEn : w.nameJp}
                        </div>
                        <div className="text-[10px] text-stone-300">
                          {w.cost.toFixed(1)} • {CLASS_META[w.unitClass].shortJp} • 武{w.might}/知{w.intel}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Preset Switcher */}
            <div className="pt-2 border-t border-white/10">
              <div className="text-[10px] font-bold uppercase text-stone-400 mb-1.5">
                Quick Switch Preset Deck:
              </div>
              <div className="flex flex-wrap gap-1">
                {PRESET_DECKS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => onSelectDeck(d)}
                    className={`px-2 py-1 rounded text-[10px] font-bold border ${
                      playerDeck.id === d.id
                        ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                        : 'bg-black/40 border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    {d.nameEn.split(' (')[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Arcade Modes Banner: Gunyuuden Campaign (群雄伝) + Tansaku Card Exploration (探索) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={onOpenGunyuuden}
            className="group relative overflow-hidden rounded-2xl border-2 border-amber-500/40 hover:border-amber-400 bg-gradient-to-r from-[#1f1526] via-[#1a1321] to-[#121622] p-4 sm:p-5 text-left shadow-xl transition"
          >
            <img
              src="./art/bg_ukiyoe.jpg"
              alt=""
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20 group-hover:opacity-30 transition"
            />
            <div className="relative flex items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>SINGLE-PLAYER STORY MODE • {clearedChaptersCount}/5 CLEARED</span>
                </div>
                <h2 className="font-serif font-black text-xl sm:text-2xl text-white mt-0.5">
                  {labelBi('群雄伝 — 歴史合戦', 'Gunyuuden Story Campaign', lang)}
                </h2>
                <p className="text-xs text-stone-300 mt-1">
                  Battle through Okehazama, Kawanakajima, Ikedaya, Red Cliffs &amp; Sekigahara across custom terrain maps!
                </p>
              </div>
              <Play className="w-8 h-8 text-amber-400 shrink-0 group-hover:scale-110 transition" />
            </div>
          </button>

          <button
            onClick={onOpenTansaku}
            className="group relative overflow-hidden rounded-2xl border-2 border-purple-500/40 hover:border-purple-400 bg-gradient-to-r from-[#19142b] via-[#171224] to-[#1d1424] p-4 sm:p-5 text-left shadow-xl transition"
          >
            <div className="relative flex items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-purple-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{enBalance} 縁 (EN) • {unlockedCount}/36 COLLECTED</span>
                </div>
                <h2 className="font-serif font-black text-xl sm:text-2xl text-white mt-0.5">
                  {labelBi('探索 & 縁ショップ', 'Card Exploration & En Shop', lang)}
                </h2>
                <p className="text-xs text-stone-300 mt-1">
                  Draw &amp; print foil N/R/SR/ER warlord cards with earned 縁, or toggle Free Play for all 36 cards!
                </p>
              </div>
              <img
                src="./art/emblem_dragon.jpg"
                alt="Exploration"
                className="w-14 h-14 rounded-xl object-cover border border-amber-400/50 shrink-0 shadow-lg group-hover:scale-105 transition"
              />
            </div>
          </button>
        </div>

        {/* Arcade Dojo: 7 Guided Interactive Drills */}
        <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-[#111a18] to-[#0f1117] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-serif font-black text-lg sm:text-xl text-emerald-300 flex items-center gap-2">
                <GraduationCap className="w-5 h-5" />
                {labelBi('英傑道場：初心者チュートリアル訓練', 'Arcade Dojo — Learn Every Real Cabinet Skill', lang)}
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Start here if you haven&apos;t played in Japan yet! 6 hands-on drills teaching card sliding, all 5 class actions, Stratagem Lock, and Castle Sieges.
              </p>
            </div>
            <div className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300">
              {completedDrills.length} / {DOJO_DRILLS.length} Cleared
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DOJO_DRILLS.map((drill) => {
              const cleared = completedDrills.includes(drill.id);
              return (
                <button
                  key={drill.id}
                  onClick={() => onStartDrill(drill.id)}
                  className={`group text-left rounded-xl p-3.5 border transition flex flex-col justify-between gap-2 ${
                    cleared
                      ? 'bg-emerald-950/35 border-emerald-500/50 hover:border-emerald-400'
                      : 'bg-black/35 border-stone-800 hover:border-amber-400/60 hover:bg-stone-900/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black">
                        DRILL {drill.number}
                      </span>
                      {cleared && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <div className="font-bold text-sm text-white group-hover:text-amber-200 transition">
                      {lang === 'jp' ? drill.titleJp : drill.titleEn}
                    </div>
                    {lang === 'bilingual' && (
                      <div className="text-[11px] text-amber-300/80 font-semibold">
                        {drill.titleJp}
                      </div>
                    )}
                    <p className="text-[11px] text-stone-400 mt-1 leading-relaxed">
                      {drill.subtitleEn}
                    </p>
                  </div>
                  <div className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                    <Play className="w-3 h-3 fill-emerald-300" />
                    <span>{cleared ? 'Replay Drill' : 'Start Drill'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Mobile / iPhone Duo Quick Tip Footer */}
        <div className="rounded-xl border border-stone-800 bg-black/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-400">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              <strong className="text-stone-200">iPhone Duo &amp; Mobile Tip:</strong> Add to Home Screen for fullscreen play, use multiple fingers simultaneously on the Flat Reader, double-tap cards for Class Actions, or tap the <strong>Split Mode</strong> icon in battle to span Dual-Screen/Foldable displays.
            </span>
          </div>
        </div>
      </main>

      {/* Arcade Field Manual Modal */}
      {showManual && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[88dvh] rounded-2xl border border-amber-500/40 bg-[#15131f] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800">
              <h3 className="font-serif font-black text-lg text-amber-200">
                英傑大戦 Arcade Field Manual (How Real Cabinets Play)
              </h3>
              <button
                onClick={() => setShowManual(false)}
                className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 arcade-scroll space-y-4 text-xs sm:text-sm text-stone-300 leading-relaxed">
              <div>
                <h4 className="font-bold text-amber-300 mb-1">1. Goal &amp; 99-Count Clock</h4>
                <p>
                  Matches last <strong>99 Counts</strong> (1 count = 2.4s ≈ 4 minutes). Push units to the enemy castle to charge a <strong>Siege (攻城)</strong>. The center <strong>Gate (城門)</strong> deals <strong>1.6× damage</strong> compared to the side Walls (城壁). Higher Cost &amp; Spearman class deal the biggest Siege chunks; higher Intelligence (知力) fills the siege gauge faster!
                </p>
              </div>
              <div>
                <h4 className="font-bold text-amber-300 mb-1">2. The 5 Unit Classes &amp; Actions</h4>
                <ul className="space-y-1.5 list-disc pl-5">
                  {(['cavalry', 'spear', 'sword', 'archer', 'gun'] as const).map((cls) => (
                    <li key={cls}>
                      <strong className="text-white">
                        {CLASS_META[cls].jp} {CLASS_META[cls].en} ({CLASS_META[cls].actionJp} / {CLASS_META[cls].actionEn}):
                      </strong>{' '}
                      {CLASS_META[cls].controlHint}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-amber-300 mb-1">3. The 4 Physical Arcade Cabinet Buttons</h4>
                <ul className="space-y-1 list-disc pl-5">
                  <li><strong className="text-red-400">🔴 計略 Stratagem (Space / Q):</strong> Casts the Active (or Locked) Warlord&apos;s special ability using Morale (士気).</li>
                  <li><strong className="text-emerald-400">🟢 計略ロック Lock (E):</strong> Locks the currently selected Warlord so moving other cards won&apos;t accidentally change who casts!</li>
                  <li><strong className="text-purple-400">🟣 流派 Style (R):</strong> Triggers Tier 1 / 2 / 3 of your chosen Style when the gauge reaches 100 / 200 / 300.</li>
                  <li><strong className="text-sky-400">🔵 戦器 Battle Art (F):</strong> Once-per-match trump card artifact.</li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-amber-300 mb-1">4. Desktop &amp; Mobile Controls</h4>
                <p>
                  <strong>Desktop:</strong> Drag cards on the Flat Reader (or battlefield), Right-drag a box (or press <kbd className="px-1 bg-stone-800 rounded">A</kbd>) for Group Push, press <kbd className="px-1 bg-stone-800 rounded">W/S/D</kbd> or Right-Click/flick cards for Spear Thrust / Sword Slash / Gun Volley.<br />
                  <strong>iPhone Duo / Mobile:</strong> Multi-finger drag on the Flat Reader, double-tap a card (or tap the ⚡ Action button) to fire Spear Thrust / Slash / Gun Volley, and toggle Group Push for one-thumb frontline advances.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
