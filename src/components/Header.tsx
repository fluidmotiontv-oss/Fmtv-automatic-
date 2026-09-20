import React from 'react';
import { Tv, Server, FolderGit2, Film, Music, Download, Terminal, Play, RefreshCw, Radio, HardDrive } from 'lucide-react';
import { PipelineConfig } from '../types';

interface HeaderProps {
  config: PipelineConfig;
  selectedClipCount: number;
  activeTab: 'timeline' | 'inventory' | 'export' | 'cli' | 'triage';
  setActiveTab: (tab: 'timeline' | 'inventory' | 'export' | 'cli' | 'triage') => void;
  onDownloadPythonScript: () => void;
  onExecutePipeline: () => void;
  onOpenDriveAudit?: () => void;
  isProcessing: boolean;
  pendingTriageCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  config,
  selectedClipCount,
  activeTab,
  setActiveTab,
  onDownloadPythonScript,
  onExecutePipeline,
  onOpenDriveAudit,
  isProcessing,
  pendingTriageCount
}) => {
  return (
    <header id="fluid-header" className="bg-slate-900 border-b border-slate-800 text-slate-100 sticky top-0 z-40 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          
          {/* Brand & Title */}
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-500 rounded flex items-center justify-center font-bold text-lg italic text-white shadow-sm shrink-0">
              F
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-semibold tracking-tight text-white">
                  Fluid Motion TV <span className="text-slate-400 font-normal text-sm ml-2">| Pipeline Engine v2.4</span>
                </h1>
              </div>
              <p className="text-xs text-slate-400">
                Automated {config.targetDurationMinutes}m Broadcast Sequence Engine • {selectedClipCount} Clips ({config.pacingStyle.replace('_', ' ')})
              </p>
            </div>
          </div>

          {/* System Environment Badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-slate-800 border border-slate-700/80 text-slate-300">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
              <span className="text-slate-400">Host:</span>
              <span className="font-medium text-slate-200">{config.hostMachine} (Debian)</span>
            </div>

            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-slate-800 border border-slate-700/80 text-slate-300">
              <FolderGit2 className="h-3.5 w-3.5 text-blue-400" />
              <span className="text-slate-400">Root:</span>
              <span className="truncate max-w-[130px] text-slate-200" title={config.pipelineRoot}>
                {config.pipelineRoot}
              </span>
            </div>

            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-slate-800 border border-slate-700/80 text-slate-300">
              <Film className="h-3.5 w-3.5 text-blue-400" />
              <span className="font-semibold text-blue-300">{selectedClipCount} Clips ({config.targetDurationMinutes} min / {config.targetTotalFrames.toLocaleString()} F)</span>
            </div>

            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-slate-800 border border-slate-700/80 text-slate-300">
              <Music className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-amber-300">{config.audioBpm} BPM DawnEngine</span>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center space-x-2">
            {onOpenDriveAudit && (
              <button
                id="header-audit-drives-btn"
                onClick={onOpenDriveAudit}
                className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition shadow-sm border border-indigo-400/40"
                title="Scan drive directories for MP4 videos to auto-pick and scale up to 4K"
              >
                <HardDrive className="h-3.5 w-3.5 text-indigo-200" />
                <span>Audit Drives & Pick MP4s</span>
              </button>
            )}

            <button
              id="execute-pipeline-btn"
              onClick={onExecutePipeline}
              disabled={isProcessing}
              className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition shadow-sm"
            >
              {isProcessing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              <span>{isProcessing ? 'Executing...' : 'Execute Build Command'}</span>
            </button>

            <button
              id="download-python-btn"
              onClick={onDownloadPythonScript}
              className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold transition"
              title="Download build_scene_5min.py standalone Python script"
            >
              <Download className="h-3.5 w-3.5 text-blue-400" />
              <span>build_scene_5min.py</span>
            </button>
          </div>

        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center space-x-1 mt-3 pt-2 border-t border-slate-800 overflow-x-auto scrollbar-none">
          <button
            id="tab-timeline"
            onClick={() => setActiveTab('timeline')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
              activeTab === 'timeline'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            <span>Timeline Manifest & Studio</span>
          </button>

          <button
            id="tab-inventory"
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
              activeTab === 'inventory'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <FolderGit2 className="h-3.5 w-3.5" />
            <span>Inventory Catalog Auditor</span>
          </button>

          <button
            id="tab-triage"
            onClick={() => setActiveTab('triage')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap relative ${
              activeTab === 'triage'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Triage & Broadcast</span>
            {(pendingTriageCount !== undefined && pendingTriageCount > 0) && (
              <span className="ml-1 px-1.5 py-0.2 bg-amber-500 text-slate-950 font-extrabold text-[10px] rounded-full">
                {pendingTriageCount}
              </span>
            )}
          </button>

          <button
            id="tab-export"
            onClick={() => setActiveTab('export')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
              activeTab === 'export'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Manifest & EDL Exports</span>
          </button>

          <button
            id="tab-cli"
            onClick={() => setActiveTab('cli')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
              activeTab === 'cli'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>CLI Execution Logs</span>
          </button>
        </div>

      </div>
    </header>
  );
};
