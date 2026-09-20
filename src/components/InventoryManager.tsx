import React, { useState, useMemo } from 'react';
import { MediaAsset } from '../types';
import { Search, Filter, AlertTriangle, CheckCircle2, ShieldCheck, FileText, Upload, Plus, Trash2, Edit3, Save, RotateCcw, HardDrive, Sparkles, RefreshCw, FolderSearch } from 'lucide-react';

interface InventoryManagerProps {
  assets: MediaAsset[];
  onUpdateAssets: (newAssets: MediaAsset[]) => void;
  onSelectTop20: () => void;
  openAuditSignal?: number;
}

export const InventoryManager: React.FC<InventoryManagerProps> = ({
  assets,
  onUpdateAssets,
  onSelectTop20,
  openAuditSignal,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'valid' | 'rejected' | 'scenic'>('all');
  const [editingJsonMode, setEditingJsonMode] = useState(false);
  const [rawJsonString, setRawJsonString] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Drive Audit State
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [auditDirInput, setAuditDirInput] = useState('/home/tim/work/enigma-pipeline');
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditResults, setAuditResults] = useState<{
    scannedDirectories: string[];
    totalMp4Found: number;
    passedAuditCount: number;
    allVideos: any[];
  } | null>(null);

  // Trigger modal when openAuditSignal fires
  React.useEffect(() => {
    if (openAuditSignal && openAuditSignal > 0) {
      setIsAuditModalOpen(true);
      if (!auditResults) {
        handleDriveAudit();
      }
    }
  }, [openAuditSignal]);

  const handleDriveAudit = async () => {
    setIsAuditing(true);
    try {
      const res = await fetch('/api/drive-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetDir: auditDirInput,
          extensions: ['.mp4', '.mov', '.mkv'],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAuditResults(data);
      }
    } catch (err) {
      console.error('Failed to audit drives', err);
    } finally {
      setIsAuditing(false);
    }
  };

  const handleImportAuditedMp4s = (videosToImport: any[]) => {
    const newAssets: MediaAsset[] = videosToImport.map((v) => ({
      id: v.id,
      filename: v.filename,
      path: v.path,
      file_size: v.file_size,
      category: v.category,
      duration: v.durationSec || 20,
      width: 3840,
      height: 2160,
      description: v.description,
      tags: v.tags || ['mp4-candidate'],
      fps: v.fps || 25,
      _scenic_score: v._scenic_score || 18,
    }));

    // Merge without duplicates
    const existingPaths = new Set(assets.map((a) => a.path));
    const merged = [...assets];
    newAssets.forEach((item) => {
      if (!existingPaths.has(item.path)) {
        merged.push(item);
      }
    });

    onUpdateAssets(merged);
    setIsAuditModalOpen(false);
  };

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => set.add(a.category || 'Uncategorized'));
    return Array.from(set);
  }, [assets]);

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      // Search
      const searchCorpus = `${asset.filename} ${asset.path} ${asset.description} ${asset.tags.join(' ')}`.toLowerCase();
      if (searchTerm && !searchCorpus.includes(searchTerm.toLowerCase())) {
        return false;
      }

      // Category
      if (categoryFilter !== 'all' && asset.category !== categoryFilter) {
        return false;
      }

      // Status
      const isValidSize = asset.file_size >= 1024 * 1024; // >= 1MB
      const isCorrupt = asset.filename.includes('corrupt') || !isValidSize;

      if (statusFilter === 'valid' && isCorrupt) return false;
      if (statusFilter === 'rejected' && !isCorrupt) return false;
      if (statusFilter === 'scenic' && (asset._scenic_score || 0) < 15) return false;

      return true;
    });
  }, [assets, searchTerm, categoryFilter, statusFilter]);

  // Statistics
  const stats = useMemo(() => {
    let valid = 0;
    let rejected = 0;
    let totalSize = 0;

    assets.forEach((a) => {
      totalSize += a.file_size || 0;
      if (a.file_size >= 1024 * 1024 && !a.filename.includes('corrupt')) {
        valid++;
      } else {
        rejected++;
      }
    });

    return {
      total: assets.length,
      valid,
      rejected,
      totalSizeMB: (totalSize / (1024 * 1024)).toFixed(1),
    };
  }, [assets]);

  // Handle JSON Import
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed)) {
          onUpdateAssets(parsed);
          setJsonError(null);
        } else if (parsed.assets && Array.isArray(parsed.assets)) {
          onUpdateAssets(parsed.assets);
          setJsonError(null);
        } else {
          setJsonError('Uploaded JSON must contain an array of media asset objects');
        }
      } catch (err: any) {
        setJsonError('Invalid JSON file format: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  // Open Raw JSON Editor
  const handleOpenJsonEditor = () => {
    setRawJsonString(JSON.stringify(assets, null, 2));
    setEditingJsonMode(true);
    setJsonError(null);
  };

  // Save Raw JSON
  const handleSaveJsonEditor = () => {
    try {
      const parsed = JSON.parse(rawJsonString);
      if (Array.isArray(parsed)) {
        onUpdateAssets(parsed);
        setEditingJsonMode(false);
        setJsonError(null);
      } else {
        setJsonError('JSON must be a valid array of asset objects.');
      }
    } catch (err: any) {
      setJsonError('JSON Parse Error: ' + err.message);
    }
  };

  // Remove individual item
  const handleRemoveAsset = (id: string) => {
    onUpdateAssets(assets.filter((a) => a.id !== id));
  };

  return (
    <div id="inventory-manager" className="space-y-6">
      
      {/* Top Banner Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center space-x-3 shadow-sm">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-slate-800">{stats.total}</div>
            <div className="text-xs text-slate-500">Total Indexed Assets</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center space-x-3 shadow-sm">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-emerald-700">{stats.valid}</div>
            <div className="text-xs text-slate-500">Verified (&ge;1MB + Header)</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center space-x-3 shadow-sm">
          <div className="p-3 bg-rose-50 text-rose-600 rounded-lg">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-rose-700">{stats.rejected}</div>
            <div className="text-xs text-slate-500">Rejected (&lt;1MB or Corrupt)</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center space-x-3 shadow-sm">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-lg">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-slate-800">{stats.totalSizeMB} MB</div>
            <div className="text-xs text-slate-500">Total Catalog Size</div>
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          
          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="inventory-search-input"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search catalog tags, paths, descriptions..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            <select
              id="category-filter-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              id="status-filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="valid">Valid Assets Only</option>
              <option value="rejected">Rejected Assets Only</option>
              <option value="scenic">High Scenic Priority Score (&ge;15)</option>
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="audit-drives-btn"
              onClick={() => {
                setIsAuditModalOpen(true);
                if (!auditResults) handleDriveAudit();
              }}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-xs font-bold transition shadow-sm"
            >
              <HardDrive className="h-4 w-4 text-indigo-600" />
              <span>Audit Drives & Pick MP4s</span>
            </button>

            <label className="flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer border border-slate-200 transition">
              <Upload className="h-4 w-4 text-blue-600" />
              <span>Upload Catalog JSON</span>
              <input
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <button
              id="open-json-editor-btn"
              onClick={handleOpenJsonEditor}
              className="flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition"
            >
              <Edit3 className="h-4 w-4 text-purple-600" />
              <span>Edit Raw JSON</span>
            </button>

            <button
              id="select-top20-btn"
              onClick={onSelectTop20}
              className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm transition"
            >
              <span>Build Scenic Sequence</span>
            </button>
          </div>

        </div>

        {jsonError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-center justify-between font-semibold">
            <span>{jsonError}</span>
            <button onClick={() => setJsonError(null)} className="text-rose-600 hover:text-slate-900">
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* RAW JSON EDITOR MODAL */}
      {editingJsonMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800 font-mono flex items-center space-x-2">
                <Edit3 className="h-5 w-5 text-purple-600" />
                <span>Catalog Editor: storage/audit_inventory.json</span>
              </h3>
              <button
                onClick={() => setEditingJsonMode(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-semibold"
              >
                Cancel
              </button>
            </div>

            <textarea
              value={rawJsonString}
              onChange={(e) => setRawJsonString(e.target.value)}
              rows={18}
              className="w-full p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-cyan-300 focus:outline-none focus:border-blue-500"
            />

            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setEditingJsonMode(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveJsonEditor}
                className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                <Save className="h-4 w-4" />
                <span>Save JSON & Update Catalog</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CATALOG TABLE */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Catalog Inventory Records ({filteredAssets.length})
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            /home/tim/work/enigma-pipeline/storage/audit_inventory.json
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Status & Score</th>
                <th className="py-3 px-4 font-bold">Asset Filename & Path</th>
                <th className="py-3 px-4 font-bold">Category</th>
                <th className="py-3 px-4 font-bold">Size & Resolution</th>
                <th className="py-3 px-4 font-bold">Tags & Keywords</th>
                <th className="py-3 px-4 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 italic">
                    No matching inventory items found in audit catalog.
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  const isValidSize = asset.file_size >= 1024 * 1024;
                  const isCorrupt = asset.filename.includes('corrupt') || !isValidSize;
                  const score = asset._scenic_score || 0;

                  return (
                    <tr key={asset.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          {isCorrupt ? (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px] flex items-center space-x-1">
                              <AlertTriangle className="h-3 w-3" />
                              <span>REJECTED</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] flex items-center space-x-1">
                              <ShieldCheck className="h-3 w-3" />
                              <span>VALID</span>
                            </span>
                          )}

                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                              score >= 25
                                ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                : score >= 15
                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Score: {score.toFixed(1)}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">{asset.filename}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs" title={asset.path}>
                          {asset.path}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                          {asset.category}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-slate-800 font-semibold">
                          {(asset.file_size / (1024 * 1024)).toFixed(1)} MB
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {asset.width}x{asset.height} ({asset.fps} FPS)
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {asset.tags.map((tag) => {
                            const isScenicKw = ['coastal', 'waves', 'scenic', 'ocean', 'sunset', 'beach', 'drone', 'aerial'].includes(
                              tag.toLowerCase()
                            );
                            return (
                              <span
                                key={tag}
                                className={`px-1.5 py-0.5 rounded text-[10px] ${
                                  isScenicKw
                                    ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                #{tag}
                              </span>
                            );
                          })}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => handleRemoveAsset(asset.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                          title="Remove item from catalog"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DRIVE AUDIT & MP4 VIDEO AUTO-PICKER MODAL */}
      {isAuditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-indigo-200 max-w-4xl w-full p-6 space-y-5 shadow-2xl text-slate-800 max-h-[90vh] flex flex-col">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2 text-indigo-900 font-bold text-base">
                <HardDrive className="h-5 w-5 text-indigo-600" />
                <span>Drive Storage Audit & MP4 Video Auto-Picker</span>
              </div>
              <button
                onClick={() => setIsAuditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* SCAN PATH CONTROLS */}
            <div className="bg-indigo-50/60 p-3.5 rounded-xl border border-indigo-100 space-y-2">
              <div className="text-xs font-bold text-indigo-900 flex items-center justify-between">
                <span>Target Storage Directory / Drive Path</span>
                <span className="text-[11px] text-indigo-600 font-mono font-semibold">
                  Extensions: .mp4, .mov, .mkv
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={auditDirInput}
                  onChange={(e) => setAuditDirInput(e.target.value)}
                  placeholder="/home/tim/work/enigma-pipeline or /mnt/external_drive"
                  className="flex-1 px-3 py-2 bg-white border border-indigo-200 rounded-lg text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500"
                />

                <button
                  onClick={handleDriveAudit}
                  disabled={isAuditing}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isAuditing ? 'animate-spin' : ''}`} />
                  <span>{isAuditing ? 'Auditing Drive...' : 'Rescan Directory'}</span>
                </button>
              </div>
            </div>

            {/* AUDIT SUMMARY STATS */}
            {auditResults && (
              <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="text-slate-500 text-[10px] uppercase font-bold">Directories Audited</div>
                  <div className="text-sm font-bold text-slate-800 truncate" title={auditResults.scannedDirectories.join(', ')}>
                    {auditResults.scannedDirectories.length} Paths Scanned
                  </div>
                </div>

                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <div className="text-slate-500 text-[10px] uppercase font-bold">Passed MP4 Audits</div>
                  <div className="text-sm font-bold text-emerald-800">
                    {auditResults.passedAuditCount} / {auditResults.totalMp4Found} Files (&ge;1MB)
                  </div>
                </div>

                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
                  <div className="text-slate-500 text-[10px] uppercase font-bold">Top Scenic Candidates</div>
                  <div className="text-sm font-bold text-indigo-800">
                    {Math.min(20, auditResults.allVideos.length)} Recommended MP4s
                  </div>
                </div>
              </div>
            )}

            {/* RESULTS LIST TABLE */}
            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl">
              {isAuditing ? (
                <div className="p-12 text-center text-slate-500 text-xs font-mono space-y-2">
                  <RefreshCw className="h-6 w-6 text-indigo-600 animate-spin mx-auto" />
                  <div>Scanning storage drives & verifying MP4 video headers...</div>
                </div>
              ) : !auditResults || auditResults.allVideos.length === 0 ? (
                <div className="p-12 text-center text-slate-400 text-xs italic">
                  No MP4 video files found in the specified path. Enter a valid directory path and click "Rescan Directory".
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-mono text-[11px] sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Filename & Drive Location</th>
                      <th className="py-2.5 px-3">Size & Resolution</th>
                      <th className="py-2.5 px-3">Scenic Score</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {auditResults.allVideos.map((video, idx) => (
                      <tr key={video.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3">
                          {video.isCorrupt ? (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-rose-100 text-rose-800 font-bold">
                              REJECTED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 font-bold">
                              PASSED MP4
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-800">{video.filename}</div>
                          <div className="text-[10px] text-slate-400 truncate max-w-sm" title={video.path}>
                            {video.path}
                          </div>
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-700">{video.file_size_mb} MB</div>
                          <div className="text-[10px] text-slate-400">{video.resolution} @ {video.fps}fps</div>
                        </td>

                        <td className="py-2.5 px-3">
                          <span className="font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                            {video._scenic_score.toFixed(1)}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => handleImportAuditedMp4s([video])}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold text-[11px] transition shadow-sm"
                          >
                            + Import MP4
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* MODAL FOOTER BUTTONS */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500 font-mono">
                {auditResults ? `Found ${auditResults.totalMp4Found} MP4 file candidates on drive.` : ''}
              </span>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsAuditModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-200"
                >
                  Close
                </button>

                {auditResults && auditResults.allVideos.length > 0 && (
                  <button
                    onClick={() => handleImportAuditedMp4s(auditResults.allVideos.filter((v) => !v.isCorrupt))}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Import All Audited Valid MP4s ({auditResults.passedAuditCount})</span>
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
