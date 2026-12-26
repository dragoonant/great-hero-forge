import React, { useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { AI_PRESET_DECKS, PRESET_DECKS } from './data/decks';
import { getDrillById } from './data/drills';
import { AIDifficulty, DeckConfig, LanguageMode } from './types/game';
import { ArcadeCabinetScreen } from './ui/ArcadeCabinetScreen';
import { DeckBuilderScreen } from './ui/DeckBuilderScreen';
import { HomeLobbyScreen } from './ui/HomeLobbyScreen';

type ScreenView = 'lobby' | 'deckbuilder' | 'battle';

const STORAGE_DECK_KEY = 'eiketsu_web_deck_v1';
const STORAGE_DRILLS_KEY = 'eiketsu_web_drills_v1';

function loadSavedDeck(): DeckConfig {
  try {
    const raw = localStorage.getItem(STORAGE_DECK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DeckConfig;
      if (parsed && Array.isArray(parsed.cardIds) && parsed.cardIds.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return PRESET_DECKS[0];
}

function loadCompletedDrills(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_DRILLS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export const App: React.FC = () => {
  const [view, setView] = useState<ScreenView>('lobby');
  const [playerDeck, setPlayerDeck] = useState<DeckConfig>(() => loadSavedDeck());
  const [enemyDeck, setEnemyDeck] = useState<DeckConfig>(AI_PRESET_DECKS[0]);
  const [difficulty, setDifficulty] = useState<AIDifficulty>('novice');
  const [activeDrillId, setActiveDrillId] = useState<string | null>(null);
  const [lang, setLang] = useState<LanguageMode>('bilingual');
  const [muted, setMuted] = useState(false);
  const [coachEnabled, setCoachEnabled] = useState(true);
  const [completedDrills, setCompletedDrills] = useState<string[]>(() => loadCompletedDrills());

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  const handleSaveDeck = (deck: DeckConfig) => {
    setPlayerDeck(deck);
    try {
      localStorage.setItem(STORAGE_DECK_KEY, JSON.stringify(deck));
    } catch {
      // ignore
    }
  };

  const handleDrillCompleted = (drillId: string) => {
    setCompletedDrills((prev) => {
      if (prev.includes(drillId)) return prev;
      const next = [...prev, drillId];
      try {
        localStorage.setItem(STORAGE_DRILLS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleStartBattle = (opponent: DeckConfig) => {
    soundEngine.unlock();
    setActiveDrillId(null);
    setEnemyDeck(opponent);
    setView('battle');
  };

  const handleStartDrill = (drillId: string) => {
    const drill = getDrillById(drillId);
    if (!drill) return;
    soundEngine.unlock();
    setActiveDrillId(drillId);
    setView('battle');
  };

  if (view === 'deckbuilder') {
    return (
      <DeckBuilderScreen
        currentDeck={playerDeck}
        lang={lang}
        onSaveDeck={handleSaveDeck}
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
        drillId={activeDrillId}
        lang={lang}
        muted={muted}
        coachEnabled={coachEnabled}
        onSetLang={setLang}
        onToggleMute={() => setMuted((m) => !m)}
        onDrillCompleted={handleDrillCompleted}
        onNextDrill={(nextId) => setActiveDrillId(nextId)}
        onExit={() => {
          setActiveDrillId(null);
          setView('lobby');
        }}
      />
    );
  }

  return (
    <HomeLobbyScreen
      playerDeck={playerDeck}
      difficulty={difficulty}
      lang={lang}
      muted={muted}
      coachEnabled={coachEnabled}
      completedDrills={completedDrills}
      onSelectDeck={handleSaveDeck}
      onSelectDifficulty={setDifficulty}
      onSetLang={setLang}
      onToggleMute={() => setMuted((m) => !m)}
      onToggleCoach={() => setCoachEnabled((c) => !c)}
      onOpenDeckBuilder={() => setView('deckbuilder')}
      onStartBattle={handleStartBattle}
      onStartDrill={handleStartDrill}
    />
  );
};

export default App;
