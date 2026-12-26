import React, { useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { AI_PRESET_DECKS, PRESET_DECKS } from './data/decks';
import { getDrillById } from './data/drills';
import { getChapterById, GunyuudenChapter } from './data/mapsAndCampaigns';
import { STARTER_UNLOCKED_IDS } from './data/tankeiAndRarity';
import { AIDifficulty, DeckConfig, LanguageMode, WarlordCard } from './types/game';
import { ArcadeCabinetScreen } from './ui/ArcadeCabinetScreen';
import { DeckBuilderScreen } from './ui/DeckBuilderScreen';
import { GunyuudenScreen } from './ui/GunyuudenScreen';
import { HomeLobbyScreen } from './ui/HomeLobbyScreen';
import { TansakuModal } from './ui/TansakuModal';

type ScreenView = 'lobby' | 'deckbuilder' | 'gunyuuden' | 'battle';

const STORAGE_DECK_KEY = 'eiketsu_web_deck_v1';
const STORAGE_DRILLS_KEY = 'eiketsu_web_drills_v1';
const STORAGE_EN_KEY = 'eiketsu_web_en_v1';
const STORAGE_UNLOCKED_KEY = 'eiketsu_web_unlocked_v1';
const STORAGE_CHAPTERS_KEY = 'eiketsu_web_chapters_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore
  }
  return fallback;
}

function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export const App: React.FC = () => {
  const [view, setView] = useState<ScreenView>('lobby');
  const [playerDeck, setPlayerDeck] = useState<DeckConfig>(() => {
    const saved = loadJson<DeckConfig | null>(STORAGE_DECK_KEY, null);
    return saved && Array.isArray(saved.cardIds) && saved.cardIds.length > 0
      ? saved
      : PRESET_DECKS[0];
  });
  const [enemyDeck, setEnemyDeck] = useState<DeckConfig>(AI_PRESET_DECKS[0]);
  const [difficulty, setDifficulty] = useState<AIDifficulty>('novice');
  const [selectedMapId, setSelectedMapId] = useState<string>('map_plains');
  const [activeDrillId, setActiveDrillId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);

  const [lang, setLang] = useState<LanguageMode>('bilingual');
  const [muted, setMuted] = useState(false);
  const [coachEnabled, setCoachEnabled] = useState(true);
  const [showTansaku, setShowTansaku] = useState(false);

  // Arcade Progression state (Free Play Unlock All defaults ON so practicing is frictionless!)
  const [enBalance, setEnBalance] = useState<number>(() => loadJson<number>(STORAGE_EN_KEY, 240));
  const [unlockedIds, setUnlockedIds] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_UNLOCKED_KEY, STARTER_UNLOCKED_IDS)
  );
  const [freePlayUnlockAll, setFreePlayUnlockAll] = useState<boolean>(true);
  const [completedDrills, setCompletedDrills] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_DRILLS_KEY, [])
  );
  const [clearedChapters, setClearedChapters] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_CHAPTERS_KEY, [])
  );

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  // Play Sengoku Arcade Lobby BGM whenever outside battle (unlocks seamlessly on first tap/click)
  useEffect(() => {
    if (view !== 'battle') {
      const startLobbyMusic = () => {
        soundEngine.unlock();
        soundEngine.playBgmTrack('lobby');
      };
      soundEngine.playBgmTrack('lobby');
      window.addEventListener('pointerdown', startLobbyMusic, { once: true });
      return () => window.removeEventListener('pointerdown', startLobbyMusic);
    }
  }, [view]);

  const addEn = (amount: number) => {
    setEnBalance((prev) => {
      const next = Math.max(0, prev + amount);
      saveJson(STORAGE_EN_KEY, next);
      return next;
    });
  };

  const unlockCard = (cardId: string) => {
    setUnlockedIds((prev) => {
      if (prev.includes(cardId)) return prev;
      const next = [...prev, cardId];
      saveJson(STORAGE_UNLOCKED_KEY, next);
      return next;
    });
  };

  const handleSaveDeck = (deck: DeckConfig) => {
    setPlayerDeck(deck);
    saveJson(STORAGE_DECK_KEY, deck);
  };

  const handleDrillCompleted = (drillId: string) => {
    setCompletedDrills((prev) => {
      if (prev.includes(drillId)) return prev;
      const next = [...prev, drillId];
      saveJson(STORAGE_DRILLS_KEY, next);
      addEn(60);
      return next;
    });
  };

  const handleMatchFinished = (res: {
    winner: 'player' | 'enemy' | 'draw' | null;
    chapterId: string | null;
    drillId: string | null;
  }) => {
    if (res.drillId) return; // handled by drillCompleted
    if (res.chapterId) {
      const ch = getChapterById(res.chapterId);
      if (res.winner === 'player' && ch) {
        addEn(ch.enReward);
        setClearedChapters((prev) => {
          if (prev.includes(ch.id)) return prev;
          const next = [...prev, ch.id];
          saveJson(STORAGE_CHAPTERS_KEY, next);
          return next;
        });
      } else {
        addEn(30); // participation En
      }
      return;
    }
    // Standard AI battle reward
    addEn(res.winner === 'player' ? 100 : 40);
  };

  const handleStartBattle = (opponent: DeckConfig) => {
    soundEngine.unlock();
    setActiveDrillId(null);
    setActiveChapterId(null);
    setEnemyDeck(opponent);
    setView('battle');
  };

  const handleStartChapter = (chapter: GunyuudenChapter) => {
    soundEngine.unlock();
    setActiveDrillId(null);
    setActiveChapterId(chapter.id);
    setEnemyDeck(chapter.enemyDeck);
    setDifficulty(chapter.difficulty);
    setSelectedMapId(chapter.mapId);
    setView('battle');
  };

  const handleStartDrill = (drillId: string) => {
    const drill = getDrillById(drillId);
    if (!drill) return;
    soundEngine.unlock();
    setActiveChapterId(null);
    setActiveDrillId(drillId);
    setView('battle');
  };

  const handleExploreDraw = (card: WarlordCard, isDuplicate: boolean) => {
    addEn(isDuplicate ? -45 : -80); // 80 cost, +35 refund on duplicate
    if (!isDuplicate) unlockCard(card.id);
  };

  const handleSpendEnForCard = (cardId: string, cost: number) => {
    if (enBalance < cost) return;
    addEn(-cost);
    unlockCard(cardId);
  };

  if (view === 'deckbuilder') {
    return (
      <DeckBuilderScreen
        currentDeck={playerDeck}
        lang={lang}
        unlockedIds={unlockedIds}
        freePlayUnlockAll={freePlayUnlockAll}
        onSaveDeck={handleSaveDeck}
        onBack={() => setView('lobby')}
      />
    );
  }

  if (view === 'gunyuuden') {
    return (
      <GunyuudenScreen
        lang={lang}
        clearedChapters={clearedChapters}
        enBalance={enBalance}
        onStartChapter={handleStartChapter}
        onBack={() => setView('lobby')}
      />
    );
  }

  if (view === 'battle') {
    const drill = activeDrillId ? getDrillById(activeDrillId) : undefined;
    const matchPlayerDeck: DeckConfig = drill
      ? {
          id: `drill_p_${drill.id}`,
          nameJp: drill.titleJp,
          nameEn: drill.titleEn,
          cardIds: drill.playerDeckIds,
          artifactId: drill.playerArtifact,
          preferredStyle: drill.playerStyle,
        }
      : playerDeck;

    const matchEnemyDeck: DeckConfig = drill
      ? {
          id: `drill_e_${drill.id}`,
          nameJp: '訓練相手',
          nameEn: 'Dojo Opponent',
          cardIds: drill.enemyDeckIds,
          artifactId: 'tsukumo_nasu',
          preferredStyle: 'unit',
        }
      : enemyDeck;

    return (
      <ArcadeCabinetScreen
        playerDeck={matchPlayerDeck}
        enemyDeck={matchEnemyDeck}
        difficulty={difficulty}
        mapId={drill ? 'map_plains' : selectedMapId}
        chapterId={activeChapterId}
        drillId={activeDrillId}
        lang={lang}
        muted={muted}
        coachEnabled={coachEnabled}
        onSetLang={setLang}
        onToggleMute={() => setMuted((m) => !m)}
        onDrillCompleted={handleDrillCompleted}
        onMatchFinished={handleMatchFinished}
        onNextDrill={(nextId) => setActiveDrillId(nextId)}
        onExit={() => {
          const backToStory = Boolean(activeChapterId);
          setActiveDrillId(null);
          setActiveChapterId(null);
          setView(backToStory ? 'gunyuuden' : 'lobby');
        }}
      />
    );
  }

  return (
    <>
      <HomeLobbyScreen
        playerDeck={playerDeck}
        difficulty={difficulty}
        selectedMapId={selectedMapId}
        lang={lang}
        muted={muted}
        coachEnabled={coachEnabled}
        enBalance={enBalance}
        unlockedCount={unlockedIds.length}
        completedDrills={completedDrills}
        clearedChaptersCount={clearedChapters.length}
        onSelectDeck={handleSaveDeck}
        onSelectDifficulty={setDifficulty}
        onSelectMap={setSelectedMapId}
        onSetLang={setLang}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleCoach={() => setCoachEnabled((c) => !c)}
        onOpenDeckBuilder={() => setView('deckbuilder')}
        onOpenGunyuuden={() => setView('gunyuuden')}
        onOpenTansaku={() => setShowTansaku(true)}
        onStartBattle={handleStartBattle}
        onStartDrill={handleStartDrill}
      />

      {showTansaku && (
        <TansakuModal
          lang={lang}
          enBalance={enBalance}
          unlockedIds={unlockedIds}
          freePlayUnlockAll={freePlayUnlockAll}
          onToggleFreePlay={() => setFreePlayUnlockAll((v) => !v)}
          onSpendEnForCard={handleSpendEnForCard}
          onExploreDraw={handleExploreDraw}
          onClose={() => setShowTansaku(false)}
        />
      )}
    </>
  );
};

export default App;
