import { SelectedClip, PipelineConfig } from '../types';

/**
 * Format frames into HH:MM:SS:FF timecode @ 25 fps
 */
export function framesToTimecode(frames: number, fps: number = 25): string {
  const totalSec = Math.floor(frames / fps);
  const f = frames % fps;
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}:${pad(f)}`;
}

/**
 * Format seconds into MM:SS.ff or HH:MM:SS
 */
export function secondsToDisplay(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(m)}:${pad(s)}.${pad(ms)}`;
}

/**
 * Generates CMX 3600 EDL string
 */
export function generateCMX3600EDL(clips: SelectedClip[], config: PipelineConfig): string {
  const titleMin = config.targetDurationMinutes.toString().replace('.', 'MIN');
  const lines = [
    `TITLE: FLUID_MOTION_TV_DAWNENGINE_${titleMin}MIN`,
    'FCM: DROP FRAME',
    ''
  ];

  clips.forEach((clip) => {
    const idxStr = clip.sequenceIndex.toString().padStart(3, '0');
    const reelName = `AX_${idxStr}`.slice(0, 8);
    const srcIn = framesToTimecode(0, config.fps);
    const srcOut = framesToTimecode(clip.durationFrames, config.fps);
    const recIn = framesToTimecode(clip.startFrame, config.fps);
    const recOut = framesToTimecode(clip.endFrame, config.fps);

    lines.push(`${idxStr}  ${reelName.padEnd(8)} AA/V  C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);

    lines.push(`* FROM CLIP: ${clip.asset.filename}`);
    lines.push(`* FILE PATH: ${clip.asset.path}`);
    lines.push(`* SCENIC SCORE: ${clip.scenicScore.toFixed(1)}`);
    lines.push('');
  });

  return lines.join('\n');
}

/**
 * Generates frame-accurate timeline JSON manifest
 */
export function generateTimelineJSON(clips: SelectedClip[], config: PipelineConfig): string {
  const manifest = {
    title: `Fluid Motion TV - ${config.targetDurationMinutes}-Minute Scenic Broadcast Sequence`,
    engine: 'DawnEngine v2.4 Automated Timeline Builder',
    pipeline_root: config.pipelineRoot,
    host_machine: config.hostMachine,
    target_duration_minutes: config.targetDurationMinutes,
    target_duration_seconds: config.targetTotalDurationSec,
    target_frames: config.targetTotalFrames,
    fps: config.fps,
    pacing_style: config.pacingStyle,
    target_clip_count: config.targetClipCount,
    clip_duration_sec: config.clipDurationSec,
    audio_track: {
      filename: 'dawnengine_ambient_90bpm.wav',
      path: `${config.pipelineRoot}storage/dawnengine_ambient_90bpm.wav`,
      bpm: config.audioBpm,
      duration_seconds: config.targetTotalDurationSec
    },
    sequence: clips.map((clip) => ({
      sequence_index: clip.sequenceIndex,
      filename: clip.asset.filename,
      path: clip.asset.path,
      category: clip.asset.category,
      scenic_score: clip.scenicScore,
      trim_in_sec: clip.trimInSec,
      trim_out_sec: clip.trimOutSec,
      timeline_start_sec: clip.timelineStartSec,
      timeline_end_sec: clip.timelineEndSec,
      start_frame: clip.startFrame,
      end_frame: clip.endFrame,
      duration_frames: clip.durationFrames
    }))
  };

  return JSON.stringify(manifest, null, 2);
}

/**
 * Generates FFmpeg concat demuxer text file (`ffmpeg_concat_list.txt`)
 */
export function generateFFmpegConcatTxt(clips: SelectedClip[], config: PipelineConfig): string {
  const lines: string[] = [];
  clips.forEach((clip) => {
    lines.push(`file '${clip.asset.path}'`);
    lines.push(`duration ${clip.trimOutSec - clip.trimInSec}`);
  });
  return lines.join('\n');
}

/**
 * Generates executable bash render script (`render_master.sh`) with 4K Upscaling support
 */
export function generateRenderBashScript(clips: SelectedClip[], config: PipelineConfig, upscaleTo4K: boolean = true): string {
  const scaleFilter = upscaleTo4K
    ? `-vf "scale=3840:2160:force_original_aspect_ratio=decrease,pad=3840:2160:(ow-iw)/2:(oh-ih)/2:black,flags=lanczos"`
    : `-vf "scale=iw:ih"`;

  return `#!/bin/bash
# Fluid Motion TV - DawnEngine Headless Render Script
# Host: ${config.hostMachine} | Target Duration: ${config.targetDurationMinutes}m / ${config.targetTotalDurationSec}s (${config.targetTotalFrames} frames @ ${config.fps} fps) | Clips: ${config.targetClipCount}
# Output Resolution Target: 3840x2160 4K UHD (Upscaling: ${upscaleTo4K ? 'ENABLED via High-Quality Lanczos Resampler' : 'OFF'})

echo "=========================================================="
echo " FLUID MOTION TV - HEADLESS FFMPEG MASTER RENDER (4K UHD)"
echo "=========================================================="

CONCAT_FILE="ffmpeg_concat_list.txt"
AUDIO_FILE="${config.pipelineRoot}storage/dawnengine_ambient_90bpm.wav"
OUTPUT_MP4="output/master_fluidmotion_${config.targetDurationMinutes}min_4K.mp4"

# Check if audio exists
if [ ! -f "$AUDIO_FILE" ]; then
    echo "[WARN] Ambient audio $AUDIO_FILE missing. Generating via Python..."
    python3 build_scene_5min.py --root "${config.pipelineRoot}" --duration-min ${config.targetDurationMinutes} --pacing ${config.pacingStyle} --skip-render
fi

echo "[INFO] Executing 4K UHD Upscale Render filter: ${scaleFilter}..."

# Execute FFmpeg concat, scale sub-4K footage to 3840x2160 UHD, and merge ambient audio
ffmpeg -y \\
  -f concat -safe 0 -i "$CONCAT_FILE" \\
  -i "$AUDIO_FILE" \\
  ${scaleFilter} \\
  -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p \\
  -c:a aac -b:a 256k \\
  -t ${config.targetTotalDurationSec} \\
  -shortest \\
  "$OUTPUT_MP4"

echo "[SUCCESS] 4K UHD Master Render completed: $OUTPUT_MP4"
`;
}

/**
 * Generates Shotcut / Kdenlive MLT XML Playlist (`playlist.mlt`)
 */
export function generateShotcutMLT(clips: SelectedClip[], config: PipelineConfig): string {
  const entries = clips.map((clip, i) => `    <entry producer="producer_${i}" in="00:00:00.000" out="${secondsToDisplay(clip.trimOutSec)}"/>`).join('\n');
  const producers = clips.map((clip, i) => `  <producer id="producer_${i}">
    <property name="resource">${clip.asset.path}</property>
    <property name="mlt_service">avformat-novalidate</property>
  </producer>`).join('\n');

  return `<?xml version="1.0" encoding="utf-8"?>
<mlt version="7.16.0" title="Fluid Motion TV DawnEngine ${config.targetDurationMinutes}Min">
  <profile frame_rate_num="25" frame_rate_den="1" width="3840" height="2160" display_aspect_num="16" display_aspect_den="9"/>
${producers}
  <playlist id="playlist_v1">
${entries}
  </playlist>
  <tractor id="tractor0">
    <multitrack>
      <track producer="playlist_v1"/>
    </multitrack>
  </tractor>
</mlt>`;
}
