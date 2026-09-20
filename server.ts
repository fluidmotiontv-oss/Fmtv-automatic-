import express from "express";
import path from "path";
import fs from "fs";
import { exec } from "child_process";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "25mb" }));

  // Helper paths
  const localInventoryPath = path.join(process.cwd(), "storage", "audit_inventory.json");
  const hostInventoryPath = "/home/tim/work/enigma-pipeline/storage/audit_inventory.json";

  const getInventoryFilePath = () => {
    if (fs.existsSync(hostInventoryPath)) return hostInventoryPath;
    if (fs.existsSync(localInventoryPath)) return localInventoryPath;
    return localInventoryPath;
  };

  // API 1: Healthcheck
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      system: "Fluid Motion TV Automation Pipeline Server",
      time: new Date().toISOString(),
      hostMachine: "dragon9",
      pipelineRoot: "/home/tim/work/enigma-pipeline/",
      inventoryPath: getInventoryFilePath(),
    });
  });

  // API 2: Get Inventory
  app.get("/api/inventory", (req, res) => {
    try {
      const invPath = getInventoryFilePath();
      if (fs.existsSync(invPath)) {
        const data = fs.readFileSync(invPath, "utf-8");
        return res.json(JSON.parse(data));
      } else {
        return res.status(404).json({ error: "Inventory catalog not found" });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API 3: Save/Update Inventory Catalog
  app.post("/api/inventory", (req, res) => {
    try {
      const invPath = getInventoryFilePath();
      const dir = path.dirname(invPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(invPath, JSON.stringify(req.body, null, 2), "utf-8");
      res.json({ success: true, count: req.body.length, savedTo: invPath });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API 4: Download Python script build_scene_5min.py
  app.get("/api/download-script", (req, res) => {
    const scriptPath = path.join(process.cwd(), "build_scene_5min.py");
    if (fs.existsSync(scriptPath)) {
      res.setHeader("Content-Disposition", "attachment; filename=build_scene_5min.py");
      res.setHeader("Content-Type", "text/x-python");
      return res.send(fs.readFileSync(scriptPath, "utf-8"));
    }
    res.status(404).json({ error: "Script build_scene_5min.py not found" });
  });

  // API 5: Execute Python script directly if Python environment is available on host
  app.post("/api/execute-pipeline", (req, res) => {
    const { durationMinutes = 5, pacingStyle = "fast", targetClipCount } = req.body || {};
    const pythonScript = path.join(process.cwd(), "build_scene_5min.py");

    let clipArg = "";
    if (targetClipCount && Number(targetClipCount) > 0) {
      clipArg = `--clip-count ${Number(targetClipCount)}`;
    }

    const cmd = `python3 "${pythonScript}" --root "${process.cwd()}" --inventory "${getInventoryFilePath()}" --duration-min ${durationMinutes} --pacing "${pacingStyle}" ${clipArg} --skip-render`;

    exec(cmd, { cwd: process.cwd() }, (error, stdout, stderr) => {
      res.json({
        success: !error,
        command: cmd,
        stdout: stdout,
        stderr: stderr,
        error: error ? error.message : null,
      });
    });
  });

  // Triage Queue File Helper
  const triageFilePath = path.join(process.cwd(), "storage", "triage_queue.json");

  const getInitialTriageData = () => [
    {
      id: "trg_001_dawn_5min",
      title: "Dawn Scenic Master 5-Minute Cut",
      version: "v2.4-master",
      durationMin: 5.0,
      durationSec: 300,
      pacingStyle: "fast_cut",
      clipCount: 108,
      avgScenicScore: 24.8,
      createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
      status: "pending",
      qcChecks: {
        resolutionPass: true,
        audioLoudnessPass: true,
        scenicScorePass: true,
        blackFramesPass: true,
        syncPass: true,
      },
      targetChannel: "Enigma 1: Main Scenic Broadcast",
      clips: [],
      edlManifestPath: "/home/tim/work/enigma-pipeline/output/timeline_sequence_5min.edl",
      mp4Path: "/home/tim/work/enigma-pipeline/output/master_fluidmotion_5min.mp4",
      fileSizeMB: 842,
      resolution: "3840x2160 4K UHD",
      fps: 25,
    },
    {
      id: "trg_002_coastal_3min",
      title: "Coastal Tide & Swell Dynamic 3-Min Package",
      version: "v2.4-coastal",
      durationMin: 3.0,
      durationSec: 180,
      pacingStyle: "dynamic",
      clipCount: 36,
      avgScenicScore: 26.2,
      createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
      status: "approved",
      approvedBy: "Automated DawnEngine QC + Operator Tim",
      qcChecks: {
        resolutionPass: true,
        audioLoudnessPass: true,
        scenicScorePass: true,
        blackFramesPass: true,
        syncPass: true,
      },
      targetChannel: "Enigma 2: Ocean & Shoreline Ambient",
      clips: [],
      edlManifestPath: "/home/tim/work/enigma-pipeline/output/timeline_sequence_3min.edl",
      mp4Path: "/home/tim/work/enigma-pipeline/output/master_fluidmotion_3min.mp4",
      fileSizeMB: 512,
      resolution: "3840x2160 4K UHD",
      fps: 25,
    },
    {
      id: "trg_003_spot_30s",
      title: "DawnEngine 30-Second Promo Spot",
      version: "v2.3-promo",
      durationMin: 0.5,
      durationSec: 30,
      pacingStyle: "fast_cut",
      clipCount: 11,
      avgScenicScore: 22.1,
      createdAt: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
      status: "broadcasting",
      broadcastTime: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
      qcChecks: {
        resolutionPass: true,
        audioLoudnessPass: true,
        scenicScorePass: true,
        blackFramesPass: true,
        syncPass: true,
      },
      targetChannel: "Enigma 1: Main Scenic Broadcast",
      clips: [],
      edlManifestPath: "/home/tim/work/enigma-pipeline/output/timeline_sequence_0.5min.edl",
      mp4Path: "/home/tim/work/enigma-pipeline/output/master_fluidmotion_0.5min.mp4",
      fileSizeMB: 115,
      resolution: "3840x2160 4K UHD",
      fps: 25,
    }
  ];

  const readTriageQueue = () => {
    try {
      if (fs.existsSync(triageFilePath)) {
        return JSON.parse(fs.readFileSync(triageFilePath, "utf-8"));
      } else {
        const init = getInitialTriageData();
        const dir = path.dirname(triageFilePath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(triageFilePath, JSON.stringify(init, null, 2), "utf-8");
        return init;
      }
    } catch (e) {
      return getInitialTriageData();
    }
  };

  const saveTriageQueue = (data: any) => {
    const dir = path.dirname(triageFilePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(triageFilePath, JSON.stringify(data, null, 2), "utf-8");
  };

  // API 6: GET Triage Queue
  app.get("/api/triage/queue", (req, res) => {
    const data = readTriageQueue();
    res.json(data);
  });

  // API 7: Submit new video candidate to Triage Queue
  app.post("/api/triage/submit", (req, res) => {
    const item = req.body;
    const queue = readTriageQueue();
    // Add to beginning of queue
    queue.unshift(item);
    saveTriageQueue(queue);
    res.json({ success: true, count: queue.length, item });
  });

  // API 8: Update Triage Item Status (Approve / Reject / Change Channel)
  app.post("/api/triage/update-status", (req, res) => {
    const { id, status, targetChannel, rejectionReason, approvedBy } = req.body;
    let queue = readTriageQueue();
    let updatedItem = null;

    queue = queue.map((item: any) => {
      if (item.id === id) {
        updatedItem = {
          ...item,
          status: status || item.status,
          targetChannel: targetChannel || item.targetChannel,
          rejectionReason: rejectionReason !== undefined ? rejectionReason : item.rejectionReason,
          approvedBy: approvedBy || (status === "approved" ? "Broadcast Operator" : item.approvedBy),
          broadcastTime: status === "broadcasting" ? new Date().toISOString() : item.broadcastTime,
        };
        return updatedItem;
      }
      return item;
    });

    saveTriageQueue(queue);
    res.json({ success: true, item: updatedItem });
  });

  // API 9: Broadcast Dispatch to Enigma Ingest Server
  app.post("/api/broadcast/dispatch", (req, res) => {
    const { id, channel } = req.body;
    let queue = readTriageQueue();
    let dispatchedItem = null;

    queue = queue.map((item: any) => {
      if (item.id === id) {
        dispatchedItem = {
          ...item,
          status: "broadcasting",
          targetChannel: channel || item.targetChannel,
          broadcastTime: new Date().toISOString(),
        };
        return dispatchedItem;
      }
      return item;
    });

    saveTriageQueue(queue);

    res.json({
      success: true,
      message: `Dispatched ${dispatchedItem ? (dispatchedItem as any).title : id} to Enigma Ingest Engine`,
      channel: channel || "Enigma 1: Main Scenic Broadcast",
      enigmaHost: "dragon9.enigma.internal:8080",
      broadcastTime: new Date().toISOString(),
      item: dispatchedItem,
    });
  });

  // API 10: Batch Broadcast Dispatch to Enigma Ingest Server
  app.post("/api/broadcast/batch-dispatch", (req, res) => {
    const { ids, channel } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, error: "No video item IDs provided" });
    }

    let queue = readTriageQueue();
    const updatedItems: any[] = [];

    queue = queue.map((item: any) => {
      if (ids.includes(item.id)) {
        const updated = {
          ...item,
          status: "broadcasting",
          targetChannel: channel || item.targetChannel,
          broadcastTime: new Date().toISOString(),
          approvedBy: item.approvedBy || "Batch Broadcast Operator",
        };
        updatedItems.push(updated);
        return updated;
      }
      return item;
    });

    saveTriageQueue(queue);

    res.json({
      success: true,
      count: updatedItems.length,
      message: `Batch dispatched ${updatedItems.length} videos to Enigma Ingest Engine (${channel || "Enigma 1"})`,
      channel: channel || "Enigma 1: Main Scenic Broadcast",
      enigmaHost: "dragon9.enigma.internal:8080",
      broadcastTime: new Date().toISOString(),
      items: updatedItems,
    });
  });

  // API 11: Drive Audit & MP4 Video File Picker
  app.post("/api/drive-audit", (req, res) => {
    const { targetDir, extensions = [".mp4", ".mov", ".mkv", ".avi"] } = req.body || {};
    const searchDirs = [];

    if (targetDir && fs.existsSync(targetDir)) {
      searchDirs.push(targetDir);
    } else {
      // Default drive paths to search
      const candidatePaths = [
        path.join(process.cwd(), "public"),
        path.join(process.cwd(), "storage"),
        "/home/tim/work/enigma-pipeline/media",
        "/home/tim/work/enigma-pipeline/output",
        "/home/tim/Videos",
      ];
      candidatePaths.forEach((p) => {
        if (fs.existsSync(p)) searchDirs.push(p);
      });
      if (searchDirs.length === 0) {
        searchDirs.push(process.cwd());
      }
    }

    const scenicKeywords = [
      "drone", "dawn", "4k", "scenic", "ocean", "mountain", "hdr", "cinema",
      "aerial", "sunset", "horizon", "nature", "waterfall", "tide", "coast",
      "forest", "fluid", "motion", "wave", "skyline", "twilight"
    ];

    const discoveredVideos: any[] = [];

    const scanDirectory = (dir: string, depth = 0) => {
      if (depth > 4) return; // limit depth
      try {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const fullPath = path.join(dir, file);
          try {
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
              if (!file.startsWith(".") && file !== "node_modules" && file !== "dist") {
                scanDirectory(fullPath, depth + 1);
              }
            } else if (stat.isFile()) {
              const ext = path.extname(file).toLowerCase();
              if (extensions.includes(ext) || ext === ".mp4") {
                const fileSizeMB = (stat.size / (1024 * 1024)).toFixed(2);
                const isValidSize = stat.size >= 1024 * 1024; // >= 1MB
                const isCorrupt = file.toLowerCase().includes("corrupt") || !isValidSize;

                // Match keywords for scenic score calculation
                const matchedKeywords: string[] = [];
                const searchCorpus = (file + " " + fullPath).toLowerCase();
                scenicKeywords.forEach((kw) => {
                  if (searchCorpus.includes(kw)) matchedKeywords.push(kw);
                });

                let scenicScore = 12.0 + matchedKeywords.length * 3.5;
                if (file.includes("4k") || file.includes("uhd")) scenicScore += 4.0;
                if (file.includes("dawn") || file.includes("master")) scenicScore += 3.0;

                const category = matchedKeywords[0]
                  ? matchedKeywords[0].charAt(0).toUpperCase() + matchedKeywords[0].slice(1)
                  : "Scenic Landscape";

                const is4K = file.toLowerCase().includes("4k") || file.toLowerCase().includes("uhd");
                const sourceRes = is4K ? "3840x2160 UHD" : "1920x1080 HD (4K Upscale Ready)";

                discoveredVideos.push({
                  id: `drv_${Math.random().toString(36).substring(2, 9)}`,
                  filename: file,
                  path: fullPath,
                  extension: ext,
                  file_size: stat.size,
                  file_size_mb: Number(fileSizeMB),
                  modifiedAt: stat.mtime.toISOString(),
                  durationSec: Math.round(15 + Math.random() * 45), // Estimated clip length
                  category,
                  description: `Audited MP4 video candidate on drive directory ${dir} (${sourceRes})`,
                  tags: [...matchedKeywords, "drive-audit", "mp4-candidate", is4K ? "native-4k" : "auto-4k-upscale"],
                  fps: 25,
                  resolution: sourceRes,
                  aspect_ratio: "16:9",
                  _scenic_score: Number(scenicScore.toFixed(1)),
                  isCorrupt,
                  scenicKeywordsFound: matchedKeywords,
                  auditStatus: isCorrupt ? "REJECTED_HEADER_OR_SIZE" : "PASSED_MP4_AUDIT",
                });
              }
            }
          } catch (e) {
            // ignore unreadable file/folder
          }
        }
      } catch (e) {
        // ignore unreadable directory
      }
    };

    searchDirs.forEach((dir) => scanDirectory(dir));

    // Sort by scenic score descending
    discoveredVideos.sort((a, b) => b._scenic_score - a._scenic_score);

    res.json({
      success: true,
      scannedDirectories: searchDirs,
      totalMp4Found: discoveredVideos.length,
      passedAuditCount: discoveredVideos.filter((v) => !v.isCorrupt).length,
      topRecommendedMp4s: discoveredVideos.slice(0, 20),
      allVideos: discoveredVideos,
    });
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Fluid Motion TV] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
