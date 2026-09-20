import React, { useState } from 'react';
import { SelectedClip, PipelineConfig } from '../types';
import {
  generateCMX3600EDL,
  generateTimelineJSON,
  generateFFmpegConcatTxt,
  generateRenderBashScript,
  generateShotcutMLT,
} from '../utils/exportGenerators';
import { DawnEngineAudioSynth } from '../utils/audioEngine';
import { Download, Copy, Check, FileCode, Film, Music, Terminal, Code2, Sparkles } from 'lucide-react';

interface ManifestExporterProps {
  clips: SelectedClip[];
  config: PipelineConfig;
  pythonScriptContent: string;
}

export const ManifestExporter: React.FC<ManifestExporterProps> = ({
  clips,
  config,
  pythonScriptContent,
}) => {
  const [activeTab, setActiveTab] = useState<'edl' | 'json' | 'sh' | 'py' | 'mlt'>('edl');
  const [copied, setCopied] = useState(false);
  const [upscaleTo4K, setUpscaleTo4K] = useState<boolean>(true);

  // Generated outputs
  const edlText = generateCMX3600EDL(clips, config);
  const jsonText = generateTimelineJSON(clips, config);
  const shText = generateRenderBashScript(clips, config, upscaleTo4K);
  const mltText = generateShotcutMLT(clips, config);

  const getActiveContent = () => {
    switch (activeTab) {
      case 'edl':
        return edlText;
      case 'json':
        return jsonText;
      case 'sh':
        return shText;
      case 'py':
        return pythonScriptContent;
      case 'mlt':
        return mltText;
    }
  };

  const getActiveFilename = () => {
    switch (activeTab) {
      case 'edl':
        return 'timeline_sequence_5min.edl';
      case 'json':
        return 'timeline_manifest_5min.json';
      case 'sh':
        return 'render_master.sh';
      case 'py':
        return 'build_scene_5min.py';
      case 'mlt':
        return 'playlist_5min.mlt';
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getActiveContent());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = (content: string, filename: string, type: string = 'text/plain') => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAudioWav = () => {
    const wavBlob = DawnEngineAudioSynth.generateWavBlob(300, 90);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dawnengine_ambient_90bpm.wav';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="manifest-exporter" className="space-y-6">
      
      {/* 4K UHD Upscaling Configuration Banner */}
      <div className="bg-gradient-to-r from-indigo-900/80 via-slate-900 to-purple-900/80 border border-indigo-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Sparkles className="h-5 w-5 text-indigo-400" />
            <h3 className="text-sm font-bold text-white font-mono">
              Auto-Upscale Sub-4K Source Footage &rarr; 4K UHD (3840x2160)
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
              Lanczos High-Quality Resampler
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Source MP4 videos under 4K (1080p / 720p) will be automatically scaled up to 3840x2160 4K UHD during FFmpeg render assembly.
          </p>
        </div>

        <button
          onClick={() => setUpscaleTo4K(!upscaleTo4K)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 shadow-md ${
            upscaleTo4K
              ? 'bg-indigo-600 text-white border border-indigo-400 ring-2 ring-indigo-400/30'
              : 'bg-slate-800 text-slate-400 border border-slate-700'
          }`}
        >
          <span>4K Upscale Render Filter: {upscaleTo4K ? 'ENABLED (3840x2160)' : 'OFF (Native Res)'}</span>
        </button>
      </div>

      {/* Export Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="p-3 bg-cyan-500/10 text-cyan-400 rounded-xl w-fit">
            <Code2 className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-white font-mono">
            Python Automation Script
          </h3>
          <p className="text-xs text-slate-400">
            Self-contained <code className="text-cyan-300">build_scene_5min.py</code> script for CLI execution on <code className="text-emerald-400 font-bold">dragon9</code>.
          </p>
          <button
            onClick={() => handleDownloadFile(pythonScriptContent, 'build_scene_5min.py', 'text/x-python')}
            className="w-full flex items-center justify-center space-x-1.5 px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold shadow transition"
          >
            <Download className="h-4 w-4" />
            <span>Download build_scene_5min.py</span>
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl w-fit">
            <FileCode className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-white font-mono">
            CMX 3600 EDL Manifest
          </h3>
          <p className="text-xs text-slate-400">
            Standard Edit Decision List for direct import into Kdenlive, DaVinci Resolve, or Premiere NLE.
          </p>
          <button
            onClick={() => handleDownloadFile(edlText, 'timeline_sequence_5min.edl', 'text/plain')}
            className="w-full flex items-center justify-center space-x-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-semibold shadow transition"
          >
            <Download className="h-4 w-4" />
            <span>Download .EDL File</span>
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl w-fit">
            <Music className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-white font-mono">
            DawnEngine 90 BPM Audio
          </h3>
          <p className="text-xs text-slate-400">
            Synthesized 300-second 90 BPM ambient drone WAV audio track matching target duration precisely.
          </p>
          <button
            onClick={handleDownloadAudioWav}
            className="w-full flex items-center justify-center space-x-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold shadow transition"
          >
            <Download className="h-4 w-4" />
            <span>Synthesize & Download WAV</span>
          </button>
        </div>

      </div>

      {/* Code Viewer Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl space-y-0">
        
        {/* Tab Header */}
        <div className="p-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-1 overflow-x-auto">
            <button
              onClick={() => setActiveTab('edl')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                activeTab === 'edl' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              timeline_sequence_5min.edl
            </button>

            <button
              onClick={() => setActiveTab('json')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                activeTab === 'json' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              timeline_manifest_5min.json
            </button>

            <button
              onClick={() => setActiveTab('sh')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                activeTab === 'sh' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              render_master.sh
            </button>

            <button
              onClick={() => setActiveTab('py')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                activeTab === 'py' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              build_scene_5min.py
            </button>

            <button
              onClick={() => setActiveTab('mlt')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                activeTab === 'mlt' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              playlist_5min.mlt
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopy}
              className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Code'}</span>
            </button>

            <button
              onClick={() => handleDownloadFile(getActiveContent(), getActiveFilename())}
              className="flex items-center space-x-1 px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold shadow transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download File</span>
            </button>
          </div>
        </div>

        {/* Code Viewbox */}
        <div className="p-4 bg-slate-950 font-mono text-xs text-cyan-300 overflow-x-auto max-h-[450px] leading-relaxed">
          <pre>{getActiveContent()}</pre>
        </div>

      </div>

    </div>
  );
};
