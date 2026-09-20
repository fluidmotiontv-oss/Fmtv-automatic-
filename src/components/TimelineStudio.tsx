import React, { useState } from 'react';
import { SelectedClip, MediaAsset, PipelineConfig, PacingStyle } from '../types';
import { CanvasPlayer } from './CanvasPlayer';
import { Film, Music, RefreshCw, Layers, Clock, Sliders, Check, Zap, Sparkles, Search } from 'lucide-react';
import { framesToTimecode, secondsToDisplay } from '../utils/exportGenerators';

interface TimelineStudioProps {
  clips: SelectedClip[];
  allAssets: MediaAsset[];
  currentFrame: number;
  totalFrames: number;
  fps: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeekFrame: (frame: number) => void;
  onReplaceClip: (index: number, newAsset: MediaAsset) => void;
  audioBpm: number;
  config: PipelineConfig;
  onUpdateSequenceConfig: (durationMin: number, pacingStyle: PacingStyle, customCount?: number) => void;
}

export const TimelineStudio: React.FC<TimelineStudioProps> = ({
  clips,
  allAssets,
  currentFrame,
  totalFrames,
  fps,
  isPlaying,
  onTogglePlay,
  onSeekFrame,
  onReplaceClip,
  audioBpm,
  config,
  onUpdateSequenceConfig,
}) => {
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [customClipCountInput, setCustomClipCountInput] = useState<number>(config.targetClipCount);
  const [clipFilterText, setClipFilterText] = useState<string>('');

  // Active clip based on playhead frame
  const currentClipIndex = Math.max(
    0,
    Math.min(
      clips.length - 1,
      Math.floor((currentFrame / (totalFrames || 1)) * clips.length)
    )
  );
  const activeClip = clips[currentClipIndex] || null;

  const DURATION_OPTIONS = [
    { label: '30s', minutes: 0.5 },
    { label: '1 Min', minutes: 1 },
    { label: '2 Min', minutes: 2 },
    { label: '3 Min', minutes: 3 },
    { label: '4 Min', minutes: 4 },
    { label: '5 Min', minutes: 5 },
    { label: '6 Min', minutes: 6 },
    { label: '7 Min', minutes: 7 },
    { label: '8 Min', minutes: 8 },
    { label: '9 Min', minutes: 9 },
  ];

  const PACING_PRESETS: { id: PacingStyle; name: string; desc: string; detail: string }[] = [
    { id: 'fast_cut', name: 'Fast-Cut Pacing', desc: '~2.78s cuts', detail: 'Up to 108 clips per 5 min sequence' },
    { id: 'dynamic', name: 'Dynamic Scenic', desc: '~5.0s cuts', detail: '60 clips per 5 min sequence' },
    { id: 'balanced', name: 'Balanced Ambient', desc: '~10.0s cuts', detail: '30 clips per 5 min sequence' },
    { id: 'relaxed', name: 'Relaxed Ambient', desc: '~15.0s cuts', detail: '20 clips per 5 min sequence' },
    { id: 'custom', name: 'Custom Clip Count', desc: 'User specified', detail: 'Set exact clip quantity' },
  ];

  const filteredClips = clipFilterText
    ? clips.filter((c) =>
        c.asset.filename.toLowerCase().includes(clipFilterText.toLowerCase()) ||
        c.sequenceIndex.toString() === clipFilterText
      )
    : clips;

  return (
    <div id="timeline-studio" className="space-y-6">
      
      {/* PROFESSIONAL POLISH: SEQUENCE & PACING CONFIGURATION CONTROL PANEL */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <Sliders className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-slate-800 text-base">
              Sequence Duration & Pacing Configuration
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
            <span className="bg-blue-50 text-blue-800 px-2.5 py-1 rounded-md border border-blue-100 font-bold">
              {config.targetDurationMinutes} Minute{config.targetDurationMinutes !== 1 ? 's' : ''} ({config.targetTotalDurationSec}s)
            </span>
            <span className="bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-md border border-emerald-100 font-bold">
              {config.targetClipCount} Total Clips
            </span>
            <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md">
              {config.clipDurationSec.toFixed(2)}s per clip
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* 1. Target Duration Selector (1, 2, 3, 4, 5, 6, 7, 8, 9 Minutes + 30s) */}
          <div className="lg:col-span-5 space-y-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-blue-600" />
              <span>Target Duration Option (1 - 9 Minutes)</span>
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {DURATION_OPTIONS.map((opt) => {
                const isSelected = config.targetDurationMinutes === opt.minutes;
                return (
                  <button
                    key={opt.label}
                    onClick={() => onUpdateSequenceConfig(opt.minutes, config.pacingStyle, customClipCountInput)}
                    className={`py-2 px-1 rounded-lg text-xs font-semibold transition text-center border ${
                      isSelected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm font-bold'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Pacing Style Preset Selector (Fast-Cut 108 clips, Dynamic 60, Balanced 30, Relaxed 20, Custom) */}
          <div className="lg:col-span-7 space-y-2">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-blue-600" />
              <span>Pacing Cut Style & Clip Quantity</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-1.5">
              {PACING_PRESETS.map((p) => {
                const isSelected = config.pacingStyle === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => onUpdateSequenceConfig(config.targetDurationMinutes, p.id, customClipCountInput)}
                    className={`p-2 rounded-lg text-left transition border flex flex-col justify-between ${
                      isSelected
                        ? 'bg-blue-50 border-blue-500 text-blue-900 ring-1 ring-blue-500/30'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-bold text-xs truncate">{p.name}</div>
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">{p.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Custom Clip Count Input (if custom selected) */}
            {config.pacingStyle === 'custom' && (
              <div className="pt-2 flex items-center gap-3 bg-blue-50/60 p-2.5 rounded-lg border border-blue-100 text-xs">
                <span className="font-semibold text-slate-700">Enter Exact Clip Count:</span>
                <input
                  type="number"
                  min={1}
                  max={250}
                  value={customClipCountInput}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10) || 20;
                    setCustomClipCountInput(val);
                    onUpdateSequenceConfig(config.targetDurationMinutes, 'custom', val);
                  }}
                  className="w-24 px-2 py-1 bg-white border border-slate-300 rounded font-mono text-xs font-bold text-slate-800"
                />
                <span className="text-slate-500 font-mono text-[11px]">
                  =&gt; {( (config.targetDurationMinutes * 60) / customClipCountInput ).toFixed(2)}s per cut
                </span>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Visual Canvas Player Section */}
      <CanvasPlayer
        currentClip={activeClip}
        currentFrame={currentFrame}
        totalFrames={totalFrames}
        fps={fps}
        isPlaying={isPlaying}
        onTogglePlay={onTogglePlay}
        onSeekFrame={onSeekFrame}
        audioBpm={audioBpm}
        sequenceClips={clips}
      />

      {/* Multi-Track Timeline Manifest Display */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <Layers className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold text-slate-800 text-base">
              Sequence Timeline Manifest ({clips.length} Clips Selected)
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Filter sequence clips..."
                value={clipFilterText}
                onChange={(e) => setClipFilterText(e.target.value)}
                className="pl-8 pr-3 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-500 w-44 font-mono text-slate-700"
              />
            </div>
            <div className="text-xs font-mono text-slate-500">
              {config.targetTotalDurationSec}s / {config.targetTotalFrames.toLocaleString()} Frames
            </div>
          </div>
        </div>

        {/* Timeline Tracks Container */}
        <div className="space-y-4 pt-1">
          
          {/* TRACK V1: VIDEO SCENIC CLIPS GRID / SCROLL */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                <span className="text-xs font-bold text-slate-700 uppercase font-mono">
                  Track V1 Video ({clips.length} Clips • {config.clipDurationSec.toFixed(2)}s per cut)
                </span>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">Click clip to seek playhead</span>
            </div>

            {/* Responsive Clip Box Container */}
            <div className="max-h-96 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-12 gap-1.5">
                {filteredClips.map((clip) => {
                  const isActive = clip.sequenceIndex - 1 === currentClipIndex;
                  return (
                    <div
                      key={`${clip.asset.id}_${clip.sequenceIndex}`}
                      onClick={() => onSeekFrame(clip.startFrame)}
                      className={`group relative p-2 rounded-lg cursor-pointer transition border text-left flex flex-col justify-between h-20 ${
                        isActive
                          ? 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-400 shadow-md'
                          : 'bg-white border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className={`font-bold ${isActive ? 'text-white' : 'text-slate-500'}`}>
                          #{clip.sequenceIndex}
                        </span>
                        <span className={`text-[9px] ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
                          {clip.trimOutSec.toFixed(1)}s
                        </span>
                      </div>

                      <div
                        className={`text-[10px] font-semibold truncate font-mono ${
                          isActive ? 'text-white' : 'text-slate-700'
                        }`}
                        title={clip.asset.filename}
                      >
                        {clip.asset.filename.replace('.mp4', '').replace('.mov', '')}
                      </div>

                      <div className="flex items-center justify-between text-[9px]">
                        <span className={`font-bold font-mono ${isActive ? 'text-blue-100' : 'text-blue-600'}`}>
                          Score: {clip.scenicScore.toFixed(0)}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setReplacingIndex(clip.sequenceIndex - 1);
                          }}
                          className={`p-0.5 rounded transition ${
                            isActive ? 'hover:bg-blue-700 text-white' : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-blue-600'
                          }`}
                          title="Swap Clip"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* TRACK A1: DAWNENGINE AMBIENT AUDIO */}
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              <span className="text-xs font-bold text-slate-700 uppercase font-mono">
                Track A1 Audio (DawnEngine Ambient Synthesis)
              </span>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono text-amber-900">
              <div className="flex items-center space-x-2">
                <Music className="h-4 w-4 text-amber-600" />
                <span className="font-bold">dawnengine_ambient_90bpm.wav</span>
                <span className="text-[10px] bg-amber-200/80 text-amber-900 font-bold px-2 py-0.5 rounded">
                  90 BPM Harmonic Drone Swell
                </span>
              </div>
              <span className="text-xs text-amber-800 font-bold">
                {config.targetTotalDurationSec}.0s Stereo 44.1kHz WAV
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* SWAP CLIP SELECTION MODAL */}
      {replacingIndex !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800 font-mono flex items-center space-x-2">
                <RefreshCw className="h-5 w-5 text-blue-600" />
                <span>Replace Sequence Clip #{replacingIndex + 1}</span>
              </h3>
              <button
                onClick={() => setReplacingIndex(null)}
                className="text-slate-400 hover:text-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Select an alternative scenic video asset from catalog to assign to sequence slot #{replacingIndex + 1}:
            </p>

            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {allAssets
                .filter((a) => a.file_size >= 1024 * 1024 && !a.filename.includes('corrupt'))
                .map((asset) => (
                  <div
                    key={asset.id}
                    onClick={() => {
                      onReplaceClip(replacingIndex, asset);
                      setReplacingIndex(null);
                    }}
                    className="p-3 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-xl cursor-pointer transition flex items-center justify-between text-xs font-mono"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{asset.filename}</div>
                      <div className="text-[11px] text-slate-500">{asset.category} • {asset.description}</div>
                    </div>
                    <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded font-bold">
                      Score: {(asset._scenic_score || 0).toFixed(1)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
