import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Film,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  MotionStyle,
  STUDIO_BACKDROPS,
  VideoScene,
} from "../types/studio";

interface MotionVideoMakerViewProps {
  scenes: VideoScene[];
  defaultAspect: "9:16" | "16:9";
  channelName: string;
  onScenesChange: (scenes: VideoScene[]) => void;
  onVideoRendered: (blobUrl: string, filename: string) => void;
}

const ACCENT_SWATCHES = ["#EF4444", "#F59E0B", "#10B981", "#38BDF8", "#F4F5F7"];

const MOTION_LABELS: Record<MotionStyle, string> = {
  kinetic: "स्लाइड टेक्स्ट",
  spotlight: "स्पॉटलाइट स्वीप",
  grid: "ब्रॉडकास्ट ग्रिड",
  pulse: "ग्लो पल्स",
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export const MotionVideoMakerView: React.FC<MotionVideoMakerViewProps> = ({
  scenes,
  defaultAspect,
  channelName,
  onScenesChange,
  onVideoRendered,
}) => {
  const [aspect, setAspect] = useState<"9:16" | "16:9">(defaultAspect);
  const [selectedId, setSelectedId] = useState<string>(scenes[0]?.id || "");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [includeBeat, setIncludeBeat] = useState(true);
  const [lastExportUrl, setLastExportUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});
  const playStartRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  const totalDuration = Math.max(
    1,
    scenes.reduce((sum, s) => sum + Math.max(1, s.durationSec), 0)
  );

  const selectedScene = scenes.find((s) => s.id === selectedId) || scenes[0];

  useEffect(() => {
    if (!scenes.find((s) => s.id === selectedId) && scenes[0]) {
      setSelectedId(scenes[0].id);
    }
  }, [scenes, selectedId]);

  useEffect(() => {
    const urls = new Set<string>();
    STUDIO_BACKDROPS.forEach((b) => {
      if (b.src) urls.add(b.src);
    });
    scenes.forEach((s) => {
      if (s.customImageUrl) urls.add(s.customImageUrl);
    });

    urls.forEach((url) => {
      if (imageCacheRef.current[url]) return;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = url;
      img.onload = () => {
        imageCacheRef.current[url] = img;
      };
    });
  }, [scenes]);

  const getSceneAtTime = (t: number): { scene: VideoScene; localTime: number; index: number } => {
    let elapsed = 0;
    for (let i = 0; i < scenes.length; i++) {
      const dur = Math.max(1, scenes[i].durationSec);
      if (t < elapsed + dur || i === scenes.length - 1) {
        return {
          scene: scenes[i],
          localTime: Math.max(0, Math.min(dur, t - elapsed)),
          index: i,
        };
      }
      elapsed += dur;
    }
    return { scene: scenes[0], localTime: 0, index: 0 };
  };

  const renderFrame = (timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas || scenes.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const { scene, localTime, index } = getSceneAtTime(timeSec);
    const dur = Math.max(1, scene.durationSec);
    const progress = Math.min(1, localTime / dur);
    const easeOut = 1 - Math.pow(1 - Math.min(1, localTime / 0.55), 3);

    const backdrop = STUDIO_BACKDROPS.find((b) => b.id === scene.bgPresetId) || STUDIO_BACKDROPS[0];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, backdrop.gradient[0]);
    grad.addColorStop(0.55, backdrop.gradient[1]);
    grad.addColorStop(1, backdrop.gradient[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const imgUrl = scene.customImageUrl || backdrop.src;
    const img = imgUrl ? imageCacheRef.current[imgUrl] : undefined;
    if (img && img.complete && img.naturalWidth > 0) {
      const zoom = 1.04 + progress * 0.08;
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const canvasAspect = w / h;
      let drawW = w * zoom;
      let drawH = h * zoom;
      if (imgAspect > canvasAspect) {
        drawW = drawH * imgAspect;
      } else {
        drawH = drawW / imgAspect;
      }
      const dx = (w - drawW) / 2;
      const dy = (h - drawH) / 2;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();
    }

    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, "rgba(11, 13, 17, 0.58)");
    scrim.addColorStop(0.5, "rgba(11, 13, 17, 0.48)");
    scrim.addColorStop(1, "rgba(11, 13, 17, 0.82)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    if (scene.motionStyle === "grid") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.055)";
      ctx.lineWidth = 1;
      const step = aspect === "9:16" ? 56 : 64;
      const offset = (timeSec * 22) % step;
      for (let x = offset; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = offset; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (scene.motionStyle === "spotlight") {
      const sweepX = w * (0.2 + 0.6 * progress);
      const radial = ctx.createRadialGradient(sweepX, h * 0.35, 10, sweepX, h * 0.35, w * 0.65);
      radial.addColorStop(0, `${scene.accentColor}38`);
      radial.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, w, h);
    } else if (scene.motionStyle === "pulse") {
      const pulseR = w * (0.38 + Math.sin(timeSec * 5.2) * 0.06);
      const radial = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, pulseR);
      radial.addColorStop(0, `${scene.accentColor}33`);
      radial.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, w, h);
    }

    const padX = aspect === "9:16" ? 56 : 72;
    const padTop = aspect === "9:16" ? 72 : 52;
    ctx.save();
    ctx.font = `600 ${aspect === "9:16" ? 18 : 16}px "JetBrains Mono", monospace`;
    ctx.fillStyle = "rgba(244, 245, 247, 0.72)";
    ctx.textAlign = "left";
    ctx.fillText(`0${index + 1} / 0${scenes.length}`, padX, padTop);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(244, 245, 247, 0.58)";
    ctx.fillText(channelName.toUpperCase().slice(0, 26), w - padX, padTop);
    ctx.restore();

    const headlineSize = aspect === "9:16" ? 60 : 64;
    const captionSize = aspect === "9:16" ? 28 : 26;
    const maxTextWidth = w - padX * 2;
    const slideOffset = (1 - easeOut) * 44;

    ctx.save();
    ctx.globalAlpha = Math.min(1, easeOut * 1.15);
    ctx.font = `700 ${headlineSize}px "Bricolage Grotesque", "Noto Sans Devanagari", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const headlineLines = wrapCanvasText(ctx, scene.headline || "मुख्य टेक्स्ट यहाँ लिखें", maxTextWidth);
    const lineHeight = headlineSize * 1.2;
    const blockHeight = headlineLines.length * lineHeight;
    const centerY = h * 0.46 + slideOffset;
    const startY = centerY - blockHeight / 2 + lineHeight / 2;

    const barW = 72 * easeOut;
    ctx.fillStyle = scene.accentColor;
    ctx.fillRect(w / 2 - barW / 2, startY - lineHeight * 0.72, barW, 6);

    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#FFFFFF";
    headlineLines.forEach((line, i) => {
      ctx.fillText(line, w / 2, startY + i * lineHeight);
    });

    ctx.shadowBlur = 10;
    ctx.font = `500 ${captionSize}px "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif`;
    ctx.fillStyle = "#CBD5E1";
    const captionLines = wrapCanvasText(ctx, scene.caption || "", maxTextWidth * 0.9);
    const captionStartY = startY + headlineLines.length * lineHeight + 28;
    captionLines.slice(0, 3).forEach((line, i) => {
      ctx.fillText(line, w / 2, captionStartY + i * (captionSize * 1.42));
    });
    ctx.restore();

    const barCount = 19;
    const barWidth = 5;
    const barGap = 8;
    const totalBarsW = barCount * barWidth + (barCount - 1) * barGap;
    const barStartX = (w - totalBarsW) / 2;
    const barBaseY = h - (aspect === "9:16" ? 132 : 84);

    ctx.save();
    for (let i = 0; i < barCount; i++) {
      const dist = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
      const envelope = 1 - dist * 0.65;
      const barH = 10 + Math.abs(Math.sin(timeSec * 6.5 + i * 0.65)) * 34 * envelope;
      ctx.fillStyle = i % 3 === 0 ? scene.accentColor : "rgba(255,255,255,0.45)";
      ctx.fillRect(barStartX + i * (barWidth + barGap), barBaseY - barH / 2, barWidth, barH);
    }
    ctx.restore();

    const overallProgress = Math.min(1, timeSec / totalDuration);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = scene.accentColor;
    ctx.fillRect(0, h - 8, w * overallProgress, 8);
  };

  useEffect(() => {
    if (!isPlaying && !isExporting) {
      renderFrame(currentTime);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTime, scenes, aspect, channelName, isPlaying, isExporting]);

  useEffect(() => {
    if (!isPlaying || isExporting) return;
    playStartRef.current = performance.now() - currentTime * 1000;

    const step = (now: number) => {
      const elapsed = (now - playStartRef.current) / 1000;
      if (elapsed >= totalDuration) {
        setCurrentTime(0);
        setIsPlaying(false);
        renderFrame(0);
        return;
      }
      setCurrentTime(elapsed);
      renderFrame(elapsed);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, isExporting, scenes, aspect, totalDuration]);

  const updateScene = (id: string, patch: Partial<VideoScene>) => {
    onScenesChange(scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addScene = () => {
    const nextIdx = scenes.length;
    const newScene: VideoScene = {
      id: `scene-${Date.now()}`,
      headline: `मुख्य बिंदु ${nextIdx + 1}`,
      caption: "यहाँ अपनी आवाज़ या वीडियो का मुख्य संदेश लिखें",
      durationSec: 4,
      accentColor: ACCENT_SWATCHES[nextIdx % ACCENT_SWATCHES.length],
      bgPresetId: STUDIO_BACKDROPS[nextIdx % STUDIO_BACKDROPS.length].id,
      motionStyle: "kinetic",
    };
    onScenesChange([...scenes, newScene]);
    setSelectedId(newScene.id);
  };

  const removeScene = (id: string) => {
    if (scenes.length <= 1) return;
    const filtered = scenes.filter((s) => s.id !== id);
    onScenesChange(filtered);
    if (selectedId === id && filtered[0]) {
      setSelectedId(filtered[0].id);
    }
  };

  const moveScene = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= scenes.length) return;
    const copy = [...scenes];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onScenesChange(copy);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedScene) return;
    const url = URL.createObjectURL(file);
    updateScene(selectedScene.id, { customImageUrl: url });
  };

  const jumpToScene = (idx: number) => {
    let t = 0;
    for (let i = 0; i < idx; i++) {
      t += Math.max(1, scenes[i].durationSec);
    }
    setIsPlaying(false);
    setCurrentTime(t + 0.35);
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setStatusMessage("इस ब्राउज़र में वीडियो रिकॉर्डिंग उपलब्ध नहीं है। कृपया Chrome या Edge का उपयोग करें।");
      return;
    }

    setIsPlaying(false);
    setIsExporting(true);
    setExportProgress(0);
    setStatusMessage("वीडियो फ्रेम रेंडर हो रहे हैं...");

    const stream = canvas.captureStream(30);
    let audioCtx: AudioContext | null = null;
    let beatTimer: number | null = null;

    if (includeBeat) {
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        const masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.16;
        masterGain.connect(dest);

        let beatStep = 0;
        const scheduleBeat = () => {
          if (!audioCtx) return;
          const now = audioCtx.currentTime;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          const notes = [110, 110, 146.83, 130.81];
          osc.type = beatStep % 2 === 0 ? "triangle" : "sine";
          osc.frequency.setValueAtTime(notes[beatStep % notes.length], now);
          gain.gain.setValueAtTime(0.45, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
          osc.connect(gain);
          gain.connect(masterGain);
          osc.start(now);
          osc.stop(now + 0.3);
          beatStep++;
        };

        scheduleBeat();
        beatTimer = window.setInterval(scheduleBeat, 500);
        dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
      } catch {
        // केवल वीडियो के साथ जारी रखें
      }
    }

    const mimeCandidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 4500000 } : undefined);

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      if (beatTimer) window.clearInterval(beatTimer);
      if (audioCtx) audioCtx.close().catch(() => {});

      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const filename = `creatorbot-${aspect === "9:16" ? "short" : "video"}-${Date.now()}.webm`;

      setLastExportUrl(url);
      onVideoRendered(url, filename);

      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();

      setIsExporting(false);
      setExportProgress(100);
      setStatusMessage(`वीडियो डाउनलोड तैयार: ${filename} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`);
    };

    recorder.start(200);
    const startMs = performance.now();

    const animateExport = (now: number) => {
      const elapsed = (now - startMs) / 1000;
      if (elapsed >= totalDuration) {
        renderFrame(totalDuration);
        setExportProgress(100);
        recorder.stop();
        return;
      }
      setCurrentTime(elapsed);
      setExportProgress(Math.round((elapsed / totalDuration) * 100));
      renderFrame(elapsed);
      requestAnimationFrame(animateExport);
    };

    requestAnimationFrame(animateExport);
  };

  const canvasWidth = aspect === "9:16" ? 720 : 1280;
  const canvasHeight = aspect === "9:16" ? 1280 : 720;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* बायाँ लाइव कैनवास और एक्सपोर्ट पैनल */}
      <div className="xl:col-span-5 rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              लाइव वीडियो प्रीव्यू
            </h2>
            <p className="text-xs font-mono text-[#94A3B8] tabular-nums mt-0.5">
              {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s · {aspect}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0D11] border border-white/[0.07]">
            {(["9:16", "16:9"] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                disabled={isExporting}
                onClick={() => setAspect(ratio)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                  aspect === ratio ? "bg-[#191D26] text-white" : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-[#090B0E] border border-white/[0.08] p-3 flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            className={`rounded-md bg-black ${
              aspect === "9:16"
                ? "w-full max-w-[270px] aspect-[9/16]"
                : "w-full aspect-video"
            }`}
          />
        </div>

        <div className="space-y-2">
          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.05}
            value={currentTime}
            disabled={isExporting}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTime(Number(e.target.value));
            }}
            aria-label="वीडियो टाइमलाइन स्क्रबर"
            className="w-full accent-[#EF4444]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  if (currentTime >= totalDuration - 0.1) setCurrentTime(0);
                  setIsPlaying((p) => !p);
                }}
                className="px-4 py-2 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? "रोकें" : "चलाकर देखें"}</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
                aria-label="शुरू से देखें"
                className="p-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIncludeBeat((b) => !b)}
                aria-label="बैकग्राउंड बीट बदलें"
                className="px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {includeBeat ? <Volume2 className="w-3.5 h-3.5 text-[#EF4444]" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{includeBeat ? "बीट चालू" : "म्यूट"}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={isExporting}
              onClick={handleExportVideo}
              className="px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? `बन रहा है ${exportProgress}%` : "फ्री वीडियो डाउनलोड करें"}</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="rounded-lg bg-[#0B0D11] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-[#CBD5E1]">
            <span className="truncate">{statusMessage}</span>
            {lastExportUrl && (
              <a
                href={lastExportUrl}
                download="creatorbot-video.webm"
                className="text-[#EF4444] hover:underline font-medium whitespace-nowrap shrink-0"
              >
                फिर डाउनलोड करें
              </a>
            )}
          </div>
        )}
      </div>

      {/* दायाँ सीन एडिटर */}
      <div className="xl:col-span-7 space-y-6">
        <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                वीडियो के सीन (Storyboard)
              </h3>
              <p className="text-xs text-[#94A3B8]">
                किसी भी सीन पर क्लिक करके उसका टेक्स्ट, समय, मोशन और बैकग्राउंड बदलें
              </p>
            </div>
            <button
              type="button"
              onClick={addScene}
              className="px-3.5 py-2 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>नया सीन जोड़ें</span>
            </button>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {scenes.map((scene, idx) => {
              const active = scene.id === selectedScene?.id;
              return (
                <div
                  key={scene.id}
                  onClick={() => {
                    setSelectedId(scene.id);
                    jumpToScene(idx);
                  }}
                  className={`py-3 px-3 -mx-3 rounded-lg flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active ? "bg-[#191D26]" : "hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-2.5 h-8 rounded-sm shrink-0"
                      style={{ backgroundColor: scene.accentColor }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                        <span className="font-mono tabular-nums">सीन 0{idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{scene.durationSec}s</span>
                        <span aria-hidden="true">·</span>
                        <span>{MOTION_LABELS[scene.motionStyle]}</span>
                      </div>
                      <p className="text-sm font-medium text-white truncate">{scene.headline}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveScene(idx, -1)}
                      aria-label="सीन ऊपर ले जाएँ"
                      className="p-1.5 rounded text-[#94A3B8] hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === scenes.length - 1}
                      onClick={() => moveScene(idx, 1)}
                      aria-label="सीन नीचे ले जाएँ"
                      className="p-1.5 rounded text-[#94A3B8] hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={scenes.length <= 1}
                      onClick={() => removeScene(scene.id)}
                      aria-label="सीन हटाएँ"
                      className="p-1.5 rounded text-[#94A3B8] hover:text-[#F87171] disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {selectedScene && (
          <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-[#EF4444]" />
              <h3 className="font-display text-base font-semibold text-white">
                चुने हुए सीन की सेटिंग्स
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#94A3B8] mb-1.5">स्क्रीन पर बड़ी हेडिंग</label>
                <input
                  type="text"
                  value={selectedScene.headline}
                  onChange={(e) => updateScene(selectedScene.id, { headline: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm font-medium text-white focus:border-[#EF4444] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs text-[#94A3B8] mb-1.5">नीचे का कैप्शन / सबटाइटल</label>
                <textarea
                  rows={2}
                  value={selectedScene.caption}
                  onChange={(e) => updateScene(selectedScene.id, { caption: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white focus:border-[#EF4444] focus:outline-none resize-none"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-[#94A3B8] mb-1.5">
                  <span>सीन की अवधि</span>
                  <span className="font-mono tabular-nums text-white">{selectedScene.durationSec} सेकंड</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={8}
                  step={1}
                  value={selectedScene.durationSec}
                  onChange={(e) => updateScene(selectedScene.id, { durationSec: Number(e.target.value) })}
                  className="w-full accent-[#EF4444]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1.5">एनिमेशन स्टाइल</label>
                <select
                  value={selectedScene.motionStyle}
                  onChange={(e) =>
                    updateScene(selectedScene.id, { motionStyle: e.target.value as MotionStyle })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
                >
                  <option value="kinetic">स्लाइड टेक्स्ट एनिमेशन</option>
                  <option value="spotlight">स्टूडियो स्पॉटलाइट स्वीप</option>
                  <option value="grid">ब्रॉडकास्ट ग्रिड मोशन</option>
                  <option value="pulse">रंगीन पल्स ग्लो</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs text-[#94A3B8] mb-2">स्टूडियो बैकग्राउंड</label>
                <div className="grid grid-cols-3 gap-2">
                  {STUDIO_BACKDROPS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() =>
                        updateScene(selectedScene.id, { bgPresetId: bg.id, customImageUrl: undefined })
                      }
                      className={`h-11 rounded-md border overflow-hidden relative text-[10px] font-medium text-white flex items-end p-1.5 cursor-pointer ${
                        selectedScene.bgPresetId === bg.id && !selectedScene.customImageUrl
                          ? "border-[#EF4444]"
                          : "border-white/[0.1] hover:border-white/[0.25]"
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${bg.gradient[0]}, ${bg.gradient[1]})`,
                      }}
                    >
                      {bg.src && (
                        <img
                          src={bg.src}
                          alt={bg.label}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover opacity-55"
                        />
                      )}
                      <span className="relative z-10 truncate">{bg.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-2">हाइलाइट रंग</label>
                  <div className="flex items-center gap-2.5">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`रंग चुनें ${hex}`}
                        onClick={() => updateScene(selectedScene.id, { accentColor: hex })}
                        className={`w-7 h-7 rounded-md border-2 transition-transform cursor-pointer ${
                          selectedScene.accentColor === hex
                            ? "border-white scale-110"
                            : "border-transparent"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-2">अपनी फोटो लगाएँ</label>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] hover:border-white/[0.24] text-xs text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#EF4444]" />
                    <span>{selectedScene.customImageUrl ? "फोटो बदलें" : "बैकग्राउंड फोटो अपलोड करें"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
