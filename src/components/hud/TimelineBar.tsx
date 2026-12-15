import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { buildIemRadarFrames } from '../../api/radar';
import { useWxconStore } from '../../store/useWxconStore';
import { formatCoord } from '../../utils/units';

export function TimelineBar() {
  const frames = useMemo(() => buildIemRadarFrames(), []);

  const radarFrameIndex = useWxconStore((s) => s.radarFrameIndex);
  const radarPlaying = useWxconStore((s) => s.radarPlaying);
  const radarPlaybackMs = useWxconStore((s) => s.radarPlaybackMs);
  const cursorCoord = useWxconStore((s) => s.cursorCoord);
  const viewport = useWxconStore((s) => s.viewport);

  const setRadarFrameIndex = useWxconStore((s) => s.setRadarFrameIndex);
  const stepRadarFrame = useWxconStore((s) => s.stepRadarFrame);
  const setRadarPlaying = useWxconStore((s) => s.setRadarPlaying);
  const setRadarPlaybackMs = useWxconStore((s) => s.setRadarPlaybackMs);

  const activeFrame = frames[radarFrameIndex] ?? frames[frames.length - 1];

  const speeds = [
    { label: '0.5x', ms: 900 },
    { label: '1x', ms: 550 },
    { label: '2x', ms: 280 },
  ];

  return (
    <footer className="z-20 flex h-10 shrink-0 items-center justify-between border-t border-[#1C2733] bg-[#0B1016]/95 px-3 backdrop-blur-md">
      {/* Left: Playback Controls */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setRadarPlaying(false);
            stepRadarFrame(-1, frames.length);
          }}
          title="Previous Radar Frame"
          className="flex h-6 w-6 items-center justify-center rounded border border-[#1C2733] bg-[#06090D] text-slate-300 hover:border-sky-500/50"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setRadarPlaying(!radarPlaying)}
          title={radarPlaying ? 'Pause Radar Loop' : 'Play Radar Loop'}
          className={`flex h-6 items-center gap-1 rounded border px-2 font-mono text-[10px] font-semibold transition-colors ${
            radarPlaying
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
              : 'border-[#1C2733] bg-[#06090D] text-slate-200 hover:border-sky-500/50'
          }`}
        >
          {radarPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{radarPlaying ? 'LOOPING' : 'PLAY'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setRadarPlaying(false);
            stepRadarFrame(1, frames.length);
          }}
          title="Next Radar Frame"
          className="flex h-6 w-6 items-center justify-center rounded border border-[#1C2733] bg-[#06090D] text-slate-300 hover:border-sky-500/50"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <div className="ml-1 hidden sm:flex items-center rounded border border-[#1C2733] bg-[#06090D] p-0.5 font-mono text-[9px]">
          {speeds.map((sp) => (
            <button
              key={sp.label}
              type="button"
              onClick={() => setRadarPlaybackMs(sp.ms)}
              className={`rounded-sm px-1.5 py-0.5 ${
                radarPlaybackMs === sp.ms
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {sp.label}
            </button>
          ))}
        </div>
      </div>

      {/* Center: 11-Frame Scrubber */}
      <div className="mx-4 flex flex-1 max-w-xl items-center gap-3">
        <span className="font-mono text-[10px] text-slate-500 hidden md:inline">NEXRAD</span>
        <div className="flex flex-1 items-center gap-1">
          {frames.map((frame, idx) => {
            const isActive = idx === radarFrameIndex;
            const isPast = idx < radarFrameIndex;
            return (
              <button
                key={frame.id}
                type="button"
                onClick={() => {
                  setRadarPlaying(false);
                  setRadarFrameIndex(idx);
                }}
                title={frame.label}
                className="group relative flex h-5 flex-1 items-center justify-center"
              >
                <span
                  className={`h-1.5 w-full rounded-sm transition-all ${
                    isActive
                      ? 'h-2.5 bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]'
                      : isPast
                        ? 'bg-sky-500/45 group-hover:bg-sky-400'
                        : 'bg-[#1C2733] group-hover:bg-slate-600'
                  }`}
                />
              </button>
            );
          })}
        </div>
        <span
          className={`w-24 text-right font-mono text-[10px] font-semibold tabular-nums ${
            activeFrame.offsetMinutes === 0 ? 'text-emerald-400' : 'text-sky-300'
          }`}
        >
          {activeFrame.label}
        </span>
      </div>

      {/* Right: Live Cursor Coordinates + Zoom */}
      <div className="hidden lg:flex items-center gap-2 font-mono text-[10px] text-slate-400 tabular-nums">
        <span>
          CURSOR:{' '}
          <span className="text-slate-200">
            {cursorCoord ? formatCoord(cursorCoord.lat, cursorCoord.lon) : '---.----° ---.----°'}
          </span>
        </span>
        <span className="text-slate-600">|</span>
        <span>Z {viewport.zoom.toFixed(2)}</span>
      </div>
    </footer>
  );
}
