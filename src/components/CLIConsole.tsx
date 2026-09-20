import React, { useState } from 'react';
import { Terminal, Play, Trash2, Copy, Check, CheckCircle2, ShieldCheck, AlertTriangle } from 'lucide-react';

interface CLIConsoleProps {
  logs: string[];
  onClearLogs: () => void;
  onExecutePipeline: () => void;
  isProcessing: boolean;
}

export const CLIConsole: React.FC<CLIConsoleProps> = ({
  logs,
  onClearLogs,
  onExecutePipeline,
  isProcessing,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyLogs = () => {
    navigator.clipboard.writeText(logs.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div id="cli-console" className="space-y-4">
      
      {/* Terminal Container */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl space-y-0 font-mono">
        
        {/* Terminal Titlebar */}
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="flex space-x-1.5">
              <span className="h-3 w-3 rounded-full bg-rose-500/80" />
              <span className="h-3 w-3 rounded-full bg-amber-500/80" />
              <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
            </div>
            <span className="text-xs font-bold text-slate-300 ml-2">
              tim@dragon9: /home/tim/work/enigma-pipeline
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onExecutePipeline}
              disabled={isProcessing}
              className="flex items-center space-x-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold transition"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Run CLI Command</span>
            </button>

            <button
              onClick={handleCopyLogs}
              className="p-1 text-slate-400 hover:text-white transition"
              title="Copy terminal logs"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            </button>

            <button
              onClick={onClearLogs}
              className="p-1 text-slate-400 hover:text-rose-400 transition"
              title="Clear terminal logs"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Command Output Window */}
        <div className="p-4 text-xs space-y-1 max-h-[500px] overflow-y-auto leading-relaxed">
          <div className="text-slate-500">
            $ python3 build_scene_5min.py --root /home/tim/work/enigma-pipeline --inventory storage/audit_inventory.json
          </div>

          {logs.map((log, i) => {
            let colorClass = 'text-slate-300';
            if (log.includes('[ERROR]') || log.includes('Error')) colorClass = 'text-rose-400 font-bold';
            else if (log.includes('[SUCCESS]') || log.includes('COMPLETED')) colorClass = 'text-emerald-400 font-bold';
            else if (log.includes('[WARN]')) colorClass = 'text-amber-300';
            else if (log.includes('[SELECTION]')) colorClass = 'text-cyan-400 font-bold';
            else if (log.includes('[AUDIO]')) colorClass = 'text-purple-300';

            return (
              <div key={i} className={colorClass}>
                {log}
              </div>
            );
          })}

          {isProcessing && (
            <div className="text-cyan-400 animate-pulse flex items-center space-x-2">
              <span>&gt; Processing media pipeline...</span>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
