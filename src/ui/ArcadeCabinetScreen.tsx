import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Columns2,
  Compass,
  FastForward,
  Film,
  Flame,
  Hand,
  Home,
  Lock,
  Music,
  Pause,
  Play,
  RotateCcw,
  Rows2,
  Shield,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { TacticalAI } from '../ai/tacticalAi';
import { soundEngine } from '../audio/soundEngine';
import { CutInOverlay } from '../components/CutInOverlay';
import { FlatReaderBoard } from '../components/FlatReaderBoard';
import { ReplayViewerModal } from '../components/ReplayViewerModal';
import { DOJO_DRILLS, getDrillById } from '../data/drills';
import { CLASS_META, FACTION_META, labelBi } from '../data/i18n';
import { getArtifactById, getStyleById, STYLES } from '../data/stylesAndArtifacts';
import { getTankeiForCard } from '../data/tankeiAndRarity';
import {
  activateArtifact,
  activateStratagem,
  activateStyle,
  activateTankei,
  createBattleState,
  getCasterUnit,
  getDisplayCount,
  pivotUnitFacing,
  selectPlayerStyle,
  setUnitTarget,
  startMatchFromScout,
  stepBattleState,
  toggleStratagemLock,
  triggerClassActionForActive,
} from '../engine/battleEngine';
import {
  getViewportMetrics,
  projectToScreen,
  renderBattlefield,
  screenToField,
} from '../renderer/battlefieldRenderer';
import {
  AIDifficulty,
  BattleState,
  DeckConfig,
  LanguageMode,
  LayoutMode,
  StyleId,
} from '../types/game';

interface ArcadeCabinetScreenProps {
  playerDeck: DeckConfig;
  enemyDeck: DeckConfig;
  difficulty: AIDifficulty;
  mapId?: string;
  chapterId?: string | null;
  drillId: string | null;
  lang: LanguageMode;
  muted: boolean;
  coachEnabled: boolean;
  onSetLang: (l: LanguageMode) => void;
  onToggleMute: () => void;
  onDrillCompleted: (drillId: string) => void;
  onMatchFinished?: (result: { winner: 'player' | 'enemy' | 'draw' | null; chapterId: string | null; drillId: string | null }) => void;
  onNextDrill: (nextDrillId: string) => void;
  onExit: () => void;
}

export const ArcadeCabinetScreen: React.FC<ArcadeCabinetScreenProps> = ({
  playerDeck,
  enemyDeck,
  difficulty,
  mapId = 'map_plains',
  chapterId = null,
  drillId,
  lang,
  muted,
  coachEnabled,
  onSetLang,
  onToggleMute,
  onDrillCompleted,
  onMatchFinished,
  onNextDrill,
  onExit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const aiRef = useRef<TacticalAI>(new TacticalAI());
  const stateRef = useRef<BattleState>(
    createBattleState({
      playerDeck,
      enemyDeck,
      mapId,
      chapterId,
      drillId,
    })
  );
  const canvasDragRef = useRef<{
    pointerId: number;
    uid: string;
    samples: Array<{ fx: number; fy: number; t: number }>;
    lastFlickTime: number;
  } | null>(null);
  const canvasLastTapRef = useRef<{ uid: string; time: number } | null>(null);
  const drillRecordedRef = useRef<boolean>(false);
  const matchRewardRecordedRef = useRef<boolean>(false);

  // React UI snapshot synced at ~15Hz (60fps canvas renders directly from stateRef)
  const [uiTick, setUiTick] = useState(0);
  const [groupMode, setGroupMode] = useState(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('auto');
  const [showReplay, setShowReplay] = useState(false);
  const [bgmOn, setBgmOn] = useState(() => soundEngine.isBgmEnabled());
  const [voiceOn, setVoiceOn] = useState(() => soundEngine.isVoiceEnabled());
  const [showTips, setShowTips] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );

  const drillDef = drillId ? getDrillById(drillId) : undefined;

  const resetBattle = useCallback(() => {
    aiRef.current.reset();
    drillRecordedRef.current = false;
    matchRewardRecordedRef.current = false;
    setShowReplay(false);
    stateRef.current = createBattleState({
      playerDeck,
      enemyDeck,
      mapId,
      chapterId,
      drillId,
    });
    setUiTick((t) => t + 1);
  }, [playerDeck, enemyDeck, mapId, chapterId, drillId]);

  // Re-initialize when props change (e.g. moving to Next Drill)
  useEffect(() => {
    resetBattle();
  }, [resetBattle]);

  // Main 60Hz Animation + Simulation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let uiAccum = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const st = stateRef.current;
      stepBattleState(st, dt);
      aiRef.current.update(st, dt, difficulty);

      if (st.pendingSfx.length > 0) {
        soundEngine.playBatch(st.pendingSfx);
        st.pendingSfx = [];
      }
      if (st.pendingVoices.length > 0) {
        soundEngine.playVoices(st.pendingVoices);
        st.pendingVoices = [];
      }

      // Dynamic EVILAEGIS Studio Arcade BGM (Battle → Final-15 Climax → Victory Fanfare!)
      if (st.phase === 'battle' && !st.paused) {
        soundEngine.startBgm(getDisplayCount(st) <= 15);
        soundEngine.setBgmUrgent(getDisplayCount(st) <= 15);
      } else if (st.phase === 'finished' && st.winner === 'player') {
        soundEngine.playBgmTrack('victory');
      } else {
        soundEngine.stopBgm();
      }

      if (st.drillId && st.drillCompleted && !drillRecordedRef.current) {
        drillRecordedRef.current = true;
        onDrillCompleted(st.drillId);
      }
      if (st.phase === 'finished' && !matchRewardRecordedRef.current) {
        matchRewardRecordedRef.current = true;
        onMatchFinished?.({
          winner: st.winner,
          chapterId: st.chapterId,
          drillId: st.drillId,
        });
      }

      // Render 2.5D Battlefield Canvas at high DPI
      const canvas = canvasRef.current;
      const wrap = canvasWrapRef.current;
      if (canvas && wrap) {
        const rect = wrap.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(100, Math.floor(rect.width));
        const h = Math.max(100, Math.floor(rect.height));
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderBattlefield(ctx, st, w, h, lang);
          ctx.restore();
        }
      }

      uiAccum += dt;
      if (uiAccum >= 0.08) {
        uiAccum = 0;
        setUiTick((t) => t + 1);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      soundEngine.stopBgm();
    };
  }, [difficulty, lang, onDrillCompleted, onMatchFinished]);

  // Action Handlers
  const handleMoveUnit = useCallback((uid: string, fx: number, fy: number, setActive = true) => {
    soundEngine.unlock();
    setUnitTarget(stateRef.current, uid, fx, fy, setActive);
  }, []);

  const handleSelectActive = useCallback((uid: string) => {
    soundEngine.unlock();
    stateRef.current.player.activeUnitUid = uid;
    setUiTick((t) => t + 1);
  }, []);

  const handleTriggerClassAction = useCallback((uid?: string, angle?: number) => {
    soundEngine.unlock();
    triggerClassActionForActive(stateRef.current, 'player', uid, angle);
    setUiTick((t) => t + 1);
  }, []);

  const handleCastStratagem = useCallback(() => {
    soundEngine.unlock();
    activateStratagem(stateRef.current, 'player');
    setUiTick((t) => t + 1);
  }, []);

  const handleToggleLock = useCallback(() => {
    soundEngine.unlock();
    toggleStratagemLock(stateRef.current, 'player');
    setUiTick((t) => t + 1);
  }, []);

  const handleActivateStyle = useCallback(() => {
    soundEngine.unlock();
    activateStyle(stateRef.current, 'player');
    setUiTick((t) => t + 1);
  }, []);

  const handleActivateArtifact = useCallback(() => {
    soundEngine.unlock();
    activateArtifact(stateRef.current, 'player');
    setUiTick((t) => t + 1);
  }, []);

  const handleActivateTankei = useCallback(() => {
    soundEngine.unlock();
    activateTankei(stateRef.current, 'player');
    setUiTick((t) => t + 1);
  }, []);

  // In-Place Card Pivot (カード回転): aims active Spearman/Gunner at nearest threat without walking!
  const handlePivotActive = useCallback(() => {
    soundEngine.unlock();
    const st = stateRef.current;
    const u = st.units.find((x) => x.uid === st.player.activeUnitUid && x.zone === 'field');
    if (!u) return;
    const enemies = st.units.filter((e) => e.team === 'enemy' && e.zone === 'field' && !e.isAmbushHidden);
    if (enemies.length > 0) {
      const nearest = enemies.sort(
        (a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y)
      )[0];
      pivotUnitFacing(st, u.uid, Math.atan2(nearest.y - u.y, nearest.x - u.x));
    } else {
      pivotUnitFacing(st, u.uid, u.facingAngle + Math.PI / 4);
    }
    st.pendingSfx.push('button_click');
    setUiTick((t) => t + 1);
  }, []);

  // Desktop Keyboard Shortcuts matching Real Cabinet Ergonomics
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      const st = stateRef.current;

      if (key === ' ' || key === 'q') {
        e.preventDefault();
        if (st.phase === 'scout') {
          startMatchFromScout(st);
          setUiTick((t) => t + 1);
        } else {
          handleCastStratagem();
        }
      } else if (key === 'e') {
        e.preventDefault();
        handleToggleLock();
      } else if (key === 'r') {
        e.preventDefault();
        handleActivateStyle();
      } else if (key === 'f') {
        e.preventDefault();
        handleActivateArtifact();
      } else if (key === 't') {
        e.preventDefault();
        handleActivateTankei();
      } else if (key === 'g') {
        e.preventDefault();
        handlePivotActive();
      } else if (key === 'w' || key === 's' || key === 'd') {
        e.preventDefault();
        handleTriggerClassAction();
      } else if (key === 'a') {
        e.preventDefault();
        setGroupMode((g) => !g);
      } else if (key === 'p' || key === 'escape') {
        st.paused = !st.paused;
        setUiTick((t) => t + 1);
      } else if (key >= '1' && key <= '8') {
        const idx = Number(key) - 1;
        const pUnits = st.units.filter((u) => u.team === 'player');
        if (pUnits[idx]) {
          handleSelectActive(pUnits[idx].uid);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleActivateArtifact,
    handleActivateStyle,
    handleActivateTankei,
    handleCastStratagem,
    handlePivotActive,
    handleSelectActive,
    handleToggleLock,
    handleTriggerClassAction,
  ]);

  // Optional Direct Dragging on the Upper 2.5D Battlefield Canvas
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const metrics = getViewportMetrics(rect.width, rect.height);
    const st = stateRef.current;

    // Right-click on canvas fires active unit's class action toward click
    if (e.button === 2) {
      e.preventDefault();
      const active = st.units.find((u) => u.uid === st.player.activeUnitUid && u.zone === 'field');
      if (active) {
        const fieldPos = screenToField(sx, sy, metrics);
        const ang = Math.atan2(fieldPos.fy - active.y, fieldPos.fx - active.x);
        handleTriggerClassAction(active.uid, ang);
      }
      return;
    }

    // Find closest player unit near pointer
    let bestUid: string | null = null;
    let bestDist = 36;
    for (const u of st.units) {
      if (u.team !== 'player' || (u.zone !== 'field' && u.zone !== 'castle')) continue;
      const p = projectToScreen(u.x, u.y, metrics);
      const d = Math.hypot(p.sx - sx, p.sy - sy);
      if (d < bestDist) {
        bestDist = d;
        bestUid = u.uid;
      }
    }

    if (bestUid) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const fieldPos = screenToField(sx, sy, metrics);
      const now = performance.now();
      // Double-tap unit directly on battlefield triggers Spear Thrust / Sword Slash / Gun Volley!
      if (
        canvasLastTapRef.current &&
        canvasLastTapRef.current.uid === bestUid &&
        now - canvasLastTapRef.current.time < 340
      ) {
        handleTriggerClassAction(bestUid);
        canvasLastTapRef.current = null;
      } else {
        canvasLastTapRef.current = { uid: bestUid, time: now };
      }
      canvasDragRef.current = {
        pointerId: e.pointerId,
        uid: bestUid,
        samples: [{ fx: fieldPos.fx, fy: fieldPos.fy, t: now }],
        lastFlickTime: 0,
      };
      handleSelectActive(bestUid);
    } else if (st.player.activeUnitUid) {
      // Tap empty battlefield to march active unit there (great for mobile single-tap!)
      const fieldPos = screenToField(sx, sy, metrics);
      handleMoveUnit(st.player.activeUnitUid, fieldPos.fx, fieldPos.fy, true);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = canvasDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const metrics = getViewportMetrics(rect.width, rect.height);
    const fieldPos = screenToField(e.clientX - rect.left, e.clientY - rect.top, metrics);
    handleMoveUnit(drag.uid, fieldPos.fx, fieldPos.fy, true);

    const now = performance.now();
    drag.samples.push({ fx: fieldPos.fx, fy: fieldPos.fy, t: now });
    while (drag.samples.length > 2 && now - drag.samples[0].t > 135) {
      drag.samples.shift();
    }
    const oldest = drag.samples[0];
    const winDx = fieldPos.fx - oldest.fx;
    const winDy = fieldPos.fy - oldest.fy;
    const winDist = Math.hypot(winDx, winDy);
    const winSec = Math.max(0.016, (now - oldest.t) / 1000);
    if (now - drag.lastFlickTime > 420 && winDist >= 0.04 && winDist / winSec >= 0.6) {
      const u = stateRef.current.units.find((x) => x.uid === drag.uid);
      if (u && (u.card.unitClass === 'spear' || u.card.unitClass === 'gun' || u.card.unitClass === 'sword')) {
        handleTriggerClassAction(drag.uid, Math.atan2(winDy, winDx));
        drag.lastFlickTime = now;
        drag.samples = [{ fx: fieldPos.fx, fy: fieldPos.fy, t: now }];
      }
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (canvasDragRef.current?.pointerId === e.pointerId) {
      canvasDragRef.current = null;
    }
  };

  // Derive HUD values from current snapshot
  void uiTick;
  const st = stateRef.current;
  const displayCount = getDisplayCount(st);
  const caster = getCasterUnit(st, 'player');
  const activeUnit = st.units.find((u) => u.uid === st.player.activeUnitUid) ?? null;
  const canCastStratagem =
    st.phase === 'battle' &&
    Boolean(caster && caster.zone === 'field' && st.player.morale >= caster.card.stratagem.moraleCost - 0.01);

  const playerStyle = getStyleById(st.player.styleId);
  const nextStyleTier = st.player.styleTierUsed + 1;
  const canUseStyle =
    st.phase === 'battle' && nextStyleTier <= 3 && st.player.styleGauge >= nextStyleTier * 100;

  const playerArtifact = getArtifactById(st.player.artifactId);
  const canUseArtifact =
    st.phase === 'battle' && !st.player.artifactUsed && displayCount <= st.player.artifactReadyCount;

  const casterTankei = caster ? getTankeiForCard(caster.card.id, caster.card.unitClass) : null;
  const canUseTankei =
    st.phase === 'battle' &&
    Boolean(
      caster &&
        caster.zone === 'field' &&
        casterTankei &&
        caster.tankeiCooldown <= 0 &&
        st.player.morale >= casterTankei.moraleCost - 0.01
    );

  const activeSupportsManualAction =
    activeUnit &&
    activeUnit.zone === 'field' &&
    (activeUnit.card.unitClass === 'spear' ||
      activeUnit.card.unitClass === 'sword' ||
      activeUnit.card.unitClass === 'gun');

  const layoutClass =
    layoutMode === 'horizontal'
      ? 'layout-split-horizontal'
      : layoutMode === 'vertical'
      ? 'layout-split-vertical'
      : '';

  const cycleLayout = () => {
    setLayoutMode((m) => (m === 'auto' ? 'horizontal' : m === 'horizontal' ? 'vertical' : 'auto'));
  };

  const nextDrillDef = drillDef
    ? DOJO_DRILLS.find((d) => d.number === drillDef.number + 1)
    : undefined;

  return (
    <div className="safe-area-pad w-full h-full bg-[#09080d] text-stone-100 overflow-hidden relative">
      <div className={`cabinet-grid ${layoutClass}`}>
        {/* ============================================================
            SCREEN 1 (TOP / LEFT): 2.5D BATTLEFIELD + ARCADE HUD
           ============================================================ */}
        <section className="relative flex flex-col min-h-0 min-w-0 bg-[#110f17] border-b lg:border-b border-amber-500/30">
          {/* Top Arcade Scoreboard Bar */}
          <div className="shrink-0 z-20 flex items-center justify-between gap-1.5 px-2 sm:px-3 py-1.5 bg-gradient-to-b from-black/90 to-black/65 border-b border-amber-500/25">
            {/* Enemy Castle HP */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold leading-none mb-1">
                <span className="text-red-400 truncate">
                  {labelBi('敵城', 'ENEMY CASTLE', lang)}
                </span>
                <span className="text-red-200 font-black">{st.enemy.castleHp.toFixed(1)}%</span>
              </div>
              <div className="h-2.5 sm:h-3 rounded-full bg-stone-900 border border-red-500/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-700 via-red-500 to-orange-400 transition-all duration-200"
                  style={{ width: `${st.enemy.castleHp}%` }}
                />
              </div>
            </div>

            {/* Center 99-Count Clock */}
            <div className="shrink-0 px-2.5 sm:px-4 py-0.5 rounded-xl bg-[#1a1522] border-2 border-amber-400/70 text-center shadow-lg">
              <div className="text-[8px] font-bold uppercase tracking-widest text-amber-300/80 leading-none">
                {labelBi('残カウント', 'COUNT', lang)}
              </div>
              <div
                className={`font-serif font-black text-xl sm:text-2xl leading-none mt-0.5 ${
                  displayCount <= 15 ? 'text-red-400 animate-pulse' : 'text-amber-200'
                }`}
              >
                {String(displayCount).padStart(2, '0')}
              </div>
            </div>

            {/* Player Castle HP */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold leading-none mb-1">
                <span className="text-sky-200 font-black">{st.player.castleHp.toFixed(1)}%</span>
                <span className="text-sky-400 truncate">
                  {labelBi('自城', 'YOUR CASTLE', lang)}
                </span>
              </div>
              <div className="h-2.5 sm:h-3 rounded-full bg-stone-900 border border-sky-500/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-sky-600 via-sky-400 to-cyan-300 transition-all duration-200 ml-auto"
                  style={{ width: `${st.player.castleHp}%` }}
                />
              </div>
            </div>
          </div>

          {/* Utility Mini-Strip floating top-right inside battlefield */}
          <div className="absolute top-[52px] right-2 z-20 flex items-center gap-1">
            <button
              onClick={() => {
                st.speedMultiplier = st.speedMultiplier === 1 ? 1.5 : 1;
                setUiTick((t) => t + 1);
              }}
              className={`px-1.5 py-1 rounded bg-black/70 border text-[10px] font-bold flex items-center gap-0.5 ${
                st.speedMultiplier > 1
                  ? 'border-amber-400 text-amber-300'
                  : 'border-stone-700 text-stone-300'
              }`}
              title="Toggle 1.0x / 1.5x battle speed"
            >
              <FastForward className="w-3 h-3" />
              {st.speedMultiplier}x
            </button>
            <button
              onClick={cycleLayout}
              className="p-1 rounded bg-black/70 border border-stone-700 text-stone-300 hover:text-amber-300"
              title={`Screen Split Mode: ${layoutMode.toUpperCase()} (Great for iPhone Duo / Foldables)`}
            >
              {layoutMode === 'horizontal' ? (
                <Columns2 className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <Rows2 className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              onClick={() =>
                onSetLang(lang === 'bilingual' ? 'jp' : lang === 'jp' ? 'en' : 'bilingual')
              }
              className="px-1.5 py-1 rounded bg-black/70 border border-stone-700 text-[10px] font-bold text-amber-200"
              title="Switch Bilingual / Pure JP / EN"
            >
              {lang === 'bilingual' ? '日/EN' : lang === 'jp' ? '日' : 'EN'}
            </button>
            <button
              onClick={() => {
                const next = !bgmOn;
                setBgmOn(next);
                soundEngine.setBgmEnabled(next);
              }}
              className={`p-1 rounded bg-black/70 border ${
                bgmOn ? 'border-amber-400/60 text-amber-300' : 'border-stone-700 text-stone-500'
              }`}
              title="Toggle Taiko/Shamisen Battle BGM"
            >
              <Music className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                const next = !voiceOn;
                setVoiceOn(next);
                soundEngine.setVoiceEnabled(next);
              }}
              className={`px-1.5 py-1 rounded bg-black/70 border text-[10px] font-bold ${
                voiceOn ? 'border-emerald-400/60 text-emerald-300' : 'border-stone-700 text-stone-500'
              }`}
              title="Toggle Japanese Arcade Announcer & Warlord Voices"
            >
              声
            </button>
            <button
              onClick={onToggleMute}
              className="p-1 rounded bg-black/70 border border-stone-700 text-stone-300"
              title="Toggle Audio SFX"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => {
                st.paused = !st.paused;
                setUiTick((t) => t + 1);
              }}
              className="p-1 rounded bg-black/70 border border-stone-700 text-stone-200"
              title="Pause (P)"
            >
              {st.paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onExit}
              className="p-1 rounded bg-black/70 border border-stone-700 text-stone-300 hover:text-red-300"
              title="Exit to Lobby"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Drill Objectives Panel (Top-Left inside battlefield during Drills) */}
          {drillDef && (
            <div className="absolute top-[52px] left-2 z-20 max-w-[230px] sm:max-w-[280px] rounded-xl bg-black/80 border border-emerald-500/45 p-2 text-[10px] sm:text-xs backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-black text-emerald-300 truncate">
                  DRILL {drillDef.number}: {drillDef.titleEn.split(':')[0]}
                </span>
                <button
                  onClick={() => setShowTips((s) => !s)}
                  className="text-[9px] text-amber-300 underline shrink-0"
                >
                  {showTips ? 'Hide Tips' : 'Tips'}
                </button>
              </div>
              <div className="space-y-1">
                {st.drillObjectives.map((obj) => {
                  const done = obj.current >= obj.target;
                  return (
                    <div
                      key={obj.id}
                      className={`flex items-center justify-between gap-2 ${
                        done ? 'text-emerald-300 line-through opacity-80' : 'text-stone-100'
                      }`}
                    >
                      <span className="flex items-center gap-1 truncate">
                        <CheckCircle2
                          className={`w-3 h-3 shrink-0 ${done ? 'text-emerald-400' : 'text-stone-600'}`}
                        />
                        {lang === 'jp' ? obj.labelJp : obj.labelEn}
                      </span>
                      <span className="font-black shrink-0">
                        {Math.min(obj.current, obj.target)}/{obj.target}
                      </span>
                    </div>
                  );
                })}
              </div>
              {showTips && drillDef.tips.length > 0 && (
                <div className="mt-1.5 pt-1.5 border-t border-white/10 space-y-1 text-[10px] text-amber-100/90 leading-snug">
                  {drillDef.tips.map((t, i) => (
                    <div key={i}>• {lang === 'jp' ? t.jp : t.en}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Arcade Coach Toast (During normal AI battles) */}
          {!drillDef && coachEnabled && st.coachTip && st.elapsedSec - st.coachTip.timestampSec < 6.5 && (
            <div
              className={`absolute top-[52px] left-2 z-20 max-w-[260px] sm:max-w-[330px] rounded-xl px-2.5 py-2 border backdrop-blur-sm text-[10px] sm:text-xs shadow-lg ${
                st.coachTip.severity === 'warn'
                  ? 'bg-red-950/85 border-red-400/60 text-red-100'
                  : st.coachTip.severity === 'good'
                  ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-100'
                  : 'bg-slate-900/85 border-sky-400/50 text-sky-100'
              }`}
            >
              <div className="font-black text-amber-300">
                🎓 {labelBi(st.coachTip.titleJp, st.coachTip.titleEn, lang)}
              </div>
              <div className="mt-0.5 leading-snug opacity-95">{st.coachTip.bodyEn}</div>
            </div>
          )}

          {/* 2.5D Battlefield Canvas */}
          <div ref={canvasWrapRef} className="relative flex-1 min-h-0 w-full">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onContextMenu={(e) => e.preventDefault()}
              className="touch-board w-full h-full block"
            />
            {/* Dramatic SEGA-Style Stratagem / Style / Battle Art Cut-In Overlay */}
            <CutInOverlay cutIn={st.activeCutIn} lang={lang} />
          </div>

          {/* Bottom Battlefield Gauges: Style Gauge (Left) + Morale Gauge & Active Stratagem (Right) */}
          <div className="shrink-0 z-20 grid grid-cols-12 gap-1.5 px-2 sm:px-3 py-1.5 bg-gradient-to-t from-black/95 to-black/75 border-t border-amber-500/25 items-center">
            {/* Left: Style Gauge (流派ゲージ) */}
            <div className="col-span-5 sm:col-span-4">
              <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold leading-none mb-1">
                <span style={{ color: playerStyle.color }} className="truncate">
                  {labelBi(playerStyle.nameJp, playerStyle.nameEn, lang)}
                </span>
                <span className="text-stone-300">
                  {nextStyleTier <= 3
                    ? `T${nextStyleTier}: ${Math.min(100, Math.floor((st.player.styleGauge / (nextStyleTier * 100)) * 100))}%`
                    : 'MAX'}
                </span>
              </div>
              <div className="relative h-2.5 rounded-full bg-stone-900 border border-purple-500/40 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${(st.player.styleGauge / 300) * 100}%`,
                    backgroundColor: playerStyle.color,
                  }}
                />
                {/* Tier 1/2 notches */}
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/50" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/50" />
              </div>
            </div>

            {/* Right: Morale Gauge (士気) + Caster Stratagem Preview */}
            <div className="col-span-7 sm:col-span-8">
              <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[11px] font-bold leading-none mb-1">
                <span className="truncate text-amber-200">
                  {caster ? (
                    <>
                      {st.player.lockedUnitUid ? '🔒 ' : ''}
                      {lang === 'en' ? caster.card.stratagem.nameEn : caster.card.stratagem.nameJp}
                      <span className="text-sky-300 ml-1">
                        (士気{caster.card.stratagem.moraleCost})
                      </span>
                    </>
                  ) : (
                    'Select Warlord'
                  )}
                </span>
                <span className="font-black text-sky-300 shrink-0">
                  {labelBi('士気', 'MORALE', lang)} {st.player.morale.toFixed(1)} / {st.player.maxMorale}
                </span>
              </div>
              {/* Segmented Arcade Morale Bar */}
              <div className="relative h-3 rounded-full bg-stone-900 border border-sky-400/50 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    canCastStratagem
                      ? 'bg-gradient-to-r from-sky-500 via-cyan-300 to-amber-300'
                      : 'bg-gradient-to-r from-sky-800 to-sky-500'
                  }`}
                  style={{
                    width: `${Math.min(100, (st.player.morale / st.player.maxMorale) * 100)}%`,
                  }}
                />
                {/* Morale integer tick notches */}
                {Array.from({ length: Math.floor(st.player.maxMorale) - 1 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="absolute inset-y-0 w-px bg-black/55"
                    style={{ left: `${((idx + 1) / st.player.maxMorale) * 100}%` }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* PRE-MATCH SCOUT & STYLE SELECTION OVERLAY (流派選択) */}
          {st.phase === 'scout' && (
            <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-3">
              <div className="w-full max-w-xl max-h-full arcade-scroll rounded-2xl border-2 border-amber-400/60 bg-[#14111d]/95 p-3 sm:p-5 shadow-2xl space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">
                      PRE-BATTLE SCOUT &amp; FORMATION
                    </div>
                    <h2 className="font-serif font-black text-base sm:text-xl text-amber-100">
                      {labelBi('流派を選択して出陣配置！', 'Choose Your Style (流派) & Deploy!', lang)}
                    </h2>
                  </div>
                  <div className="px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 font-black text-amber-300 text-sm">
                    {Math.ceil(st.scoutTimer)}s
                  </div>
                </div>

                {/* Enemy Deck Preview */}
                <div className="rounded-xl bg-red-950/35 border border-red-500/30 p-2">
                  <div className="text-[10px] font-bold text-red-300 mb-1">
                    {labelBi('敵軍デッキ確認', 'OPPONENT DECK SCOUT', lang)} ({difficulty.toUpperCase()})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {st.units
                      .filter((u) => u.team === 'enemy')
                      .map((e) => (
                        <span
                          key={e.uid}
                          className="px-2 py-0.5 rounded bg-black/55 border border-red-500/40 text-[10px] font-bold text-stone-100"
                        >
                          {FACTION_META[e.card.faction].kanji} {e.card.nameJp} ({CLASS_META[e.card.unitClass].shortJp} • 武{e.card.might})
                        </span>
                      ))}
                  </div>
                </div>

                {/* 4 Style Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STYLES.map((s) => {
                    const selected = st.player.styleId === s.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => {
                          selectPlayerStyle(st, s.id as StyleId);
                          setUiTick((t) => t + 1);
                        }}
                        style={{ borderColor: selected ? s.color : undefined }}
                        className={`rounded-xl p-2 border-2 text-left transition ${
                          selected
                            ? 'bg-stone-800 shadow-lg'
                            : 'bg-black/45 border-stone-800 hover:border-stone-600'
                        }`}
                      >
                        <div className="font-black text-xs sm:text-sm" style={{ color: s.color }}>
                          {s.nameJp}
                        </div>
                        <div className="text-[10px] font-bold text-white">{s.nameEn}</div>
                        <div className="text-[9px] text-stone-400 mt-0.5 leading-tight">
                          {s.summaryEn}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[10px] sm:text-xs text-sky-300">
                    Tip: You can slide your cards on the Flat Reader below before battle starts!
                  </span>
                  <button
                    onClick={() => {
                      soundEngine.unlock();
                      startMatchFromScout(st);
                      setUiTick((t) => t + 1);
                    }}
                    className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-sm shadow-lg"
                  >
                    {labelBi('開戦！', 'START BATTLE (Space)', lang)}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PAUSE OVERLAY */}
          {st.paused && st.phase !== 'finished' && (
            <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="rounded-2xl border border-amber-500/45 bg-[#161320] p-6 text-center space-y-3 max-w-xs w-full">
                <h3 className="font-serif font-black text-2xl text-amber-200">
                  {labelBi('一時停止', 'PAUSED', lang)}
                </h3>
                <button
                  onClick={() => {
                    st.paused = false;
                    setUiTick((t) => t + 1);
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-black font-black"
                >
                  Resume Battle
                </button>
                <button
                  onClick={resetBattle}
                  className="w-full py-2 rounded-xl bg-stone-800 hover:bg-stone-700 font-bold text-sm"
                >
                  Restart Match
                </button>
                <button
                  onClick={onExit}
                  className="w-full py-2 rounded-xl bg-red-950/70 hover:bg-red-900/70 border border-red-500/40 font-bold text-sm text-red-200"
                >
                  Return to Lobby
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ============================================================
            SCREEN 2 (BOTTOM / RIGHT): VIRTUAL FLAT READER + 4 CABINET BUTTONS
           ============================================================ */}
        <section className="reader-shell relative min-h-0 min-w-0 bg-[#0b0a10] p-1.5 sm:p-2.5">
          <div className="reader-inner gap-1.5 sm:gap-2.5">
          {/* Left Arcade Buttons Column (Shown when Screen 2 width >= 600px) */}
          <div className="reader-side-btns flex-col justify-between gap-2 w-[108px] lg:w-[136px] shrink-0">
            {/* 🔴 STRATAGEM BUTTON (計略) */}
            <button
              onClick={handleCastStratagem}
              disabled={!canCastStratagem}
              title={caster ? `${caster.card.stratagem.nameEn}: ${caster.card.stratagem.descriptionEn}` : ''}
              className={`flex-1 rounded-2xl border-2 p-2 flex flex-col items-center justify-center text-center transition active:scale-95 ${
                canCastStratagem
                  ? 'bg-gradient-to-b from-red-500 to-red-800 border-amber-300 text-white shadow-lg shadow-red-600/40 animate-pulse-gold'
                  : 'bg-red-950/35 border-red-900/60 text-red-300/45 cursor-not-allowed'
              }`}
            >
              <Flame className="w-5 h-5 mb-0.5" />
              <div className="font-serif font-black text-base leading-none">計略</div>
              <div className="text-[10px] font-bold opacity-90 mt-0.5">STRATAGEM</div>
              <div className="text-[9px] mt-1 px-1.5 py-0.5 rounded bg-black/40 font-mono">
                Space
              </div>
            </button>

            {/* 🟢 STRATAGEM LOCK BUTTON (計略ロック) */}
            <button
              onClick={handleToggleLock}
              className={`h-[72px] rounded-2xl border-2 p-1.5 flex flex-col items-center justify-center text-center transition active:scale-95 ${
                st.player.lockedUnitUid
                  ? 'bg-gradient-to-b from-emerald-500 to-emerald-800 border-emerald-200 text-white shadow-lg shadow-emerald-500/35'
                  : 'bg-emerald-950/45 border-emerald-700/60 text-emerald-200 hover:bg-emerald-900/50'
              }`}
            >
              {st.player.lockedUnitUid ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              <div className="font-bold text-xs leading-tight mt-0.5">
                {labelBi('計略ロック', 'LOCK', lang)}
              </div>
              <div className="text-[9px] opacity-75 font-mono">E</div>
            </button>
          </div>

          {/* Center: VIRTUAL FLAT READER */}
          <div className="flex-1 min-h-0 min-w-0 relative">
            <FlatReaderBoard
              battleState={st}
              lang={lang}
              groupMode={groupMode}
              onMoveUnit={handleMoveUnit}
              onTriggerClassAction={handleTriggerClassAction}
              onSelectActive={handleSelectActive}
            />
          </div>

          {/* Right Arcade Buttons Column (Shown when Screen 2 width >= 560px) */}
          <div className="reader-side-btns flex-col justify-between gap-2 w-[108px] lg:w-[136px] shrink-0">
            {/* 🟣 STYLE BUTTON (流派) */}
            <button
              onClick={handleActivateStyle}
              disabled={!canUseStyle}
              title={
                nextStyleTier <= 3
                  ? playerStyle.tiers[nextStyleTier - 1].descriptionEn
                  : 'All 3 Style Tiers activated'
              }
              className={`flex-1 rounded-2xl border-2 p-1.5 flex flex-col items-center justify-center text-center transition active:scale-95 ${
                canUseStyle
                  ? 'bg-gradient-to-b from-purple-500 to-purple-800 border-purple-200 text-white shadow-lg shadow-purple-500/40 animate-pulse-gold'
                  : 'bg-purple-950/35 border-purple-900/60 text-purple-300/45 cursor-not-allowed'
              }`}
            >
              <Shield className="w-4 h-4" />
              <div className="font-serif font-black text-sm leading-tight">流派</div>
              <div className="text-[9px] font-bold">
                {nextStyleTier <= 3 ? `STYLE T${nextStyleTier}` : 'MAXED'}
              </div>
              <div className="text-[9px] opacity-80 font-mono">R</div>
            </button>

            {/* 🔵 BATTLE ART BUTTON (戦器) */}
            <button
              onClick={handleActivateArtifact}
              disabled={!canUseArtifact}
              title={`${playerArtifact.nameEn}: ${playerArtifact.descriptionEn}`}
              className={`flex-1 rounded-2xl border-2 p-1.5 flex flex-col items-center justify-center text-center transition active:scale-95 ${
                canUseArtifact
                  ? 'bg-gradient-to-b from-sky-500 to-blue-800 border-sky-200 text-white shadow-lg shadow-sky-500/40'
                  : 'bg-sky-950/30 border-sky-900/50 text-sky-300/40 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <div className="font-serif font-black text-sm leading-tight">戦器</div>
              <div className="text-[9px] font-bold">
                {st.player.artifactUsed ? 'USED' : 'BATTLE ART'}
              </div>
              <div className="text-[9px] opacity-80 font-mono">F</div>
            </button>

            {/* Quick Helpers: Class Action + Short Stratagem (短計) + Pivot + Group Push */}
            <div className="grid grid-cols-2 gap-1">
              <button
                onClick={() => handleTriggerClassAction()}
                disabled={!activeSupportsManualAction}
                title="Trigger Spear Thrust (W), Sword Slash (S), or Gun Volley (D)"
                className={`py-1.5 rounded-xl border-2 text-[9px] font-black flex flex-col items-center justify-center active:scale-95 ${
                  activeSupportsManualAction
                    ? 'bg-gradient-to-b from-amber-400 to-amber-600 border-yellow-200 text-black shadow-md'
                    : 'bg-stone-900 border-stone-800 text-stone-600'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>
                  {activeUnit?.card.unitClass === 'spear'
                    ? '槍撃'
                    : activeUnit?.card.unitClass === 'sword'
                    ? '斬撃'
                    : activeUnit?.card.unitClass === 'gun'
                    ? '射撃'
                    : 'W/S/D'}
                </span>
              </button>
              <button
                onClick={handleActivateTankei}
                disabled={!canUseTankei}
                title={casterTankei ? `${casterTankei.nameEn} (${casterTankei.moraleCost} Morale): ${casterTankei.descriptionEn} [Hotkey T]` : 'Short Stratagem (T)'}
                className={`py-1.5 rounded-xl border-2 text-[9px] font-black flex flex-col items-center justify-center active:scale-95 ${
                  canUseTankei
                    ? 'bg-gradient-to-b from-orange-500 to-orange-700 border-amber-200 text-white shadow'
                    : 'bg-orange-950/35 border-orange-900/50 text-orange-300/40'
                }`}
              >
                <span>短計</span>
                <span className="text-[7px] font-mono">T ({casterTankei?.moraleCost ?? 1})</span>
              </button>
              <button
                onClick={handlePivotActive}
                title="In-Place Card Pivot: Turn Spear/Gun toward nearest enemy without walking (Hotkey G)"
                className="py-1 rounded-lg border bg-stone-900 border-stone-700 text-sky-200 hover:border-sky-400 text-[8px] font-black flex items-center justify-center gap-0.5"
              >
                <Compass className="w-3 h-3" />
                <span>向(G)</span>
              </button>
              <button
                onClick={() => setGroupMode((g) => !g)}
                title="Group Push: Slide all units together (Hotkey A)"
                className={`py-1 rounded-lg border text-[8px] font-black flex items-center justify-center gap-0.5 ${
                  groupMode
                    ? 'bg-amber-500 text-black border-amber-300'
                    : 'bg-stone-900 border-stone-700 text-stone-300 hover:border-amber-400/50'
                }`}
              >
                <Hand className="w-3 h-3" />
                <span>全軍</span>
              </button>
            </div>
          </div>

          {/* Compact / Mobile / Horizontal-Duo Bottom Thumb-Bar (Shown when Screen 2 width < 600px) */}
          <div className="reader-bottom-btns shrink-0 grid-cols-7 gap-1 pt-0.5">
            <button
              onClick={handleCastStratagem}
              disabled={!canCastStratagem}
              className={`py-2 rounded-xl border-2 flex flex-col items-center justify-center leading-none active:scale-95 ${
                canCastStratagem
                  ? 'bg-gradient-to-b from-red-500 to-red-800 border-amber-300 text-white shadow-md'
                  : 'bg-red-950/40 border-red-900/60 text-red-300/45'
              }`}
            >
              <span className="font-serif font-black text-xs">計略</span>
              <span className="text-[7px] font-bold mt-0.5">SKILL</span>
            </button>

            <button
              onClick={handleActivateTankei}
              disabled={!canUseTankei}
              className={`py-2 rounded-xl border-2 flex flex-col items-center justify-center leading-none active:scale-95 ${
                canUseTankei
                  ? 'bg-gradient-to-b from-orange-500 to-orange-700 border-amber-200 text-white shadow'
                  : 'bg-orange-950/40 border-orange-900/60 text-orange-300/45'
              }`}
            >
              <span className="text-[10px] font-black">短計</span>
              <span className="text-[7px]">{casterTankei ? `士${casterTankei.moraleCost}` : 'TK'}</span>
            </button>

            <button
              onClick={handleToggleLock}
              className={`py-2 rounded-xl border-2 flex flex-col items-center justify-center leading-none active:scale-95 ${
                st.player.lockedUnitUid
                  ? 'bg-emerald-600 border-emerald-200 text-white'
                  : 'bg-emerald-950/50 border-emerald-700/70 text-emerald-200'
              }`}
            >
              <span className="text-[9px] font-black">ロック</span>
              <span className="text-[7px]">LOCK</span>
            </button>

            <button
              onClick={handleActivateStyle}
              disabled={!canUseStyle}
              className={`py-2 rounded-xl border-2 flex flex-col items-center justify-center leading-none active:scale-95 ${
                canUseStyle
                  ? 'bg-purple-600 border-purple-200 text-white'
                  : 'bg-purple-950/40 border-purple-900/60 text-purple-300/45'
              }`}
            >
              <span className="text-[10px] font-black">流派</span>
              <span className="text-[7px]">{nextStyleTier <= 3 ? `T${nextStyleTier}` : 'MAX'}</span>
            </button>

            <button
              onClick={handleActivateArtifact}
              disabled={!canUseArtifact}
              className={`py-2 rounded-xl border-2 flex flex-col items-center justify-center leading-none active:scale-95 ${
                canUseArtifact
                  ? 'bg-sky-600 border-sky-200 text-white'
                  : 'bg-sky-950/40 border-sky-900/60 text-sky-300/45'
              }`}
            >
              <span className="text-[10px] font-black">戦器</span>
              <span className="text-[7px]">ART</span>
            </button>

            <button
              onClick={() => handleTriggerClassAction()}
              disabled={!activeSupportsManualAction}
              className={`py-2 rounded-xl border-2 flex flex-col items-center justify-center leading-none active:scale-95 ${
                activeSupportsManualAction
                  ? 'bg-gradient-to-b from-amber-400 to-amber-600 border-yellow-200 text-black font-black shadow-md'
                  : 'bg-stone-900 border-stone-800 text-stone-600'
              }`}
            >
              <span className="text-[10px] font-black">
                ⚡
                {activeUnit?.card.unitClass === 'spear'
                  ? '槍撃'
                  : activeUnit?.card.unitClass === 'sword'
                  ? '斬撃'
                  : activeUnit?.card.unitClass === 'gun'
                  ? '射撃'
                  : '技'}
              </span>
              <span className="text-[7px] font-bold mt-0.5">ACT</span>
            </button>

            <div className="flex flex-col gap-1">
              <button
                onClick={handlePivotActive}
                className="flex-1 rounded-lg border border-sky-600/60 bg-sky-950/50 text-sky-200 text-[8px] font-black"
              >
                ↻向
              </button>
              <button
                onClick={() => setGroupMode((g) => !g)}
                className={`flex-1 rounded-lg border text-[8px] font-black ${
                  groupMode
                    ? 'bg-amber-500 text-black border-amber-200'
                    : 'bg-stone-900 border-stone-700 text-stone-300'
                }`}
              >
                全軍
              </button>
            </div>
          </div>
          </div>
        </section>
      </div>

      {/* ============================================================
          POST-MATCH ARCADE BREAKDOWN OVERLAY
         ============================================================ */}
      {st.phase === 'finished' && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[90dvh] rounded-2xl border-2 border-amber-400/60 bg-[#14111d] flex flex-col overflow-hidden shadow-2xl">
            <div
              className={`p-4 text-center border-b border-white/10 ${
                st.winner === 'player'
                  ? 'bg-gradient-to-r from-amber-900/50 via-amber-700/40 to-amber-900/50'
                  : 'bg-gradient-to-r from-red-950/70 via-red-900/40 to-red-950/70'
              }`}
            >
              <div className="font-serif font-black text-3xl text-amber-200 tracking-wider">
                {st.winReasonJp}
              </div>
              <div className="text-sm font-black uppercase tracking-widest text-white/90 mt-0.5">
                {st.winReasonEn}
              </div>
              <div className="mt-2 flex items-center justify-center gap-6 text-xs font-bold">
                <span className="text-sky-300">Your Castle: {st.player.castleHp.toFixed(1)}%</span>
                <span className="text-stone-400">vs</span>
                <span className="text-red-300">Enemy Castle: {st.enemy.castleHp.toFixed(1)}%</span>
              </div>
            </div>

            <div className="p-4 arcade-scroll space-y-3 text-xs">
              {/* Castle Vitality Timeline Graph (Authentic Arcade Post-Match Graph) */}
              {st.stats.castleHpHistory.length >= 2 && (
                <CastleTimelineChart history={st.stats.castleHpHistory} />
              )}

              {/* Action Metrics Grid */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <StatBox label="突撃 Charges" value={st.stats.chargesLanded} color="text-orange-300" />
                <StatBox label="迎撃 Intercepts" value={st.stats.interceptsLanded} color="text-yellow-300" />
                <StatBox label="槍撃 Thrusts" value={st.stats.spearThrustsLanded} color="text-sky-300" />
                <StatBox label="斬撃 Slashes" value={st.stats.slashesLanded} color="text-emerald-300" />
                <StatBox label="射撃 Volleys" value={st.stats.gunVolleysFired} color="text-amber-300" />
                <StatBox label="走射 Bow Hits" value={st.stats.runAndShootHits} color="text-lime-300" />
                <StatBox label="攻城 Sieges" value={`${st.stats.siegesLanded} (${st.stats.gateSiegesLanded} Gate)`} color="text-amber-200" />
                <StatBox label="計略 Stratagems" value={st.stats.stratagemsCast} color="text-pink-300" />
                <StatBox label="撤退 Lost" value={st.stats.unitsLost} color="text-red-300" />
              </div>

              {/* Arcade Practice Feedback */}
              <div className="rounded-xl bg-black/45 border border-stone-800 p-3 space-y-1.5">
                <div className="font-bold text-amber-300">🎓 Arcade Practice Notes</div>
                {st.player.moraleWastedSec > 8 ? (
                  <p className="text-red-200">
                    • Your Morale sat at max for {Math.round(st.player.moraleWastedSec)}s. Try spending Morale earlier on Command Stratagems so regeneration keeps ticking!
                  </p>
                ) : (
                  <p className="text-emerald-200">
                    • Great Morale efficiency! You kept your Morale bar flowing without capping out.
                  </p>
                )}
                {st.stats.unitsLost >= 4 && (
                  <p className="text-amber-200">
                    • You lost {st.stats.unitsLost} units to defeat (撤退). Pull wounded cards back into 城内 (bottom zone) to heal in ~5s instead of waiting ~28s!
                  </p>
                )}
                {st.stats.stylesActivated === 0 && !drillDef && (
                  <p className="text-purple-200">
                    • Remember to press 🟣 流派 (R) once your Style Gauge passes Tier 1/2/3!
                  </p>
                )}
                {!st.stats.artifactActivated && !drillDef && (
                  <p className="text-sky-200">
                    • You still had your once-per-match 🔵 戦器 Battle Art (F) unused—combo it with a Stratagem for a massive swing!
                  </p>
                )}
              </div>
            </div>

            <div className="p-3 border-t border-white/10 flex flex-wrap gap-2 justify-end bg-black/40">
              {st.replayFrames.length >= 2 && (
                <button
                  onClick={() => setShowReplay(true)}
                  className="mr-auto px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5"
                >
                  <Film className="w-4 h-4" />
                  <span>{labelBi('リプレイ', 'Watch Replay', lang)}</span>
                </button>
              )}
              <button
                onClick={onExit}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 font-bold text-xs sm:text-sm"
              >
                Lobby
              </button>
              <button
                onClick={resetBattle}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                Rematch
              </button>
              {drillDef && nextDrillDef && st.drillCompleted && (
                <button
                  onClick={() => onNextDrill(nextDrillDef.id)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs sm:text-sm"
                >
                  Next: Drill {nextDrillDef.number} →
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Interactive Post-Match Replay Player */}
      {showReplay && (
        <ReplayViewerModal
          frames={st.replayFrames}
          markers={st.replayMarkers}
          mapId={st.mapId}
          lang={lang}
          onClose={() => setShowReplay(false)}
        />
      )}
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: number | string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="rounded-lg bg-black/45 border border-stone-800 p-2">
    <div className="text-[10px] text-stone-400">{label}</div>
    <div className={`text-sm font-black mt-0.5 ${color}`}>{value}</div>
  </div>
);

const CastleTimelineChart: React.FC<{
  history: Array<{ count: number; player: number; enemy: number }>;
}> = ({ history }) => {
  const maxCount = Math.max(1, history[0]?.count ?? 99);
  const toPoints = (key: 'player' | 'enemy') =>
    history
      .map((pt) => {
        const x = ((maxCount - pt.count) / maxCount) * 280 + 10;
        const y = 76 - (pt[key] / 100) * 66;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="rounded-xl bg-black/50 border border-stone-800 p-2.5">
      <div className="flex items-center justify-between text-[10px] font-bold mb-1">
        <span className="text-stone-400">城ゲージ推移 • Castle HP Timeline</span>
        <span className="flex items-center gap-2">
          <span className="text-sky-300">━ You</span>
          <span className="text-red-400">━ Enemy</span>
        </span>
      </div>
      <svg viewBox="0 0 300 84" className="w-full h-20">
        <line x1="10" y1="10" x2="290" y2="10" stroke="rgba(255,255,255,0.08)" />
        <line x1="10" y1="43" x2="290" y2="43" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
        <line x1="10" y1="76" x2="290" y2="76" stroke="rgba(255,255,255,0.16)" />
        <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={toPoints('player')} />
        <polyline fill="none" stroke="#f87171" strokeWidth="2.5" points={toPoints('enemy')} />
      </svg>
    </div>
  );
};
