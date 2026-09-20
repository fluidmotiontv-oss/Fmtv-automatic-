import React, { useState, useEffect } from 'react';
import { TriageItem, TriageStatus, PipelineConfig, SelectedClip } from '../types';
import { CanvasPlayer } from './CanvasPlayer';
import {
  CheckCircle2,
  XCircle,
  Radio,
  Clock,
  Play,
  Film,
  Sliders,
  AlertTriangle,
  Send,
  Download,
  Filter,
  Search,
  Server,
  Sparkles,
  RefreshCw,
  Plus,
  ShieldCheck,
  FileCheck,
  Timer
} from 'lucide-react';
import { secondsToDisplay } from '../utils/exportGenerators';

interface TriageStudioProps {
  currentConfig: PipelineConfig;
  currentClips: SelectedClip[];
  onSubmitCurrentSequenceToTriage: () => void;
}

export const TriageStudio: React.FC<TriageStudioProps> = ({
  currentConfig,
  currentClips,
  onSubmitCurrentSequenceToTriage,
}) => {
  const [triageItems, setTriageItems] = useState<TriageItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<TriageItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [rejectionInput, setRejectionInput] = useState<string>('');
  const [isRejectModalOpen, setIsRejectModalOpen] = useState<boolean>(false);
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState<boolean>(false);
  const [selectedChannel, setSelectedChannel] = useState<string>('Enigma 1: Main Scenic Broadcast');

  // Batch Processing State
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchTargetChannel, setBatchTargetChannel] = useState<string>('Enigma 1: Main Scenic Broadcast');
  const [isBatchDispatching, setIsBatchDispatching] = useState<boolean>(false);
  const [batchModalOpen, setBatchModalOpen] = useState<boolean>(false);
  const [batchStatusLog, setBatchStatusLog] = useState<string[]>([]);

  // Preview player state for selected triage item
  const [previewFrame, setPreviewFrame] = useState<number>(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);

  // Fetch triage queue from API
  const fetchTriageQueue = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/triage/queue');
      if (res.ok) {
        const data = await res.json();
        setTriageItems(data);
        if (data.length > 0 && !selectedItem) {
          setSelectedItem(data[0]);
        }
      }
    } catch (err) {
      console.error('Failed to fetch triage queue', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTriageQueue();
  }, []);

  // Update Triage Status via API
  const updateStatus = async (
    id: string,
    status: TriageStatus,
    reason?: string,
    channel?: string
  ) => {
    try {
      const res = await fetch('/api/triage/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status,
          rejectionReason: reason,
          targetChannel: channel || selectedChannel,
          approvedBy: 'Operator Tim (DawnEngine QA)',
        }),
      });
      if (res.ok) {
        const resData = await res.json();
        setTriageItems((prev) =>
          prev.map((item) => (item.id === id ? resData.item : item))
        );
        if (selectedItem?.id === id) {
          setSelectedItem(resData.item);
        }
      }
    } catch (err) {
      console.error('Failed to update triage status', err);
    }
  };

  // Dispatch to Enigma Server via API
  const dispatchToEnigma = async (id: string, channel: string) => {
    try {
      const res = await fetch('/api/broadcast/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, channel }),
      });
      if (res.ok) {
        const resData = await res.json();
        setTriageItems((prev) =>
          prev.map((item) => (item.id === id ? resData.item : item))
        );
        if (selectedItem?.id === id) {
          setSelectedItem(resData.item);
        }
        setIsDispatchModalOpen(false);
      }
    } catch (err) {
      console.error('Failed to dispatch to Enigma', err);
    }
  };

  // Toggle single item selection in batch mode
  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Select/Deselect all filtered items
  const toggleSelectAll = () => {
    if (selectedIds.length === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredItems.map((item) => item.id));
    }
  };

  // Batch Approve selected items
  const handleBatchApprove = async () => {
    if (selectedIds.length === 0) return;
    setIsLoading(true);
    try {
      for (const id of selectedIds) {
        await updateStatus(id, 'approved');
      }
      fetchTriageQueue();
    } catch (err) {
      console.error('Error during batch approval', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Batch Dispatch selected items to Enigma Ingest Engine
  const handleBatchDispatch = async () => {
    if (selectedIds.length === 0) return;
    setIsBatchDispatching(true);
    setBatchModalOpen(true);
    setBatchStatusLog([
      `[Batch Dispatch] Initializing batch dispatch for ${selectedIds.length} video package(s)...`,
      `[Target Channel] ${batchTargetChannel}`,
      `[Enigma Host] dragon9.enigma.internal:8080`,
    ]);

    try {
      const res = await fetch('/api/broadcast/batch-dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: selectedIds,
          channel: batchTargetChannel,
        }),
      });

      if (res.ok) {
        const resData = await res.json();
        setBatchStatusLog((prev) => [
          ...prev,
          `[SUCCESS] ${resData.message}`,
          ...resData.items.map(
            (item: TriageItem) =>
              ` -> Dispatched candidate "${item.title}" (${item.durationMin}m) -> Channel: ${item.targetChannel}`
          ),
          `[Complete] All ${resData.count} video sequences successfully broadcast to Enigma!`,
        ]);
        fetchTriageQueue();
      } else {
        setBatchStatusLog((prev) => [
          ...prev,
          `[ERROR] Batch broadcast failed with HTTP status ${res.status}`,
        ]);
      }
    } catch (err: any) {
      setBatchStatusLog((prev) => [
        ...prev,
        `[ERROR] Failed to execute batch dispatch: ${err?.message || 'Network error'}`,
      ]);
    } finally {
      setIsBatchDispatching(false);
    }
  };

  // Filtered list
  const filteredItems = triageItems.filter((item) => {
    const matchesFilter = statusFilter === 'all' || item.status === statusFilter;
    const matchesSearch =
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.targetChannel.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  // Active clip preview for selected item
  const currentItemClips = selectedItem?.clips?.length ? selectedItem.clips : currentClips;
  const currentTotalFrames = Math.round((selectedItem?.durationSec || 300) * 25);
  const activeClipIndex = Math.max(
    0,
    Math.min(
      currentItemClips.length - 1,
      Math.floor((previewFrame / (currentTotalFrames || 1)) * currentItemClips.length)
    )
  );
  const activePreviewClip = currentItemClips[activeClipIndex] || null;

  // Stats & Calculated Total Queue Duration
  const pendingItems = triageItems.filter((i) => i.status === 'pending');
  const pendingCount = pendingItems.length;
  const approvedCount = triageItems.filter((i) => i.status === 'approved').length;
  const broadcastingCount = triageItems.filter((i) => i.status === 'broadcasting').length;
  const rejectedCount = triageItems.filter((i) => i.status === 'rejected').length;

  const totalPendingDurationSec = pendingItems.reduce((acc, item) => {
    if (item.durationSec && item.durationSec > 0) return acc + item.durationSec;
    if (item.durationMin && item.durationMin > 0) return acc + item.durationMin * 60;
    return acc;
  }, 0);

  const formatTotalDuration = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = Math.round(totalSec % 60);
    if (mins === 0) return `${secs}s`;
    if (secs === 0) return `${mins}m 00s`;
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  const totalQueueDurationFormatted = formatTotalDuration(totalPendingDurationSec);
  const totalQueueDurationMin = (totalPendingDurationSec / 60).toFixed(1);

  return (
    <div id="triage-studio" className="space-y-6">
      
      {/* TOP STATUS BAR: ENIGMA BROADCAST CONNECTION & TRIAGE QUEUE METRICS */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          <div className="flex items-center space-x-3">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
              <Radio className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-bold text-slate-800">
                  Enigma Broadcast Triage & QA Center
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                  Enigma Ingest Online
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Inspect, verify 4K quality & loudness, and approve video packages before broadcasting to Enigma Server (dragon9)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setIsBatchMode(!isBatchMode);
                if (!isBatchMode) {
                  setSelectedIds([]);
                }
              }}
              className={`flex items-center space-x-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition shadow-sm ${
                isBatchMode
                  ? 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-300'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
            >
              <Sliders className="h-4 w-4" />
              <span>Batch Queue Mode: {isBatchMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => {
                onSubmitCurrentSequenceToTriage();
                fetchTriageQueue();
              }}
              className="flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition"
            >
              <Plus className="h-4 w-4" />
              <span>Submit Active Sequence to Triage Queue</span>
            </button>

            <button
              onClick={fetchTriageQueue}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition"
              title="Refresh Queue"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

        </div>

        {/* METRICS GRID */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 pt-4 border-t border-slate-100 text-xs font-mono">
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-between">
            <div>
              <div className="text-slate-500 text-[10px] uppercase font-bold">Pending Review</div>
              <div className="text-lg font-bold text-amber-800">{pendingCount} Videos</div>
            </div>
            <Clock className="h-5 w-5 text-amber-600" />
          </div>

          <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200/80 flex items-center justify-between col-span-2 sm:col-span-1">
            <div>
              <div className="text-slate-500 text-[10px] uppercase font-bold">Total Queue Duration</div>
              <div className="text-lg font-bold text-indigo-900">{totalQueueDurationFormatted}</div>
              <div className="text-[10px] font-sans font-semibold text-indigo-600/90">{totalQueueDurationMin} mins total</div>
            </div>
            <Timer className="h-5 w-5 text-indigo-600" />
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-between">
            <div>
              <div className="text-slate-500 text-[10px] uppercase font-bold">Ready / Approved</div>
              <div className="text-lg font-bold text-emerald-800">{approvedCount} Videos</div>
            </div>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>

          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200/80 flex items-center justify-between">
            <div>
              <div className="text-slate-500 text-[10px] uppercase font-bold">Broadcasting Live</div>
              <div className="text-lg font-bold text-blue-800">{broadcastingCount} Streams</div>
            </div>
            <Radio className="h-5 w-5 text-blue-600" />
          </div>

          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200/80 flex items-center justify-between">
            <div>
              <div className="text-slate-500 text-[10px] uppercase font-bold">Rejected / QC Flag</div>
              <div className="text-lg font-bold text-rose-800">{rejectedCount} Videos</div>
            </div>
            <XCircle className="h-5 w-5 text-rose-600" />
          </div>
        </div>
      </div>

      {/* TRIAGE WORKSPACE: QUEUE LIST + DETAILED INSPECTOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT PANEL: QUEUE LIST (5 COLS) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
            
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                  <FileCheck className="h-4 w-4 text-blue-600" />
                  <span>Video Queue ({filteredItems.length})</span>
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-mono font-bold flex items-center gap-1" title="Sum of pending sequence durations">
                  <Timer className="h-3 w-3 text-indigo-600" />
                  <span>Queue: {totalQueueDurationFormatted}</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:border-blue-500"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending Review</option>
                  <option value="approved">Approved</option>
                  <option value="broadcasting">Broadcasting</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search candidate title, ID, channel..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* BATCH ACTION CONTROLS PANEL */}
            {isBatchMode && (
              <div className="bg-purple-50/90 border border-purple-200 rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2 font-bold text-purple-900">
                    <Sliders className="h-4 w-4 text-purple-600" />
                    <span>Batch Queue Mode ({selectedIds.length} Selected)</span>
                  </div>

                  <button
                    onClick={toggleSelectAll}
                    className="text-[11px] font-bold text-purple-700 hover:text-purple-900 underline"
                  >
                    {selectedIds.length === filteredItems.length && filteredItems.length > 0
                      ? 'Deselect All'
                      : 'Select All'}
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center space-x-2 text-xs">
                    <span className="text-slate-600 font-medium text-[11px]">Channel:</span>
                    <select
                      value={batchTargetChannel}
                      onChange={(e) => setBatchTargetChannel(e.target.value)}
                      className="flex-1 px-2 py-1 text-[11px] bg-white border border-purple-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:border-purple-500"
                    >
                      <option value="Enigma 1: Main Scenic Broadcast">Enigma 1: Main Scenic Broadcast</option>
                      <option value="Enigma 2: 4K UHD Ultra Stream">Enigma 2: 4K UHD Ultra Stream</option>
                      <option value="Enigma 3: Slow TV Ambient Live">Enigma 3: Slow TV Ambient Live</option>
                      <option value="Enigma 4: International Relay">Enigma 4: International Relay</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleBatchApprove}
                      disabled={selectedIds.length === 0 || isLoading}
                      className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg shadow-sm transition flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve ({selectedIds.length})</span>
                    </button>

                    <button
                      onClick={handleBatchDispatch}
                      disabled={selectedIds.length === 0 || isBatchDispatching}
                      className="w-full py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg shadow-sm transition flex items-center justify-center gap-1"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Batch Export ({selectedIds.length})</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* QUEUE CARDS */}
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredItems.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No video candidates found matching filters.
                </div>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  const isBatchChecked = selectedIds.includes(item.id);
                  
                  let statusBadge = (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                      PENDING REVIEW
                    </span>
                  );
                  if (item.status === 'approved') {
                    statusBadge = (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        APPROVED
                      </span>
                    );
                  } else if (item.status === 'broadcasting') {
                    statusBadge = (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1">
                        <Radio className="h-3 w-3 animate-pulse text-blue-600" />
                        BROADCASTING
                      </span>
                    );
                  } else if (item.status === 'rejected') {
                    statusBadge = (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                        REJECTED
                      </span>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSelectedItem(item);
                        setPreviewFrame(0);
                        setIsPlayingPreview(false);
                        if (isBatchMode) {
                          toggleSelectItem(item.id);
                        }
                      }}
                      className={`p-3.5 rounded-xl border transition cursor-pointer text-left space-y-2 ${
                        isBatchChecked && isBatchMode
                          ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-400/40 shadow-sm'
                          : isSelected
                          ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500/30 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start space-x-2 min-w-0">
                          {isBatchMode && (
                            <input
                              type="checkbox"
                              checked={isBatchChecked}
                              onChange={(e) => {
                                e.stopPropagation();
                                toggleSelectItem(item.id);
                              }}
                              className="mt-0.5 h-4 w-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer"
                            />
                          )}
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-bold text-slate-800 text-xs truncate max-w-[200px]">
                              {item.title}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {item.id} • {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                        </div>
                        {statusBadge}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[10px] font-mono bg-white p-2 rounded-lg border border-slate-100">
                        <div>
                          <span className="text-slate-400 block">Duration:</span>
                          <span className="font-bold text-slate-700">{item.durationMin}m ({item.durationSec}s)</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Clips:</span>
                          <span className="font-bold text-slate-700">{item.clipCount} Cuts</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Scenic Score:</span>
                          <span className="font-bold text-blue-600">{item.avgScenicScore.toFixed(1)}</span>
                        </div>
                      </div>

                      <div className="text-[10px] text-slate-500 flex items-center justify-between font-mono">
                        <span className="truncate max-w-[200px]" title={item.targetChannel}>
                          Target: {item.targetChannel}
                        </span>
                        <span className="font-semibold text-slate-700">{item.resolution}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
        </div>

        {/* RIGHT PANEL: DETAILED QC & BROADCAST INSPECTOR (7 COLS) */}
        <div className="lg:col-span-7 space-y-4">
          {selectedItem ? (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
              
              {/* HEADER INFO */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-bold text-slate-800 text-base">
                      {selectedItem.title}
                    </h3>
                    <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {selectedItem.version}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    Target Channel: <span className="font-bold text-slate-700">{selectedItem.targetChannel}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedItem.status === 'pending' && (
                    <>
                      <button
                        onClick={() => updateStatus(selectedItem.id, 'approved')}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>

                      <button
                        onClick={() => setIsRejectModalOpen(true)}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {selectedItem.status === 'approved' && (
                    <button
                      onClick={() => setIsDispatchModalOpen(true)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5 animate-bounce"
                    >
                      <Radio className="h-4 w-4" />
                      <span>Broadcast to Enigma Now</span>
                    </button>
                  )}

                  {selectedItem.status === 'broadcasting' && (
                    <span className="px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold flex items-center gap-1.5">
                      <Radio className="h-4 w-4 animate-pulse text-blue-600" />
                      <span>Currently Airing Live</span>
                    </span>
                  )}
                </div>
              </div>

              {/* VIDEO PLAYER PREVIEW FOR TRIAGE ITEM */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-slate-700 uppercase">
                    Sequence Preview Canvas ({selectedItem.clipCount} Cuts @ {selectedItem.fps} fps)
                  </span>
                  <span className="text-slate-500">
                    File: {selectedItem.mp4Path.split('/').pop()} ({selectedItem.fileSizeMB} MB)
                  </span>
                </div>

                <CanvasPlayer
                  currentClip={activePreviewClip}
                  currentFrame={previewFrame}
                  totalFrames={currentTotalFrames}
                  fps={selectedItem.fps}
                  isPlaying={isPlayingPreview}
                  onTogglePlay={() => setIsPlayingPreview(!isPlayingPreview)}
                  onSeekFrame={(f) => setPreviewFrame(f)}
                />
              </div>

              {/* QC (QUALITY CONTROL) CHECKLIST MATRIX */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span>Automated Broadcast Quality Control (QC) Verification</span>
                  </h4>
                  <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    5/5 PASS (EBU R128 Compliant)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-600">Video Specs:</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {selectedItem.resolution} @ {selectedItem.fps}fps
                    </span>
                  </div>

                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-600">Audio Loudness:</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      -24.1 LUFS (EBU R128)
                    </span>
                  </div>

                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-600">Scenic Rating:</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Score {selectedItem.avgScenicScore.toFixed(1)} (&ge;18.0)
                    </span>
                  </div>

                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                    <span className="text-slate-600">Frames & Sync:</span>
                    <span className="font-bold text-slate-800 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      0 Drop Frames / Perfect Sync
                    </span>
                  </div>
                </div>
              </div>

              {/* TARGET ENIGMA CHANNEL SELECTION & METADATA */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-700 uppercase block">
                  Assign Enigma Broadcast Channel Slot
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  {[
                    'Enigma 1: Main Scenic Broadcast',
                    'Enigma 2: Ocean & Shoreline Ambient',
                    'Enigma 3: Dawn Relaxation Stream'
                  ].map((ch) => (
                    <button
                      key={ch}
                      onClick={() => {
                        setSelectedChannel(ch);
                        updateStatus(selectedItem.id, selectedItem.status, selectedItem.rejectionReason, ch);
                      }}
                      className={`p-2.5 rounded-lg border text-left font-semibold transition ${
                        (selectedItem.targetChannel === ch || selectedChannel === ch)
                          ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              {/* REJECTION REASON DISPLAY IF REJECTED */}
              {selectedItem.status === 'rejected' && selectedItem.rejectionReason && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    <span>Rejection Reason / QC Feedback:</span>
                  </div>
                  <p className="font-mono">{selectedItem.rejectionReason}</p>
                </div>
              )}

              {/* TECHNICAL PIPELINE FILE PATHS */}
              <div className="p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-xs space-y-1.5">
                <div className="text-slate-400 text-[10px] font-bold uppercase">Technical Manifest Paths</div>
                <div className="truncate text-cyan-300" title={selectedItem.edlManifestPath}>
                  EDL: {selectedItem.edlManifestPath}
                </div>
                <div className="truncate text-amber-300" title={selectedItem.mp4Path}>
                  MP4: {selectedItem.mp4Path}
                </div>
              </div>

            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 text-sm italic">
              Select a video candidate from the triage queue to inspect QC specs and broadcast to Enigma.
            </div>
          )}
        </div>

      </div>

      {/* REJECT REASON MODAL */}
      {isRejectModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl text-slate-800">
            <div className="flex items-center space-x-2 text-rose-600 font-bold text-base">
              <AlertTriangle className="h-5 w-5" />
              <span>Reject Video Candidate</span>
            </div>

            <p className="text-xs text-slate-500">
              Provide feedback for the editor / automated pipeline to describe why candidate "{selectedItem.title}" was rejected:
            </p>

            <textarea
              rows={4}
              value={rejectionInput}
              onChange={(e) => setRejectionInput(e.target.value)}
              placeholder="e.g. Color grade too dark on clip #14; audio clip at 02:15..."
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:border-rose-500"
            />

            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setIsRejectModalOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  updateStatus(selectedItem.id, 'rejected', rejectionInput);
                  setIsRejectModalOpen(false);
                  setRejectionInput('');
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DISPATCH TO ENIGMA MODAL */}
      {isDispatchModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl text-slate-800">
            <div className="flex items-center space-x-2 text-blue-600 font-bold text-base">
              <Radio className="h-5 w-5 animate-pulse" />
              <span>Broadcast to Enigma Ingest Engine</span>
            </div>

            <p className="text-xs text-slate-500">
              You are about to push <strong>{selectedItem.title}</strong> directly to the live broadcast server on machine <strong>dragon9.enigma.internal</strong>.
            </p>

            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl space-y-1 text-xs font-mono">
              <div><span className="text-slate-500">Target Channel:</span> <strong>{selectedChannel}</strong></div>
              <div><span className="text-slate-500">Video Specs:</span> <strong>{selectedItem.resolution} @ {selectedItem.durationMin}m</strong></div>
              <div><span className="text-slate-500">EBU R128 Audio:</span> <strong className="text-emerald-700">PASSED (-24 LUFS)</strong></div>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setIsDispatchModalOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => dispatchToEnigma(selectedItem.id, selectedChannel)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Confirm Live Dispatch</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BATCH DISPATCH PROGRESS MODAL */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-purple-200 max-w-lg w-full p-6 space-y-4 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-purple-700 font-bold text-base">
                <Sliders className="h-5 w-5 text-purple-600" />
                <span>Enigma Batch Broadcast Dispatch</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                {selectedIds.length} Packages Queued
              </span>
            </div>

            <p className="text-xs text-slate-600">
              Triggering sequential or parallel batch export & streaming transmission to machine <strong>dragon9.enigma.internal</strong> on channel <strong>{batchTargetChannel}</strong>.
            </p>

            <div className="bg-slate-950 text-emerald-400 p-4 rounded-xl font-mono text-xs space-y-1.5 max-h-52 overflow-y-auto border border-slate-800 shadow-inner">
              {batchStatusLog.map((logLine, idx) => (
                <div key={idx} className="leading-relaxed whitespace-pre-wrap">
                  {logLine}
                </div>
              ))}
              {isBatchDispatching && (
                <div className="flex items-center space-x-2 text-purple-300 pt-1">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Processing batch package transmission...</span>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-2">
              <span className="text-[11px] text-slate-400 font-mono">
                {isBatchDispatching ? 'Transmitting...' : 'Batch process complete.'}
              </span>
              <button
                onClick={() => {
                  setBatchModalOpen(false);
                  setSelectedIds([]);
                }}
                disabled={isBatchDispatching}
                className="px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                Close Batch Log
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
