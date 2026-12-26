import React, { useCallback, useRef, useState } from 'react';
import { CLASS_META, FACTION_META, labelBi } from '../data/i18n';
import { getEffectiveMight } from '../engine/battleEngine';
import { BattlefieldUnit, BattleState, LanguageMode } from '../types/game';

interface FlatReaderBoardProps {
  battleState: BattleState;
  lang: LanguageMode;
  groupMode: boolean;
  onMoveUnit: (uid: string, fx: number, fy: number, setActive?: boolean) => void;
  onTriggerClassAction: (uid: string, angle?: number) => void;
  onSelectActive: (uid: string) => void;
}

interface PointerTrack {
  mode: 'single' | 'group' | 'box';
  uid?: string;
  groupOffsets?: Array<{ uid: string; dx: number; dy: number }>;
  startFx: number;
  startFy: number;
  lastFx: number;
  lastFy: number;
  lastTime: number;
  lastAngle: number;
  angleAccum: number;
  lastFlickTime: number;
  samples: Array<{ fx: number; fy: number; t: number }>;
}

export const FlatReaderBoard: React.FC<FlatReaderBoardProps> = ({
  battleState,
  lang,
  groupMode,
  onMoveUnit,
  onTriggerClassAction,
  onSelectActive,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, PointerTrack>>(new Map());
  const lastTapRef = useRef<{ uid: string; time: number } | null>(null);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [boxRect, setBoxRect] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(
    null
  );

  const playerUnits = battleState.units.filter((u) => u.team === 'player');
  const visibleEnemies = battleState.units.filter(
    (u) => u.team === 'enemy' && u.zone === 'field' && !u.isAmbushHidden && !u.isStealthHidden
  );

  const clientToBoardField = useCallback((clientX: number, clientY: number) => {
    const el = boardRef.current;
    if (!el) return { fx: 0.5, fy: 0.75 };
    const rect = el.getBoundingClientRect();
    const fx = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / Math.max(1, rect.width)));
    const fy = Math.max(0.04, Math.min(0.97, (clientY - rect.top) / Math.max(1, rect.height)));
    return { fx, fy };
  }, []);

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    unit: BattlefieldUnit
  ) => {
    e.stopPropagation();
    // Right-click triggers class action immediately!
    if (e.button === 2) {
      e.preventDefault();
      onSelectActive(unit.uid);
      onTriggerClassAction(unit.uid);
      return;
    }

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const { fx, fy } = clientToBoardField(e.clientX, e.clientY);
    const now = performance.now();

    // Double-tap on touch/mouse triggers Class Action (Spear Thrust / Sword Slash / Gun Volley)!
    if (lastTapRef.current && lastTapRef.current.uid === unit.uid && now - lastTapRef.current.time < 320) {
      onTriggerClassAction(unit.uid);
      lastTapRef.current = null;
    } else {
      lastTapRef.current = { uid: unit.uid, time: now };
    }

    onSelectActive(unit.uid);

    // If Group Mode is enabled OR this card is part of a multi-selected group, move the group together!
    const activeGroup = groupMode
      ? playerUnits.filter((u) => u.zone !== 'dead').map((u) => u.uid)
      : selectedUids.includes(unit.uid) && selectedUids.length > 1
      ? selectedUids
      : null;

    if (activeGroup) {
      const offsets = activeGroup
        .map((id) => {
          const u = playerUnits.find((x) => x.uid === id);
          if (!u) return null;
          return { uid: id, dx: u.targetX - fx, dy: u.targetY - fy };
        })
        .filter((x): x is { uid: string; dx: number; dy: number } => Boolean(x));

      pointersRef.current.set(e.pointerId, {
        mode: 'group',
        uid: unit.uid,
        groupOffsets: offsets,
        startFx: fx,
        startFy: fy,
        lastFx: fx,
        lastFy: fy,
        lastTime: now,
        lastAngle: unit.facingAngle,
        angleAccum: 0,
        lastFlickTime: 0,
        samples: [{ fx, fy, t: now }],
      });
    } else {
      pointersRef.current.set(e.pointerId, {
        mode: 'single',
        uid: unit.uid,
        startFx: fx,
        startFy: fy,
        lastFx: fx,
        lastFy: fy,
        lastTime: now,
        lastAngle: unit.facingAngle,
        angleAccum: 0,
        lastFlickTime: 0,
        samples: [{ fx, fy, t: now }],
      });
    }
  };

  const handleBoardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const { fx, fy } = clientToBoardField(e.clientX, e.clientY);
    // Right-drag OR Shift-drag on empty board draws a multi-card selection box
    if (e.button === 2 || e.shiftKey) {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      pointersRef.current.set(e.pointerId, {
        mode: 'box',
        startFx: fx,
        startFy: fy,
        lastFx: fx,
        lastFy: fy,
        lastTime: performance.now(),
        lastAngle: 0,
        angleAccum: 0,
        lastFlickTime: 0,
        samples: [{ fx, fy, t: performance.now() }],
      });
      setBoxRect({ x1: fx, y1: fy, x2: fx, y2: fy });
    } else {
      setSelectedUids([]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const track = pointersRef.current.get(e.pointerId);
    if (!track) return;

    const { fx, fy } = clientToBoardField(e.clientX, e.clientY);
    const now = performance.now();
    const dtMs = Math.max(8, now - track.lastTime);

    if (track.mode === 'box') {
      setBoxRect({ x1: track.startFx, y1: track.startFy, x2: fx, y2: fy });
      return;
    }

    if (track.mode === 'group' && track.groupOffsets) {
      for (const item of track.groupOffsets) {
        onMoveUnit(item.uid, fx + item.dx, fy + item.dy, item.uid === track.uid);
      }
      track.lastFx = fx;
      track.lastFy = fy;
      track.lastTime = now;
      return;
    }

    if (track.mode === 'single' && track.uid) {
      const unit = playerUnits.find((u) => u.uid === track.uid);
      onMoveUnit(track.uid, fx, fy, true);

      // Maintain a rolling ~130ms touch sample window so 120Hz/ProMotion touchscreens
      // detect quick flicks accurately instead of failing on tiny 8ms frame deltas!
      track.samples.push({ fx, fy, t: now });
      while (track.samples.length > 2 && now - track.samples[0].t > 135) {
        track.samples.shift();
      }

      const dx = fx - track.lastFx;
      const dy = fy - track.lastFy;
      const moveDist = Math.hypot(dx, dy);

      if (unit && moveDist > 0.003) {
        const ang = Math.atan2(dy, dx);
        let dAng = ang - track.lastAngle;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        track.angleAccum += Math.abs(dAng);
        track.lastAngle = ang;

        const oldest = track.samples[0];
        const winDx = fx - oldest.fx;
        const winDy = fy - oldest.fy;
        const winDist = Math.hypot(winDx, winDy);
        const winSec = Math.max(0.016, (now - oldest.t) / 1000);
        const winVelocity = winDist / winSec;
        const winAngle = Math.atan2(winDy, winDx);
        const canGesture = now - track.lastFlickTime > 420;

        if (canGesture) {
          // Swordsman Swirl / rapid back-and-forth (斬撃)
          if (unit.card.unitClass === 'sword' && track.angleAccum > 1.8 && winVelocity > 0.3) {
            onTriggerClassAction(unit.uid, winAngle);
            track.lastFlickTime = now;
            track.angleAccum = 0;
          }
          // Spearman / Gunner crisp flick (槍撃 / 射撃) — responsive on 60Hz/120Hz iPhone & mouse
          else if (
            (unit.card.unitClass === 'spear' || unit.card.unitClass === 'gun') &&
            winDist >= 0.032 &&
            winVelocity >= 0.5
          ) {
            onTriggerClassAction(unit.uid, winAngle);
            track.lastFlickTime = now;
            track.samples = [{ fx, fy, t: now }];
          }
        }
      }

      track.lastFx = fx;
      track.lastFy = fy;
      track.lastTime = now;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const track = pointersRef.current.get(e.pointerId);
    if (!track) return;

    // Catch ultra-short fast flicks that complete before a second move sample
    if (track.mode === 'single' && track.uid) {
      const unit = playerUnits.find((u) => u.uid === track.uid);
      const now = performance.now();
      const totalDist = Math.hypot(track.lastFx - track.startFx, track.lastFy - track.startFy);
      const totalSec = Math.max(0.02, (now - track.samples[0].t) / 1000);
      if (
        unit &&
        (unit.card.unitClass === 'spear' || unit.card.unitClass === 'gun') &&
        now - track.lastFlickTime > 420 &&
        totalDist >= 0.03 &&
        totalDist / totalSec >= 0.45
      ) {
        const ang = Math.atan2(track.lastFy - track.startFy, track.lastFx - track.startFx);
        onTriggerClassAction(unit.uid, ang);
      }
    }

    if (track.mode === 'box' && boxRect) {
      const minX = Math.min(boxRect.x1, boxRect.x2);
      const maxX = Math.max(boxRect.x1, boxRect.x2);
      const minY = Math.min(boxRect.y1, boxRect.y2);
      const maxY = Math.max(boxRect.y1, boxRect.y2);
      const inside = playerUnits
        .filter((u) => u.targetX >= minX && u.targetX <= maxX && u.targetY >= minY && u.targetY <= maxY)
        .map((u) => u.uid);
      setSelectedUids(inside);
      setBoxRect(null);
    }

    pointersRef.current.delete(e.pointerId);
  };

  return (
    <div
      ref={boardRef}
      onPointerDown={handleBoardPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
      className="touch-board relative w-full h-full rounded-xl overflow-hidden border border-amber-500/35 bg-gradient-to-b from-[#161922] via-[#12161e] to-[#0c1118] shadow-inner"
    >
      {/* Subtle Flat Reader LED Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
          backgroundSize: '12.5% 20%',
        }}
      />

      {/* Enemy Castle Strip indicator (Top of Flat Reader) */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-[10%] bg-red-950/45 border-b border-red-500/35 flex items-center justify-center">
        <div className="w-[26%] h-full bg-red-800/45 border-x border-amber-400/50 flex items-center justify-center text-[10px] font-bold text-amber-200/90 tracking-wider">
          {labelBi('敵城門', 'ENEMY GATE', lang)}
        </div>
      </div>

      {/* Midline */}
      <div className="pointer-events-none absolute top-1/2 inset-x-0 border-t border-dashed border-amber-400/20" />

      {/* Player Castle Zone (Bottom 18% — Drag here to Retreat & Heal!) */}
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[18%] bg-sky-950/60 border-t-2 border-sky-400/50 flex items-end justify-between px-3 pb-1 text-[10px] font-bold text-sky-200/90">
        <span>{labelBi('城内 (帰城回復)', 'CASTLE ZONE (HEAL)', lang)}</span>
        <span className="text-amber-300/80 hidden sm:inline">
          {labelBi('上へスライドで出城', 'SLIDE UP TO DEPLOY', lang)}
        </span>
      </div>

      {/* Watermark Header */}
      <div className="pointer-events-none absolute top-[12%] left-2.5 text-[10px] font-semibold uppercase tracking-widest text-stone-400/55">
        {labelBi('フラットリーダー盤面', 'FLAT READER BOARD', lang)}
        {groupMode ? ' • GROUP PUSH ON' : ''}
      </div>

      {/* Enemy Radar Blips on Flat Reader (Helps align Spears & Charges!) */}
      {visibleEnemies.map((enemy) => (
        <div
          key={`radar_${enemy.uid}`}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${enemy.x * 100}%`, top: `${enemy.y * 100}%` }}
        >
          <div
            className={`w-3.5 h-3.5 rounded-full border ${
              enemy.chargeAura
                ? 'bg-orange-500 border-yellow-300 animate-ping'
                : 'bg-red-600/75 border-red-300/80'
            }`}
          />
          <span className="text-[8px] font-bold text-red-300/85 leading-none mt-0.5">
            {CLASS_META[enemy.card.unitClass].shortJp}
          </span>
        </div>
      ))}

      {/* Multi-Select Box */}
      {boxRect && (
        <div
          className="pointer-events-none absolute border-2 border-sky-400 bg-sky-400/15 rounded"
          style={{
            left: `${Math.min(boxRect.x1, boxRect.x2) * 100}%`,
            top: `${Math.min(boxRect.y1, boxRect.y2) * 100}%`,
            width: `${Math.abs(boxRect.x2 - boxRect.x1) * 100}%`,
            height: `${Math.abs(boxRect.y2 - boxRect.y1) * 100}%`,
          }}
        />
      )}

      {/* Draggable Physical Warlord Cards */}
      {playerUnits.map((unit, idx) => {
        const faction = FACTION_META[unit.card.faction];
        const isActive = battleState.player.activeUnitUid === unit.uid;
        const isLocked = battleState.player.lockedUnitUid === unit.uid;
        const isSelected = groupMode || selectedUids.includes(unit.uid);
        const isDead = unit.zone === 'dead';
        const isCastle = unit.zone === 'castle';
        const effMight = getEffectiveMight(unit, battleState.elapsedSec);
        const hpPct = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));

        const cardX = isDead ? 0.16 + idx * 0.17 : unit.targetX;
        const rawCardY = isDead ? 0.87 : isCastle ? 0.87 : unit.targetY;
        // Clamp visual Y inside [12%..87%] so cards at Enemy Gate or inside 城内 never clip off the board!
        const visualY = Math.max(0.12, Math.min(0.87, rawCardY));
        const visualX = Math.max(0.08, Math.min(0.92, cardX));
        const compactCards = playerUnits.length >= 6;

        return (
          <div
            key={unit.uid}
            onPointerDown={(e) => handleCardPointerDown(e, unit)}
            style={{
              left: `${visualX * 100}%`,
              top: `${visualY * 100}%`,
              borderColor: isLocked ? '#34d399' : isActive ? '#38bdf8' : faction.border,
              backgroundColor: isDead ? '#1c1917' : faction.bg,
              boxShadow: isLocked
                ? '0 0 14px rgba(52,211,153,0.7)'
                : isActive
                ? '0 0 12px rgba(56,189,248,0.65)'
                : isSelected
                ? '0 0 10px rgba(251,191,36,0.6)'
                : '0 4px 10px rgba(0,0,0,0.6)',
            }}
            className={`touch-board absolute -translate-x-1/2 -translate-y-1/2 ${
              compactCards
                ? 'w-[46px] sm:w-[56px] h-[58px] sm:h-[68px]'
                : 'w-[54px] sm:w-[64px] h-[68px] sm:h-[78px]'
            } rounded-md border-2 cursor-grab active:cursor-grabbing flex flex-col justify-between p-1 transition-shadow ${
              isDead ? 'opacity-55 grayscale' : ''
            } ${isActive ? 'z-20 scale-105' : 'z-10'}`}
          >
            {/* Card Top Row: Cost + Class + Hotkey */}
            <div className="flex items-center justify-between text-[9px] font-black leading-none">
              <span className="px-1 py-0.5 rounded bg-black/65 text-amber-300">
                {unit.card.cost.toFixed(1)}
              </span>
              <span className="text-stone-200">{CLASS_META[unit.card.unitClass].shortJp}</span>
              <span className="text-stone-400 text-[8px]">{idx + 1}</span>
            </div>

            {/* Center Emblem / Respawn Timer */}
            <div className="flex-1 flex flex-col items-center justify-center leading-none">
              {isDead ? (
                <div className="text-center">
                  <div className="text-[8px] text-red-400 font-bold">撤退</div>
                  <div className="text-xs font-black text-white">
                    {Math.ceil(unit.respawnTimer)}s
                  </div>
                </div>
              ) : (
                <>
                  <div className="font-serif font-black text-base sm:text-lg text-amber-100 drop-shadow">
                    {unit.card.emblemKanji}
                  </div>
                  <div className="text-[8px] sm:text-[9px] font-bold text-stone-100 truncate max-w-full">
                    {lang === 'en' ? unit.card.nameEn.split(' ').slice(-1)[0] : unit.card.nameJp}
                  </div>
                </>
              )}
            </div>

            {/* Bottom Stats & HP Bar */}
            <div>
              <div className="flex justify-between text-[8px] font-bold leading-none mb-0.5">
                <span className={effMight > unit.card.might ? 'text-emerald-300' : 'text-amber-200'}>
                  武{effMight}
                </span>
                <span className="text-sky-200">知{unit.card.intel}</span>
              </div>
              <div className="w-full h-1.5 bg-black/75 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct > 35 ? '#38bdf8' : '#f97316',
                  }}
                />
              </div>
            </div>

            {/* Status badges */}
            {isLocked && (
              <div className="absolute -top-2 -right-2 px-1 rounded bg-emerald-500 text-black text-[8px] font-black shadow">
                LOCK
              </div>
            )}
            {unit.chargeAura && (
              <div className="absolute -top-2 -left-1 px-1 rounded bg-orange-500 text-black text-[8px] font-black shadow animate-pulse">
                突撃
              </div>
            )}
            {isCastle && !isDead && (
              <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-1 rounded bg-sky-500 text-black text-[7px] font-black">
                城内
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
