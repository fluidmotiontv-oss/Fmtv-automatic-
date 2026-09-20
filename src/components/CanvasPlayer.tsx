import React, { useRef, useEffect, useState } from 'react';
import { SelectedClip } from '../types';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Maximize2, ShieldCheck, Film } from 'lucide-react';
import { framesToTimecode, secondsToDisplay } from '../utils/exportGenerators';

interface CanvasPlayerProps {
  currentClip: SelectedClip | null;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeekFrame: (frame: number) => void;
  audioBpm: number;
  sequenceClips: SelectedClip[];
}

export const CanvasPlayer: React.FC<CanvasPlayerProps> = ({
  currentClip,
  currentFrame,
  totalFrames,
  fps,
  isPlaying,
  onTogglePlay,
  onSeekFrame,
  audioBpm,
  sequenceClips,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  // Render simulated broadcast video canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;

      // Background scenic coastal ocean render simulation based on current clip
      const timeSec = currentFrame / fps;
      const clipIndex = currentClip ? currentClip.sequenceIndex : 1;
      
      // Dynamic sky & water gradients depending on clip category/rating
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      if (clipIndex % 3 === 1) {
        // Sunset Golden Hour
        gradient.addColorStop(0, '#0f172a');
        gradient.addColorStop(0.3, '#1e1b4b');
        gradient.addColorStop(0.5, '#431407');
        gradient.addColorStop(0.65, '#9a3412');
        gradient.addColorStop(0.8, '#0369a1');
        gradient.addColorStop(1, '#0284c7');
      } else if (clipIndex % 3 === 2) {
        // Emerald Cove Twilight
        gradient.addColorStop(0, '#022c22');
        gradient.addColorStop(0.4, '#065f46');
        gradient.addColorStop(0.7, '#0891b2');
        gradient.addColorStop(1, '#0e7490');
      } else {
        // Deep Pacific Swell
        gradient.addColorStop(0, '#0f172a');
        gradient.addColorStop(0.4, '#1e293b');
        gradient.addColorStop(0.7, '#0369a1');
        gradient.addColorStop(1, '#0284c7');
      }

      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Sun or Horizon Glow
      const sunY = height * 0.55;
      const sunX = width * 0.5 + Math.sin(timeSec * 0.2) * 50;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 200);
      sunGrad.addColorStop(0, 'rgba(254, 215, 170, 0.9)');
      sunGrad.addColorStop(0.3, 'rgba(251, 146, 60, 0.4)');
      sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 200, 0, Math.PI * 2);
      ctx.fill();

      // Animated Ocean Waves
      ctx.fillStyle = 'rgba(2, 132, 199, 0.4)';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.65);

      for (let x = 0; x <= width; x += 20) {
        const y =
          height * 0.65 +
          Math.sin(x * 0.008 + timeSec * 2 + clipIndex) * 18 +
          Math.cos(x * 0.015 - timeSec * 1.5) * 10;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Foreground Foam Crest
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 15) {
        const y =
          height * 0.68 +
          Math.sin(x * 0.012 + timeSec * 2.5) * 12 +
          Math.sin(x * 0.02 + timeSec * 3) * 6;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 90 BPM DawnEngine Audio Pulse overlay
      const bpmHz = audioBpm / 60.0;
      const pulse = 0.5 + 0.5 * Math.sin(2 * Math.PI * timeSec * bpmHz);
      ctx.fillStyle = `rgba(6, 182, 212, ${0.05 + pulse * 0.08})`;
      ctx.fillRect(0, 0, width, height);

      // Watermark / Broadcast Bug
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillText('FLUID MOTION TV • DAWNENGINE BROADCAST MASTER', 30, 40);

      // Timecode Overlay
      const tc = framesToTimecode(currentFrame, fps);
      ctx.font = 'bold 24px monospace';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(tc, width - 210, 45);

      // Current Clip Info Box
      if (currentClip) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(30, height - 80, width - 60, 50);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(
          `CLIP [${currentClip.sequenceIndex}/20]: ${currentClip.asset.filename} (${currentClip.asset.category})`,
          45,
          height - 50
        );

        ctx.fillStyle = '#94a3b8';
        ctx.font = '12px monospace';
        ctx.fillText(
          `Path: ${currentClip.asset.path} | Score: ${currentClip.scenicScore.toFixed(1)}`,
          45,
          height - 35
        );
      }
    };

    render();
  }, [currentFrame, currentClip, fps, audioBpm]);

  const currentSec = currentFrame / fps;
  const totalSec = totalFrames / fps;

  return (
    <div id="canvas-player-container" className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl space-y-3 p-4">
      
      {/* Player Canvas Display */}
      <div className="relative aspect-video bg-black rounded-xl overflow-hidden shadow-inner border border-slate-800">
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="w-full h-full object-cover"
        />

        {/* Live Status Badge */}
        <div className="absolute top-4 left-4 flex items-center space-x-2 bg-slate-950/80 backdrop-blur px-3 py-1 rounded-md border border-slate-800 text-xs font-mono">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-slate-200">25 FPS Headless Engine</span>
        </div>

        <div className="absolute top-4 right-4 flex items-center space-x-2 bg-slate-950/80 backdrop-blur px-3 py-1 rounded-md border border-slate-800 text-xs font-mono text-cyan-400">
          <Film className="h-3.5 w-3.5" />
          <span>7,500 Frames</span>
        </div>
      </div>

      {/* Scrub Bar & Controls */}
      <div className="space-y-2">
        <div className="flex items-center space-x-3">
          <span className="text-xs font-mono text-cyan-400 font-semibold w-16 text-right">
            {framesToTimecode(currentFrame, fps)}
          </span>

          <input
            type="range"
            min={0}
            max={totalFrames - 1}
            value={currentFrame}
            onChange={(e) => onSeekFrame(parseInt(e.target.value, 10))}
            className="flex-1 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
          />

          <span className="text-xs font-mono text-slate-400 w-16">
            00:05:00:00
          </span>
        </div>

        {/* Playback Button Controls */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => onSeekFrame(0)}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
              title="Jump to Start"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              onClick={onTogglePlay}
              className="p-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition shadow-md flex items-center space-x-1.5"
            >
              {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current ml-0.5" />}
              <span className="text-xs font-semibold font-mono">{isPlaying ? 'Pause' : 'Play Sequence'}</span>
            </button>

            <button
              onClick={() => onSeekFrame(Math.min(totalFrames - 1, currentFrame + 25))}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
              title="Step Forward 1s"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center space-x-3 text-xs font-mono text-slate-400">
            <span className="hidden sm:inline">
              Clip {currentClip?.sequenceIndex || 1}/20 • {currentClip?.asset.filename || ''}
            </span>

            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
            >
              {isMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-400" />}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};
