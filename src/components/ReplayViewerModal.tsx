import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Pause, Play, RotateCcw, X } from 'lucide-react';
import { CLASS_META, FACTION_META } from '../data/i18n';
import { getMapById } from '../data/mapsAndCampaigns';
import { getWarlordById } from '../data/warlords';
import { getViewportMetrics, projectToScreen } from '../renderer/battlefieldRenderer';
import { drawJapaneseCastle } from '../renderer/unitSprites';
import { LanguageMode, ReplayFrame, ReplayMarker } from '../types/game';

interface ReplayViewerModalProps {
  frames: ReplayFrame[];
  markers: ReplayMarker[];
  mapId: string;
  lang: LanguageMode;
  onClose: () => void;
}

export const ReplayViewerModal: React.FC<ReplayViewerModalProps> = ({
  frames,
  markers,
  mapId,
  lang,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);

  const safeIdx = Math.min(Math.max(0, frameIdx), Math.max(0, frames.length - 1));
  const current = frames[safeIdx];

  // Advance replay playback
  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const ms = Math.max(25, Math.round(160 / speed));
    const id = window.setInterval(() => {
      setFrameIdx((idx) => {
        if (idx >= frames.length - 1) {
          setPlaying(false);
          return idx;
        }
        return idx + 1;
      });
    }, ms);
    return () => window.clearInterval(id);
  }, [playing, speed, frames.length]);

  // Draw current replay frame onto 2.5D canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !current) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    const m = getViewportMetrics(w, h);
    const mapDef = getMapById(mapId);

    // Ground
    ctx.fillStyle = '#12101a';
    ctx.fillRect(0, 0, w, h);
    const tl = projectToScreen(0, 0, m);
    const tr = projectToScreen(1, 0, m);
    const br = projectToScreen(1, 1, m);
    const bl = projectToScreen(0, 1, m);
    const g = ctx.createLinearGradient(0, tl.sy, 0, bl.sy);
    g.addColorStop(0, mapDef.groundTint[0]);
    g.addColorStop(0.5, mapDef.groundTint[1]);
    g.addColorStop(1, mapDef.groundTint[2]);
    ctx.beginPath();
    ctx.moveTo(tl.sx, tl.sy);
    ctx.lineTo(tr.sx, tr.sy);
    ctx.lineTo(br.sx, br.sy);
    ctx.lineTo(bl.sx, bl.sy);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    // Terrains
    for (const tz of mapDef.terrains) {
      const p = projectToScreen(tz.x, tz.y, m);
      const rx = tz.rx * w * p.scale * 0.9;
      const ry = tz.ry * (h - m.padTop - m.padBottom);
      ctx.fillStyle =
        tz.kind === 'river'
          ? 'rgba(14,116,144,0.5)'
          : tz.kind === 'forest'
          ? 'rgba(20,83,45,0.55)'
          : 'rgba(87,83,78,0.85)';
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Castles
    drawJapaneseCastle(ctx, m, 'enemy', current.enemyCastleHp, lang, current.elapsedSec);
    drawJapaneseCastle(ctx, m, 'player', current.playerCastleHp, lang, current.elapsedSec);

    // Units
    for (const u of current.units) {
      if (u.zone !== 'field' && u.zone !== 'deploying') continue;
      const card = getWarlordById(u.cardId);
      const fac = FACTION_META[card.faction];
      const p = projectToScreen(u.x, u.y, m);
      const r = Math.max(11, Math.min(18, w * 0.024)) * p.scale;

      if (u.spearActive) {
        const tipX = p.sx + Math.cos(u.facingAngle) * r * 2.5;
        const tipY = p.sy + Math.sin(u.facingAngle) * r * 2.2;
        ctx.strokeStyle = u.team === 'player' ? '#7dd3fc' : '#fca5a5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
      }
      if (u.chargeAura) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r * 1.65, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = fac.bg;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = u.team === 'player' ? fac.color : '#ef4444';
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.font = `900 ${Math.round(r * 0.9)}px "Noto Serif JP", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(card.emblemKanji, p.sx, p.sy);

      // HP bar
      const bw = r * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(p.sx - bw / 2, p.sy + r + 3, bw, 4);
      ctx.fillStyle = u.team === 'player' ? '#38bdf8' : '#ef4444';
      ctx.fillRect(p.sx - bw / 2, p.sy + r + 3, bw * u.hpRatio, 4);

      ctx.font = '700 9px "Noto Sans JP", sans-serif';
      ctx.fillStyle = u.team === 'player' ? '#bae6fd' : '#fecaca';
      ctx.fillText(`${CLASS_META[card.unitClass].shortJp}${card.nameJp}`, p.sx, p.sy + r + 14);
    }

    ctx.restore();
  }, [current, mapId, lang]);

  const maxElapsed = frames[frames.length - 1]?.elapsedSec || 1;

  const jumpToTime = (sec: number) => {
    const idx = frames.findIndex((f) => f.elapsedSec >= sec);
    if (idx >= 0) setFrameIdx(idx);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-3xl h-[88dvh] rounded-2xl border-2 border-amber-400/55 bg-[#12101a] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-stone-800 bg-[#181424]">
          <div>
            <div className="font-serif font-black text-base sm:text-lg text-amber-200">
              🎬 リプレイ再生 • BATTLE REPLAY
            </div>
            {current && (
              <div className="text-[11px] text-stone-300 flex items-center gap-3">
                <span>Count: <strong className="text-amber-300">{current.count}</strong></span>
                <span>You: <strong className="text-sky-300">{current.playerCastleHp.toFixed(1)}%</strong></span>
                <span>Enemy: <strong className="text-red-400">{current.enemyCastleHp.toFixed(1)}%</strong></span>
                <span>Morale: <strong className="text-cyan-300">{current.playerMorale.toFixed(1)}</strong></span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Replay Canvas */}
        <div className="flex-1 min-h-0 relative bg-black">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        {/* Scrubber & Event Markers */}
        <div className="p-3 bg-[#15121e] border-t border-stone-800 space-y-2">
          {/* Interactive Event Marker Pills */}
          {markers.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {markers.slice(0, 14).map((mk, i) => (
                <button
                  key={i}
                  onClick={() => jumpToTime(mk.elapsedSec)}
                  style={{ borderColor: mk.color }}
                  className="shrink-0 px-2 py-0.5 rounded-full bg-black/55 border text-[10px] font-bold text-stone-100 hover:brightness-125"
                >
                  [{mk.count}c] {mk.label}
                </button>
              ))}
            </div>
          )}

          {/* Scrubber Bar */}
          <div className="relative">
            <input
              type="range"
              min={0}
              max={Math.max(0, frames.length - 1)}
              value={safeIdx}
              onChange={(e) => {
                setPlaying(false);
                setFrameIdx(Number(e.target.value));
              }}
              className="w-full accent-amber-400 cursor-pointer"
            />
            {/* Colored Marker Dots along timeline */}
            <div className="pointer-events-none relative h-1.5 -mt-1">
              {markers.map((mk, i) => (
                <div
                  key={i}
                  className="absolute top-0 w-1.5 h-1.5 rounded-full -translate-x-1/2"
                  style={{
                    left: `${Math.min(100, (mk.elapsedSec / maxElapsed) * 100)}%`,
                    backgroundColor: mk.color,
                  }}
                />
              ))}
            </div>
          </div>

          {/* Playback Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPlaying((p) => !p)}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-xs flex items-center gap-1"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                onClick={() => {
                  setFrameIdx(0);
                  setPlaying(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              {([1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSpeed(s)}
                  className={`px-2 py-1 rounded text-xs font-black flex items-center gap-0.5 ${
                    speed === s ? 'bg-sky-500 text-black' : 'bg-stone-800 text-stone-300'
                  }`}
                >
                  <FastForward className="w-3 h-3" />
                  {s}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
