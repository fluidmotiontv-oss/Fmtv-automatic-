export interface MediaAsset {
  id: string;
  filename: string;
  path: string;
  category: string;
  description: string;
  tags: string[];
  file_size: number;
  duration: number;
  width: number;
  height: number;
  fps: number;
  rating?: number;
  _scenic_score?: number;
  _is_valid_header?: boolean;
  _is_valid_size?: boolean;
  _rejection_reason?: string;
}

export interface SelectedClip {
  sequenceIndex: number; // 1 to N
  asset: MediaAsset;
  trimInSec: number;
  trimOutSec: number;
  timelineStartSec: number;
  timelineEndSec: number;
  startFrame: number;
  endFrame: number;
  durationFrames: number;
  scenicScore: number;
}

export interface AudioTrackConfig {
  filename: string;
  bpm: number; // 90
  durationSec: number;
  sampleRate: number; // 44100
  channels: number; // 2
  synthStyle: 'dawnengine_ambient' | 'sub_drone' | 'coastal_swell';
}

export type PacingStyle = 'relaxed' | 'balanced' | 'dynamic' | 'fast_cut' | 'custom';

export interface PipelineConfig {
  hostMachine: string; // dragon9
  pipelineRoot: string; // /home/tim/work/enigma-pipeline/
  inventoryCatalogPath: string; // storage/audit_inventory.json
  targetDurationMinutes: number; // 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9
  pacingStyle: PacingStyle;
  targetClipCount: number; // 20, 30, 60, 108, or custom
  clipDurationSec: number; // clip duration in seconds
  fps: number; // 25
  targetTotalDurationSec: number; // targetDurationMinutes * 60
  targetTotalFrames: number; // targetDurationMinutes * 60 * 25
  minFileSizeMB: number; // 1
  audioBpm: number; // 90
}

export interface AuditReport {
  totalAssetsScanned: number;
  validAssetsCount: number;
  rejectedAssetsCount: number;
  selectedClipsCount: number;
  totalDurationSec: number;
  totalFrames: number;
  averageScenicScore: number;
  scenicKeywordsFound: string[];
}

export type TriageStatus = 'pending' | 'approved' | 'rejected' | 'broadcasting';

export interface QCChecks {
  resolutionPass: boolean;
  audioLoudnessPass: boolean; // EBU R128 (-24 LUFS)
  scenicScorePass: boolean; // >= 18.0 avg score
  blackFramesPass: boolean; // No dropped / corrupt black frames
  syncPass: boolean; // Frame-accurate audio-video sync
}

export interface TriageItem {
  id: string;
  title: string;
  version: string;
  durationMin: number;
  durationSec: number;
  pacingStyle: PacingStyle;
  clipCount: number;
  avgScenicScore: number;
  createdAt: string;
  status: TriageStatus;
  qcChecks: QCChecks;
  targetChannel: string; // e.g. 'Enigma 1: Dawn Scenic Loop'
  rejectionReason?: string;
  approvedBy?: string;
  broadcastTime?: string;
  clips: SelectedClip[];
  edlManifestPath: string;
  mp4Path: string;
  fileSizeMB: number;
  resolution: string; // e.g. '3840x2160 4K UHD'
  fps: number;
}

export interface EnigmaChannel {
  id: string;
  name: string;
  streamUrl: string;
  currentProgram: string;
  status: 'ONLINE' | 'STANDBY' | 'AIRING';
  bitrateMbps: number;
}

