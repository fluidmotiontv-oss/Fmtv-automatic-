# Fluid Motion TV - DawnEngine 5-Minute Automation Pipeline

Automated media timeline manifest builder, catalog auditor, and headless video renderer for Fluid Motion TV.

## 📌 System Specifications & Environment
- **Host Machine Target:** `dragon9` (Linux / Debian environment)
- **Pipeline Root Directory:** `/home/tim/work/enigma-pipeline/`
- **Catalog Path:** `/home/tim/work/enigma-pipeline/storage/audit_inventory.json`
- **Target Output Duration:** ~5 Minutes (300.0 seconds / 7,500 frames @ 25 FPS)
- **Clip Specifications:** Exactly 20 clips normalized to ~15.0s (375 frames) per segment

---

## 🚀 Quick Start Instructions

### 1. Execute Automation Pipeline via CLI
Run the self-contained Python script to audit inventory, score scenic assets, synthesize ambient 90 BPM DawnEngine audio if needed, and export timeline manifests:

```bash
# Navigate to pipeline root
cd /home/tim/work/enigma-pipeline

# Make script executable
chmod +x build_scene_5min.py

# Run pipeline script
python3 build_scene_5min.py --root /home/tim/work/enigma-pipeline --inventory storage/audit_inventory.json --output-dir output
```

### 2. Available Command Line Arguments
- `--root`: Root directory of enigma-pipeline (Default: `/home/tim/work/enigma-pipeline`)
- `--inventory`: Path to catalog JSON relative to root (Default: `storage/audit_inventory.json`)
- `--output-dir`: Target folder for exports (Default: `output/`)
- `--audio`: Custom 90 BPM audio path (Default: `storage/dawnengine_ambient_90bpm.wav`)
- `--skip-render`: Generates manifests, EDL, and bash scripts without triggering live FFmpeg binary render.

---

## 📦 Delivered Manifests & Outputs

1. **`output/timeline_sequence_5min.edl`**
   - Standard CMX 3600 Edit Decision List for NLE import (Kdenlive, DaVinci Resolve, Adobe Premiere, Final Cut).
2. **`output/timeline_manifest_5min.json`**
   - Frame-accurate timeline manifest containing 20 clips x 375 frames with scenic scores, frame in/out points, and audio mapping.
3. **`output/render_master.sh`**
   - Executable FFmpeg shell script that concatenates the 20 verified video clips and merges the 90 BPM ambient DawnEngine audio track.
4. **`output/master_fluidmotion_5min.mp4`**
   - Headless rendered master broadcast MP4 file (when FFmpeg is present).
5. **`storage/dawnengine_ambient_90bpm.wav`**
   - Synthesized or local 90 BPM ambient audio drone track matching the 300-second timeline duration precisely.

---

## 🔧 Environment Setup & Dependencies

### Debian / Ubuntu (`dragon9`) Prerequisites
Ensure Python 3.8+ and FFmpeg/FFprobe are installed:

```bash
sudo apt-get update
sudo apt-get install -y python3 python3-pip ffmpeg
```

### Python Core Libraries
Uses built-in standard libraries (`json`, `wave`, `struct`, `math`, `subprocess`, `argparse`, `pathlib`). No external pip dependencies required!

---

## 🔎 Audit Rules & Selection Logic

1. **Format Validation:** Extracts `.mp4` and `.mov` container formats.
2. **Header & Size Integrity:** Rejects files under 1 MB (1,048,576 bytes) or corrupt headers missing `ftyp`, `moov`, or `mdat` atoms.
3. **Scenic / Coastal Prioritization:** Heuristic keyword scoring engine searches tags, path, and descriptions for keywords (`scenic`, `coastal`, `ocean`, `beach`, `waves`, `drone`, `aerial`, `sunset`, `horizon`) and ranks 4K/1080p footage higher.
4. **Duration Normalization:** Forces each clip segment to exactly 15 seconds (375 frames @ 25 FPS) for a total 20-clip sequence of 300 seconds (7,500 frames).

---

## 🛠️ Troubleshooting Guide

- **Offline Drive Paths / Missing Files:**
  If network drives or external storage mounts are offline on `dragon9`, `build_scene_5min.py` gracefully logs a warning, falls back to metadata size validation, and produces clean manifest files (`.edl` & `.json`) so NLEs can reconnect missing media instantly upon mount.
- **FFmpeg Not Found:**
  If FFmpeg is not in `$PATH`, the script generates `render_master.sh` and `ffmpeg_concat_list.txt` so you can trigger render manually once FFmpeg is available.
- **Audio Asset Missing:**
  If `dawnengine_ambient_90bpm.wav` does not exist, the script automatically synthesizes a 300-second warm harmonic 90 BPM ambient drone WAV audio track via standard Python `wave` synthesis.
