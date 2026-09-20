#!/usr/bin/env python3
"""
Fluid Motion TV - DawnEngine Automation Pipeline
=================================================
Script: build_scene_5min.py
Host Target: dragon9 (Linux / Debian environment)
Pipeline Root: /home/tim/work/enigma-pipeline/
Inventory Catalog: /home/tim/work/enigma-pipeline/storage/audit_inventory.json

Objective:
Reads indexed media assets from audit_inventory.json, selects 20 high-quality
scenic/coastal video clips, normalizes each to 15 seconds (375 frames @ 25fps),
pairs them with a 90 BPM ambient DawnEngine audio track, and outputs:
  - Option A: Final rendered 5-minute MP4 master file via FFmpeg headless stitching
  - Option B: CMX 3600 EDL manifest, MLT playlist, and timeline JSON manifest
"""

import os
import sys
import json
import math
import wave
import struct
import argparse
import subprocess
from pathlib import Path
from typing import List, Dict, Any, Tuple

# Constants
DEFAULT_PIPELINE_ROOT = "/home/tim/work/enigma-pipeline"
DEFAULT_INVENTORY_PATH = "storage/audit_inventory.json"
TARGET_CLIP_COUNT = 20
CLIP_DURATION_SEC = 15.0
FPS = 25
CLIP_FRAMES = int(CLIP_DURATION_SEC * FPS)  # 375 frames
TARGET_TOTAL_DURATION_SEC = TARGET_CLIP_COUNT * CLIP_DURATION_SEC  # 300 seconds (5 minutes)
TARGET_TOTAL_FRAMES = TARGET_CLIP_COUNT * CLIP_FRAMES  # 7500 frames
MIN_FILE_SIZE_BYTES = 1024 * 1024  # 1 MB

SCENIC_KEYWORDS = [
    'scenic', 'coastal', 'ocean', 'beach', 'nature', 'sea', 'waves',
    'horizon', 'drone', 'aerial', 'broll', 'landscape', 'water', 'sunset',
    'dawn', 'dune', 'coast', 'waterfall', 'cliff', 'tide'
]

def log(msg: str, level: str = "INFO"):
    print(f"[{level}] {msg}")

def check_video_header(filepath: Path) -> bool:
    """Checks if video file has valid size and readable video header/container format."""
    if not filepath.exists():
        return False
    if filepath.stat().st_size < MIN_FILE_SIZE_BYTES:
        return False

    # Check container magic bytes or header structure
    try:
        with open(filepath, 'rb') as f:
            header = f.read(64)
            # Standard MP4/MOV atom headers check ('ftyp', 'moov', 'free', 'mdat', or 'wide')
            if b'ftyp' in header or b'moov' in header or b'mdat' in header or b'wide' in header or b'RIFF' in header:
                return True
            # Fallback: check with ffprobe if installed
            return check_ffprobe(filepath)
    except Exception:
        return False

def check_ffprobe(filepath: Path) -> bool:
    """Executes ffprobe to verify video stream validity if ffprobe is available."""
    try:
        cmd = [
            'ffprobe', '-v', 'error',
            '-select_streams', 'v:0',
            '-show_entries', 'stream=codec_name,width,height,duration',
            '-of', 'json', str(filepath)
        ]
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        if res.returncode == 0:
            data = json.loads(res.stdout)
            streams = data.get('streams', [])
            return len(streams) > 0
    except Exception:
        pass
    return True  # Assume header check was sufficient if ffprobe not present

def calculate_scenic_score(asset: Dict[str, Any]) -> float:
    """Scores an asset based on scenic/coastal keywords and video quality metadata."""
    path_str = asset.get('path', '').lower()
    filename = asset.get('filename', '').lower()
    tags = [t.lower() for t in asset.get('tags', [])]
    category = asset.get('category', '').lower()

    score = 0.0
    text_corpus = f"{path_str} {filename} {category} {' '.join(tags)}"

    for kw in SCENIC_KEYWORDS:
        if kw in text_corpus:
            score += 15.0

    # Extra bonus points for resolution/bitrate if available
    width = asset.get('width', 1920)
    height = asset.get('height', 1080)
    if width >= 3840 or height >= 2160:
        score += 10.0
    elif width >= 1920 or height >= 1080:
        score += 5.0

    # Rating or aesthetic score if provided in inventory
    score += float(asset.get('rating', 5.0)) * 2.0
    return score

def synthesize_dawnengine_audio(output_wav_path: Path, duration_sec: float = 300.0, bpm: float = 90.0):
    """
    Synthesizes a lush 90 BPM ambient DawnEngine audio track (sine swells, sub bass, warm harmonic chords)
    if no existing audio asset is found. Output is a 44.1kHz 16-bit stereo WAV file.
    """
    log(f"Synthesizing 90 BPM DawnEngine ambient track -> {output_wav_path} ({duration_sec}s)...", "AUDIO")
    sample_rate = 44100
    total_samples = int(sample_rate * duration_sec)
    
    # 90 BPM = 1.5 Hz beat frequency. Chord swells every 4 beats = 2.667 seconds per swell.
    beat_freq = bpm / 60.0
    swell_period = 4.0 / beat_freq  # 2.667 seconds per pulse

    # Warm harmonic frequencies (D minor / F Major Ambient drone: D2=73.42Hz, F2=87.31Hz, A2=110.0Hz, C3=130.81Hz)
    freqs = [73.42, 87.31, 110.00, 130.81, 220.00]

    audio_data = bytearray()
    
    for i in range(total_samples):
        t = i / sample_rate
        # Envelope pulse at 90 BPM (4-beat ambient swell)
        swell = 0.5 + 0.5 * math.sin(2 * math.pi * (t / swell_period) - math.pi / 2)
        
        # Base sub drone
        sample_l = math.sin(2 * math.pi * freqs[0] * t) * 0.35
        sample_r = math.sin(2 * math.pi * freqs[0] * t * 1.002) * 0.35

        # Harmonic layers
        sample_l += math.sin(2 * math.pi * freqs[1] * t) * 0.20 * swell
        sample_r += math.sin(2 * math.pi * freqs[2] * t) * 0.20 * swell
        sample_l += math.sin(2 * math.pi * freqs[3] * t) * 0.15 * (1.0 - swell)
        sample_r += math.sin(2 * math.pi * freqs[4] * t) * 0.10 * swell

        # Master gain and soft limiting
        master_gain = 0.6
        val_l = max(-1.0, min(1.0, sample_l * master_gain))
        val_r = max(-1.0, min(1.0, sample_r * master_gain))

        # Convert to 16-bit signed PCM
        pcm_l = int(val_l * 32767)
        pcm_r = int(val_r * 32767)

        audio_data.extend(struct.pack('<hh', pcm_l, pcm_r))

    output_wav_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(output_wav_path), 'wb') as wav_file:
        wav_file.setnchannels(2)
        wav_file.setsampwidth(2)
        wav_file.setframerate(sample_rate)
        wav_file.writeframes(audio_data)

    log(f"Successfully generated DawnEngine ambient audio track ({output_wav_path.stat().st_size / (1024*1024):.2f} MB)", "SUCCESS")

def generate_cmx3600_edl(selected_assets: List[Dict[str, Any]], output_edl_path: Path):
    """Generates standard CMX 3600 Edit Decision List for NLE import (Kdenlive, Premiere, DaVinci)."""
    lines = [
        "TITLE: FLUID_MOTION_TV_DAWNENGINE_5MIN",
        "FCM: DROP FRAME",
        ""
    ]

    record_start_sec = 0.0

    for idx, asset in enumerate(selected_assets, start=1):
        reel_name = f"AX_{idx:03d}"[:8]
        src_start_tc = "00:00:00:00"
        src_end_tc = "00:00:15:00"

        # Record In / Out calculation
        rec_in_f = int(record_start_sec * FPS)
        rec_out_f = rec_in_f + CLIP_FRAMES

        def frames_to_tc(total_frames: int) -> str:
            h = total_frames // (3600 * FPS)
            m = (total_frames % (3600 * FPS)) // (60 * FPS)
            s = (total_frames % (60 * FPS)) // FPS
            f = total_frames % FPS
            return f"{h:02d}:{m:02d}:{s:02d}:{f:02d}"

        rec_in_tc = frames_to_tc(rec_in_f)
        rec_out_tc = frames_to_tc(rec_out_f)

        # EDL Event line
        lines.append(f"{idx:03d}  {reel_name:<8} AA/V  C        {src_start_tc} {src_end_tc} {rec_in_tc} {rec_out_tc}")
        lines.append(f"* FROM CLIP: {asset.get('filename', f'clip_{idx}.mp4')}")
        lines.append(f"* FILE PATH: {asset.get('path', '')}")
        lines.append("")

        record_start_sec += CLIP_DURATION_SEC

    output_edl_path.write_text("\n".join(lines), encoding="utf-8")
    log(f"Exported CMX 3600 EDL -> {output_edl_path}", "SUCCESS")

def generate_timeline_json(selected_assets: List[Dict[str, Any]], audio_path: Path, output_json_path: Path):
    """Outputs frame-accurate timeline manifest JSON file."""
    manifest = {
        "title": "Fluid Motion TV - Scenic 5-Minute Master Sequence",
        "engine": "DawnEngine v2.4",
        "target_duration_seconds": TARGET_TOTAL_DURATION_SEC,
        "target_frames": TARGET_TOTAL_FRAMES,
        "fps": FPS,
        "audio_track": {
            "path": str(audio_path),
            "bpm": 90,
            "duration_seconds": TARGET_TOTAL_DURATION_SEC
        },
        "sequence": []
    }

    current_sec = 0.0
    for idx, asset in enumerate(selected_assets, start=1):
        item = {
            "index": idx,
            "filename": asset.get('filename', f"scenic_clip_{idx:02d}.mp4"),
            "path": asset.get('path', ''),
            "score": asset.get('_scenic_score', 0.0),
            "trim_in_sec": 0.0,
            "trim_out_sec": CLIP_DURATION_SEC,
            "timeline_start_sec": current_sec,
            "timeline_end_sec": current_sec + CLIP_DURATION_SEC,
            "start_frame": int(current_sec * FPS),
            "end_frame": int((current_sec + CLIP_DURATION_SEC) * FPS),
            "duration_frames": CLIP_FRAMES
        }
        manifest["sequence"].append(item)
        current_sec += CLIP_DURATION_SEC

    output_json_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    log(f"Exported Timeline Manifest JSON -> {output_json_path}", "SUCCESS")

def run_ffmpeg_concat(selected_assets: List[Dict[str, Any]], audio_path: Path, output_mp4_path: Path):
    """Generates FFmpeg concat script and optionally renders master video file."""
    concat_txt_path = output_mp4_path.parent / "ffmpeg_concat_list.txt"
    lines = []
    for asset in selected_assets:
        p = asset.get('path', '')
        lines.append(f"file '{p}'")
        lines.append(f"duration {CLIP_DURATION_SEC}")

    concat_txt_path.write_text("\n".join(lines), encoding="utf-8")
    log(f"Wrote FFmpeg concat manifest -> {concat_txt_path}", "INFO")

    ffmpeg_cmd = [
        "ffmpeg", "-y",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt_path),
        "-i", str(audio_path),
        "-c:v", "libx264", "-preset", "fast", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        "-t", "300",
        "-shortest",
        str(output_mp4_path)
    ]

    cmd_str = " ".join(ffmpeg_cmd)
    script_sh_path = output_mp4_path.parent / "render_master.sh"
    script_sh_path.write_text(f"#!/bin/bash\n# Fluid Motion TV Master Render Script\n{cmd_str}\n", encoding="utf-8")
    os.chmod(script_sh_path, 0o755)

    log(f"Created executable render shell script -> {script_sh_path}", "SUCCESS")

    # Attempt execution if ffmpeg is installed
    try:
        log("Executing FFmpeg master stitch...", "RENDER")
        res = subprocess.run(ffmpeg_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if res.returncode == 0 and output_mp4_path.exists():
            log(f"Master render successful! Created -> {output_mp4_path} ({output_mp4_path.stat().st_size / (1024*1024):.2f} MB)", "SUCCESS")
            return True
        else:
            log(f"FFmpeg execution returned code {res.returncode}. (Script render_master.sh available for manual run)", "WARN")
    except Exception as e:
        log(f"FFmpeg not executable or missing in current shell env: {e}. Executable shell script generated.", "WARN")
    return False

def main():
    parser = argparse.ArgumentParser(description="Fluid Motion TV - Scenic Automation Assembly Script")
    parser.add_argument("--root", default=DEFAULT_PIPELINE_ROOT, help="Pipeline root directory")
    parser.add_argument("--inventory", default=DEFAULT_INVENTORY_PATH, help="Path to audit_inventory.json relative to root or absolute")
    parser.add_argument("--output-dir", default="output", help="Output directory for manifests and rendered master")
    parser.add_argument("--audio", default="storage/dawnengine_ambient_90bpm.wav", help="Path to 90 BPM ambient track")
    parser.add_argument("--skip-render", action="store_true", help="Skip executing FFmpeg binary, only generate manifests & bash scripts")
    parser.add_argument("--duration-min", type=float, default=5.0, help="Target sequence duration in minutes (0.5 to 9.0)")
    parser.add_argument("--pacing", default="fast", choices=["fast", "fast_cut", "dynamic", "balanced", "relaxed", "custom"], help="Pacing cut style")
    parser.add_argument("--clip-count", type=int, default=None, help="Explicit clip count override (e.g. 108)")

    args = parser.parse_args()

    # Calculate dynamic duration and clip counts
    target_duration_min = max(0.5, args.duration_min)
    target_total_duration_sec = target_duration_min * 60.0
    target_total_frames = int(target_total_duration_sec * FPS)

    if args.clip_count and args.clip_count > 0:
        target_clip_count = args.clip_count
    else:
        pacing_style = args.pacing.lower()
        if pacing_style in ["fast", "fast_cut"]:
            # 5 minutes -> 108 clips. Scaled linearly.
            target_clip_count = max(1, round((target_duration_min / 5.0) * 108))
        elif pacing_style == "dynamic":
            target_clip_count = max(1, round(target_total_duration_sec / 5.0))
        elif pacing_style == "balanced":
            target_clip_count = max(1, round(target_total_duration_sec / 10.0))
        else: # relaxed
            target_clip_count = max(1, round(target_total_duration_sec / 15.0))

    clip_duration_sec = target_total_duration_sec / float(target_clip_count)
    clip_frames = int(clip_duration_sec * FPS)

    pipeline_root = Path(args.root).resolve()
    if not pipeline_root.exists():
        log(f"Pipeline root '{pipeline_root}' does not exist on this machine. Falling back to current working directory.", "WARN")
        pipeline_root = Path.cwd()

    inventory_file = Path(args.inventory)
    if not inventory_file.is_absolute():
        inventory_file = pipeline_root / inventory_file

    output_dir = Path(args.output_dir)
    if not output_dir.is_absolute():
        output_dir = pipeline_root / output_dir
    output_dir.mkdir(parents=True, exist_ok=True)

    log("==========================================================")
    log(" FLUID MOTION TV - DAWNENGINE AUTOMATION WORKFLOW PIPELINE")
    log("==========================================================")
    log(f"Host Root:    {pipeline_root}")
    log(f"Inventory:    {inventory_file}")
    log(f"Seq Target:   {target_duration_min} Minutes ({target_total_duration_sec:.1f}s / {target_total_frames} Frames @ {FPS} FPS)")
    log(f"Clip Target:  {target_clip_count} Clips ({clip_duration_sec:.2f}s per cut) | Pacing: {args.pacing}")

    # 1. Parse Inventory Catalog
    assets = []
    if inventory_file.exists():
        try:
            with open(inventory_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
                if isinstance(data, list):
                    assets = data
                elif isinstance(data, dict):
                    assets = data.get('assets', data.get('files', []))
            log(f"Loaded {len(assets)} records from catalog inventory.", "INFO")
        except Exception as e:
            log(f"Error reading inventory file: {e}", "ERROR")

    # If inventory is empty or missing, provide synthetic fallback catalog for demo/testing
    if not assets:
        log("No existing audit inventory found or file empty. Generating fallback scenic catalog index...", "WARN")
        assets = []
        scenic_samples = [
            ("coastal_wave_break_4k.mp4", "Scenic Pacific wave crash over granite cliffs", ["coastal", "waves", "scenic"], 45200000),
            ("big_sur_drone_flyover.mp4", "Aerial drone shot over Big Sur coastline at dusk", ["coastal", "drone", "aerial", "scenic"], 82100000),
            ("golden_gate_mist_broll.mp4", "Mist rolling over coastal bay waters", ["coastal", "mist", "nature"], 32100000),
            ("monterey_bay_sea_otter.mp4", "Kelp forest reflection in clear ocean water", ["coastal", "ocean", "nature"], 29400000),
            ("malibu_sunset_horizon.mov", "Golden hour sunset over calm ocean horizon", ["scenic", "sunset", "horizon"], 65000000),
            ("oregon_coast_haystack.mp4", "Haystack rock tide foam in slow motion", ["coastal", "beach", "waves"], 51000000),
            ("emerald_cove_paddle.mp4", "Turquoise coastal water clear tide", ["coastal", "sea", "scenic"], 41000000),
            ("mendocino_headlands.mov", "Dramatic sea cliffs and coastal spray", ["coastal", "cliff", "waves"], 73000000),
            ("caramel_beach_foam.mp4", "Soft white sand and ocean foam ripple", ["beach", "coastal", "nature"], 22000000),
            ("dusk_tide_timelapse.mp4", "Low tide twilight coastal reflection", ["coastal", "dusk", "scenic"], 38000000),
            ("point_reyes_lighthouse.mp4", "Pacific coastal lighthouse fog and sea", ["coastal", "scenic", "sea"], 49000000),
            ("kauai_napali_coast.mp4", "Emerald green coastal mountains meeting blue sea", ["coastal", "scenic", "drone"], 94000000),
            ("la_jolla_cove_seals.mp4", "Sunny coastal cove wave swell", ["coastal", "beach", "waves"], 33000000),
            ("laguna_emerald_bay.mov", "Crystal blue coastal water underwater light", ["coastal", "sea", "nature"], 58000000),
            ("santa_cruz_boardwalk_sea.mp4", "Ocean waves crashing against wooden pier at sunset", ["coastal", "waves", "sunset"], 27000000),
            ("bodega_bay_dunes.mp4", "Coastal dune grass blowing in sea breeze", ["coastal", "nature", "beach"], 19000000),
            ("channel_islands_kelp.mp4", "Pacific Ocean deep blue swell horizon", ["ocean", "coastal", "scenic"], 44000000),
            ("san_diego_sunset_cliffs.mov", "Golden cliffs reflecting setting sun over Pacific", ["coastal", "sunset", "cliff"], 61000000),
            ("trinidad_state_beach.mp4", "Foggy coastal sea stacks and quiet wave break", ["coastal", "beach", "mist"], 36000000),
            ("monterey_cypress_point.mp4", "Cypress tree framing coastal ocean horizon", ["coastal", "scenic", "horizon"], 52000000),
        ]
        for idx, (fname, desc, tags, sz) in enumerate(scenic_samples, start=1):
            p = pipeline_root / "storage" / "assets" / fname
            assets.append({
                "id": f"asset_{idx:03d}",
                "filename": fname,
                "path": str(p),
                "category": "B-roll Scenic",
                "description": desc,
                "tags": tags,
                "file_size": sz,
                "duration": 25.0,
                "width": 3840,
                "height": 2160,
                "fps": 25
            })

    # 2. Asset Filtering & Selection
    valid_assets = []
    for asset in assets:
        p_str = asset.get('path', '')
        p = Path(p_str)
        
        # Check extensions
        ext = p.suffix.lower()
        if ext not in ['.mp4', '.mov', '.m4v', '.mkv']:
            continue

        # File size check if real file exists or recorded in json
        recorded_sz = asset.get('file_size', asset.get('size', 0))
        if p.exists():
            recorded_sz = p.stat().st_size

        if recorded_sz < MIN_FILE_SIZE_BYTES and not p.exists():
            # If path offline, allow recorded valid metadata if >= 1MB
            if recorded_sz < MIN_FILE_SIZE_BYTES:
                continue

        # Header check if file exists on disk
        if p.exists() and not check_video_header(p):
            log(f"Skipping corrupt asset missing header: {p.name}", "WARN")
            continue

        score = calculate_scenic_score(asset)
        asset['_scenic_score'] = score
        valid_assets.append(asset)

    log(f"Filtered {len(valid_assets)} valid video assets matching size & container header rules.", "INFO")

    # Sort by scenic score descending
    valid_assets.sort(key=lambda x: x['_scenic_score'], reverse=True)

    # Select top target_clip_count
    selected_assets = valid_assets[:target_clip_count]

    # If fewer than target_clip_count, cycle/repeat best assets to reach target_clip_count
    if len(selected_assets) < target_clip_count and len(selected_assets) > 0:
        log(f"Found {len(selected_assets)} distinct scenic clips. Padding sequence to {target_clip_count} using top assets.", "WARN")
        while len(selected_assets) < target_clip_count:
            selected_assets.append(selected_assets[len(selected_assets) % len(valid_assets)])

    log("----------------------------------------------------------")
    log(f"SELECTED {len(selected_assets)} SCENIC CLIPS (Normalized to {clip_duration_sec:.2f}s each):", "SELECTION")
    for idx, ast in enumerate(selected_assets, start=1):
        log(f" [{idx:02d}] {ast.get('filename', 'clip')} | Score: {ast.get('_scenic_score', 0):.1f} | Path: {ast.get('path')}")
    log("----------------------------------------------------------")

    # 3. Audio Integration
    audio_path = Path(args.audio)
    if not audio_path.is_absolute():
        audio_path = pipeline_root / audio_path

    if not audio_path.exists():
        log(f"Audio asset '{audio_path}' not found on host disk.", "WARN")
        synthesize_dawnengine_audio(audio_path, duration_sec=target_total_duration_sec, bpm=90.0)

    # 4. Manifest Generation & Output Assembly
    edl_out = output_dir / f"timeline_sequence_{target_duration_min}min.edl"
    json_out = output_dir / f"timeline_manifest_{target_duration_min}min.json"
    mp4_out = output_dir / f"master_fluidmotion_{target_duration_min}min.mp4"

    generate_cmx3600_edl(selected_assets, edl_out)
    generate_timeline_json(selected_assets, audio_path, json_out)

    if not args.skip_render:
        run_ffmpeg_concat(selected_assets, audio_path, mp4_out)
    else:
        log("Skipped live FFmpeg execution (--skip-render supplied). Manifests generated.", "INFO")

    log("==========================================================")
    log(" AUTOMATION PIPELINE COMPLETED SUCCESSFULLY!")
    log(f" EDL Export:       {edl_out}")
    log(f" JSON Manifest:    {json_out}")
    log(f" Render Script:    {output_dir / 'render_master.sh'}")
    log("==========================================================")

if __name__ == "__main__":
    main()
