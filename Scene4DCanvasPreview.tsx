import React, { useEffect, useRef, useState } from "react";
import {
  CloudFog,
  CloudRain,
  Download,
  Flame,
  Move3d,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Subtitles,
  Vibrate,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  FaceLockProfile,
  Scene4DFxState,
  Scene4DItem,
  STUDIO_BACKDROPS,
  StudioSettings,
} from "../types/studio";
import {
  formatVoiceOptionLabel,
  sortVoicesForSelector,
  speakWithStudioVoice,
} from "../utils/hindiVoice";

interface Scene4DCanvasPreviewProps {
  scenes: Scene4DItem[];
  activeSceneIndex: number;
  faceLock: FaceLockProfile;
  fx: Scene4DFxState;
  settings: StudioSettings;
  onChangeVoiceName: (voiceName: string) => void;
  onToggleFx: (key: keyof Scene4DFxState) => void;
  onSelectSceneIndex: (index: number) => void;
  onVideoRendered?: (blobUrl: string, filename: string) => void;
}

interface RainDrop {
  x: number;
  y: number;
  z: number; // 0.3 (far) to 1.0 (near)
  len: number;
  speed: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hue: number;
}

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

export const Scene4DCanvasPreview: React.FC<Scene4DCanvasPreviewProps> = ({
  scenes,
  activeSceneIndex,
  faceLock,
  fx,
  settings,
  onChangeVoiceName,
  onToggleFx,
  onSelectSceneIndex,
  onVideoRendered,
}) => {
  const [aspect, setAspect] = useState<"9:16" | "16:9">(settings.defaultAspect);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [currentTime, setCurrentTime] = useState(activeSceneIndex * 20);
  const [gyroActive, setGyroActive] = useState(false);
  const [gyroPromptNeeded, setGyroPromptNeeded] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapperRef = useRef<HTMLDivElement | null>(null);
  const currentTimeRef = useRef<number>(activeSceneIndex * 20);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});
  const targetTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const smoothTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const lastSpokenSceneRef = useRef<number>(-1);
  const rainPoolRef = useRef<RainDrop[]>([]);
  const sparkPoolRef = useRef<SparkParticle[]>([]);

  const totalDuration = Math.max(20, scenes.length * 20);

  // Sync playhead when user clicks a different 20s scene card while paused
  useEffect(() => {
    if (!isPlaying && !isExporting) {
      const nextT = activeSceneIndex * 20;
      currentTimeRef.current = nextT;
      setCurrentTime(nextT);
    }
  }, [activeSceneIndex, isPlaying, isExporting]);

  // Initialize particle pools
  useEffect(() => {
    if (rainPoolRef.current.length === 0) {
      rainPoolRef.current = Array.from({ length: 110 }, () => ({
        x: Math.random(),
        y: Math.random(),
        z: 0.35 + Math.random() * 0.65,
        len: 16 + Math.random() * 28,
        speed: 0.85 + Math.random() * 1.15,
      }));
    }
    if (sparkPoolRef.current.length === 0) {
      sparkPoolRef.current = Array.from({ length: 55 }, () => ({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.08,
        vy: -(0.14 + Math.random() * 0.24),
        size: 1.8 + Math.random() * 3.8,
        life: Math.random(),
        maxLife: 0.6 + Math.random() * 0.8,
        hue: 16 + Math.random() * 26,
      }));
    }
  }, []);

  // Preload backdrops & Face Lock image
  useEffect(() => {
    const urls = new Set<string>();
    STUDIO_BACKDROPS.forEach((b) => {
      if (b.src) urls.add(b.src);
    });
    if (faceLock.referenceImageUrl) urls.add(faceLock.referenceImageUrl);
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
  }, [scenes, faceLock.referenceImageUrl]);

  // Detect iOS DeviceOrientation permission requirement & bind passive gyro listener
  useEffect(() => {
    const devOri = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
      if (typeof devOri?.requestPermission === "function") {
        setGyroPromptNeeded(true);
      } else {
        const onOrientation = (e: DeviceOrientationEvent) => {
          if (e.gamma === null || e.beta === null) return;
          const nx = Math.max(-1, Math.min(1, e.gamma / 28));
          const ny = Math.max(-1, Math.min(1, (e.beta - 35) / 28));
          targetTiltRef.current = { x: nx, y: ny };
          setGyroActive(true);
        };
        window.addEventListener("deviceorientation", onOrientation, true);
        return () => window.removeEventListener("deviceorientation", onOrientation, true);
      }
    }
  }, []);

  const requestMobileGyro = async () => {
    const devOri = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof devOri?.requestPermission !== "function") return;
    try {
      const res = await devOri.requestPermission();
      if (res === "granted") {
        setGyroPromptNeeded(false);
        setGyroActive(true);
        window.addEventListener(
          "deviceorientation",
          (e: DeviceOrientationEvent) => {
            if (e.gamma === null || e.beta === null) return;
            targetTiltRef.current = {
              x: Math.max(-1, Math.min(1, e.gamma / 28)),
              y: Math.max(-1, Math.min(1, (e.beta - 35) / 28)),
            };
          },
          true
        );
      }
    } catch {
      // अनदेखा करें
    }
  };

  const stopVoiceover = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    lastSpokenSceneRef.current = -1;
  };

  const speakSceneHindi = (scene: Scene4DItem, idx: number) => {
    if (!voiceEnabled) return;
    if (lastSpokenSceneRef.current === idx) return;
    lastSpokenSceneRef.current = idx;

    speakWithStudioVoice({
      text: scene.hindiVoiceover || scene.storyBeatHi,
      settings,
      language: "Hindi",
    });
  };

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      stopVoiceover();
    };
  }, []);

  const renderFrame = (timeSec: number, dtSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas || scenes.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const sceneIdx = Math.min(scenes.length - 1, Math.max(0, Math.floor(timeSec / 20)));
    const scene = scenes[sceneIdx];
    const localTime = Math.max(0, Math.min(20, timeSec - sceneIdx * 20));
    const isPart2 = localTime >= 10;

    // Smooth parallax interpolation
    const autoDriftX = isDraggingRef.current || gyroActive ? 0 : Math.sin(timeSec * 0.75) * 0.35;
    const autoDriftY = isDraggingRef.current || gyroActive ? 0 : Math.cos(timeSec * 0.55) * 0.22;
    const goalX = targetTiltRef.current.x + autoDriftX;
    const goalY = targetTiltRef.current.y + autoDriftY;
    smoothTiltRef.current.x += (goalX - smoothTiltRef.current.x) * 0.12;
    smoothTiltRef.current.y += (goalY - smoothTiltRef.current.y) * 0.12;

    const px = smoothTiltRef.current.x;
    const py = smoothTiltRef.current.y;

    // Camera Shake offset (Layer FX)
    const shakeX = fx.shake ? (Math.sin(timeSec * 41) + Math.cos(timeSec * 27)) * 5.5 : 0;
    const shakeY = fx.shake ? (Math.cos(timeSec * 37) + Math.sin(timeSec * 19)) * 4.5 : 0;

    // 1. Far Background Layer
    const backdrop = STUDIO_BACKDROPS.find((b) => b.id === scene.backdropId) || STUDIO_BACKDROPS[1];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, backdrop.gradient[0]);
    grad.addColorStop(0.55, backdrop.gradient[1]);
    grad.addColorStop(1, backdrop.gradient[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const bgImg = backdrop.src ? imageCacheRef.current[backdrop.src] : undefined;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const zoom = 1.18 + (localTime / 20) * 0.08;
      const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
      const canvasAspect = w / h;
      let drawW = w * zoom;
      let drawH = h * zoom;
      if (imgAspect > canvasAspect) {
        drawW = drawH * imgAspect;
      } else {
        drawH = drawW / imgAspect;
      }
      const dx = (w - drawW) / 2 - px * 28 + shakeX * 0.6;
      const dy = (h - drawH) / 2 - py * 24 + shakeY * 0.6;
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.drawImage(bgImg, dx, dy, drawW, drawH);
      ctx.restore();
    }

    // 3D Perspective Depth Floor Grid
    ctx.save();
    ctx.strokeStyle = `${scene.accentColor}26`;
    ctx.lineWidth = 1.2;
    const horizonY = h * 0.62 - py * 14;
    const vanishX = w * 0.5 - px * 42;
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * 22, horizonY);
      ctx.lineTo(vanishX + i * (w * 0.24), h + 20);
      ctx.stroke();
    }
    for (let r = 0; r < 7; r++) {
      const t = ((r / 7) + (timeSec * 0.14) % (1 / 7));
      const y = horizonY + Math.pow(t, 1.8) * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Volumetric Fog Overlay
    if (fx.fog) {
      ctx.save();
      const fogDrift = Math.sin(timeSec * 0.45) * 45;
      const fogGrad = ctx.createRadialGradient(
        w * 0.5 + fogDrift - px * 16,
        h * 0.72,
        w * 0.05,
        w * 0.5 + fogDrift - px * 16,
        h * 0.72,
        w * 0.78
      );
      fogGrad.addColorStop(0, "rgba(203, 213, 225, 0.22)");
      fogGrad.addColorStop(0.5, "rgba(148, 163, 184, 0.10)");
      fogGrad.addColorStop(1, "rgba(11, 13, 17, 0)");
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 3. Mid-ground Locked Character / Face Lock Subject Plane
    const subjX = w * 0.5 + px * 16 + shakeX;
    const subjY = (aspect === "9:16" ? h * 0.41 : h * 0.44) + py * 14 + shakeY;
    const subjR = aspect === "9:16" ? w * 0.25 : h * 0.24;

    const charImgUrl = scene.customImageUrl || faceLock.referenceImageUrl;
    const charImg = charImgUrl ? imageCacheRef.current[charImgUrl] : undefined;

    ctx.save();
    // Rim Aura
    const aura = ctx.createRadialGradient(subjX, subjY, subjR * 0.4, subjX, subjY, subjR * 1.45);
    aura.addColorStop(0, `${scene.accentColor}48`);
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(subjX, subjY, subjR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // 3D Depth Card Frame around Locked Subject
    ctx.shadowColor = "rgba(0,0,0,0.72)";
    ctx.shadowBlur = 32;
    ctx.beginPath();
    ctx.arc(subjX, subjY, subjR, 0, Math.PI * 2);
    ctx.fillStyle = "#13161C";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = scene.accentColor;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(subjX, subjY, subjR - 3, 0, Math.PI * 2);
    ctx.clip();

    if (charImg && charImg.complete && charImg.naturalWidth > 0) {
      const cScale = 1.05 + Math.sin(timeSec * 1.2) * 0.025;
      const imgRatio = charImg.naturalWidth / charImg.naturalHeight;
      const box = subjR * 2 * cScale;
      const dw = imgRatio > 1 ? box * imgRatio : box;
      const dh = imgRatio > 1 ? box : box / imgRatio;
      ctx.drawImage(charImg, subjX - dw / 2, subjY - dh / 2, dw, dh);
    } else {
      // Stylized 3D Character Avatar Silhouette with Face Lock Label
      const avatarGrad = ctx.createLinearGradient(
        subjX - subjR,
        subjY - subjR,
        subjX + subjR,
        subjY + subjR
      );
      avatarGrad.addColorStop(0, "#1E293B");
      avatarGrad.addColorStop(1, "#0B0D11");
      ctx.fillStyle = avatarGrad;
      ctx.fillRect(subjX - subjR, subjY - subjR, subjR * 2, subjR * 2);

      // Shoulders + Head Silhouette
      ctx.fillStyle = `${scene.accentColor}44`;
      ctx.beginPath();
      ctx.arc(subjX, subjY - subjR * 0.16, subjR * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(subjX, subjY + subjR * 0.56, subjR * 0.56, subjR * 0.36, 0, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = "#F8FAFC";
      ctx.font = `700 ${Math.round(subjR * 0.22)}px "Bricolage Grotesque", "Noto Sans Devanagari", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(faceLock.characterName.slice(0, 16), subjX, subjY + subjR * 0.25);
    }
    ctx.restore();
    ctx.restore();

    // 4. Anamorphic Lens Flare Overlay
    if (fx.flare) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const flareX = w * 0.22 + px * 55 + Math.sin(timeSec * 0.8) * 35;
      const flareY = h * 0.24 + py * 32;
      const flare = ctx.createRadialGradient(flareX, flareY, 2, flareX, flareY, w * 0.42);
      flare.addColorStop(0, "rgba(255, 232, 198, 0.55)");
      flare.addColorStop(0.18, `${scene.accentColor}38`);
      flare.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);

      // Anamorphic horizontal streak
      const streak = ctx.createLinearGradient(0, flareY, w, flareY);
      streak.addColorStop(0, "rgba(255,255,255,0)");
      streak.addColorStop(0.5, "rgba(248, 113, 113, 0.28)");
      streak.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = streak;
      ctx.fillRect(0, flareY - 3, w, 6);
      ctx.restore();
    }

    // 5. Foreground Rain FX
    if (fx.rain) {
      ctx.save();
      const wind = px * 0.24 + 0.1;
      for (const drop of rainPoolRef.current) {
        drop.y += drop.speed * drop.z * dtSec * 1.45;
        drop.x += wind * drop.z * dtSec;
        if (drop.y > 1.05) {
          drop.y = -0.05;
          drop.x = Math.random();
        }
        if (drop.x > 1.05) drop.x = -0.05;
        if (drop.x < -0.05) drop.x = 1.05;

        const rx = drop.x * w + px * 22 * drop.z;
        const ry = drop.y * h + py * 14 * drop.z;
        ctx.strokeStyle = `rgba(203, 213, 225, ${0.18 + drop.z * 0.34})`;
        ctx.lineWidth = 0.8 + drop.z * 1.4;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + wind * 28 * drop.z, ry + drop.len * drop.z);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Foreground Fire Sparks FX
    if (fx.sparks) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const sp of sparkPoolRef.current) {
        sp.life += dtSec;
        sp.x += (sp.vx + px * 0.08) * dtSec;
        sp.y += sp.vy * dtSec;
        if (sp.life >= sp.maxLife || sp.y < -0.05) {
          sp.x = Math.random();
          sp.y = 0.82 + Math.random() * 0.22;
          sp.life = 0;
          sp.maxLife = 0.7 + Math.random() * 0.9;
        }
        const alpha = Math.sin((sp.life / sp.maxLife) * Math.PI);
        const sx = sp.x * w + px * 26;
        const sy = sp.y * h + py * 18;
        ctx.fillStyle = `hsla(${sp.hue}, 96%, 62%, ${alpha * 0.88})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Contrast Scrim for HUD & 3D Subtitles
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, "rgba(11,13,17,0.52)");
    scrim.addColorStop(0.5, "rgba(11,13,17,0.06)");
    scrim.addColorStop(1, "rgba(11,13,17,0.82)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    // Top HUD Metadata (Scene & Face Lock indicator)
    const padX = aspect === "9:16" ? 42 : 56;
    const padTop = aspect === "9:16" ? 46 : 38;
    ctx.save();
    ctx.font = `600 ${aspect === "9:16" ? 17 : 15}px "JetBrains Mono", monospace`;
    ctx.fillStyle = "rgba(248, 250, 252, 0.86)";
    ctx.textAlign = "left";
    ctx.fillText(
      `सीन 0${sceneIdx + 1} · ${isPart2 ? "PART 2 (10-20s)" : "PART 1 (0-10s)"}`,
      padX,
      padTop
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#FCA5A5";
    ctx.fillText(`FACE LOCK: ${faceLock.style3D.toUpperCase()}`, w - padX, padTop);
    ctx.restore();

    // 7. Foreground 3D Perspective Subtitles
    if (fx.subtitles3d) {
      const activeSub =
        scene.subtitles.find((s) => localTime >= s.startSec && localTime <= s.endSec) ||
        scene.subtitles[0];
      if (activeSub && activeSub.text) {
        const subSize = aspect === "9:16" ? 36 : 34;
        const subX = w * 0.5 + px * 32 + shakeX * 1.15;
        const subY = (aspect === "9:16" ? h * 0.77 : h * 0.80) + py * 24 + shakeY * 1.15;

        ctx.save();
        ctx.font = `700 ${subSize}px "Noto Sans Devanagari", "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const lines = wrapCanvasText(ctx, activeSub.text, w - padX * 2);
        const lineH = subSize * 1.35;

        lines.forEach((line, idx) => {
          const ly = subY + (idx - (lines.length - 1) / 2) * lineH;
          // 3D depth extrusion layers
          ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
          ctx.fillText(line, subX + 4, ly + 5);
          ctx.fillStyle = scene.accentColor;
          ctx.fillText(line, subX + 2, ly + 2);
          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(line, subX, ly);
        });
        ctx.restore();
      }
    }

    // Bottom Timeline Bar
    const overallProgress = Math.min(1, timeSec / totalDuration);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(0, h - 7, w, 7);
    ctx.fillStyle = scene.accentColor;
    ctx.fillRect(0, h - 7, w * overallProgress, 7);
  };

  // Continuous live animation loop so 4D FX & parallax stay alive
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let lastUiSync = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      if (isPlaying && !isExporting) {
        let nextTime = currentTimeRef.current + dt;
        if (nextTime >= totalDuration) {
          nextTime = 0;
          currentTimeRef.current = 0;
          setCurrentTime(0);
          setIsPlaying(false);
          stopVoiceover();
        } else {
          currentTimeRef.current = nextTime;
          if (now - lastUiSync > 90) {
            lastUiSync = now;
            setCurrentTime(nextTime);
          }
        }

        const playingIdx = Math.min(scenes.length - 1, Math.floor(nextTime / 20));
        if (playingIdx !== activeSceneIndex) {
          onSelectSceneIndex(playingIdx);
        }
        speakSceneHindi(scenes[playingIdx], playingIdx);
      }

      renderFrame(currentTimeRef.current, dt);

      if (tiltWrapperRef.current) {
        const tx = smoothTiltRef.current.x;
        const ty = smoothTiltRef.current.y;
        tiltWrapperRef.current.style.transform = `rotateY(${(tx * 7).toFixed(2)}deg) rotateX(${(-ty * 6).toFixed(2)}deg)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, isExporting, scenes, fx, faceLock, aspect, totalDuration, voiceEnabled, activeSceneIndex]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    targetTiltRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    };
  };

  const handleExport4DVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setExportStatus("इस ब्राउज़र में वीडियो रिकॉर्डिंग उपलब्ध नहीं है। कृपया Chrome या Edge का उपयोग करें।");
      return;
    }

    setIsPlaying(false);
    stopVoiceover();
    setIsExporting(true);
    setExportProgress(0);
    setExportStatus("4D डेप्थ वीडियो रेंडर हो रहा है...");

    const stream = canvas.captureStream(30);
    const mimeCandidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType, videoBitsPerSecond: 4500000 } : undefined
    );

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const filename = `creatorbot-4d-${totalDuration}s-${Date.now()}.webm`;
      if (onVideoRendered) onVideoRendered(url, filename);

      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();

      setIsExporting(false);
      setExportProgress(100);
      setExportStatus(`4D वीडियो तैयार: ${filename}`);
    };

    recorder.start(250);
    const startMs = performance.now();
    let lastMs = startMs;

    const recordLoop = (now: number) => {
      const elapsed = (now - startMs) / 1000;
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      if (elapsed >= totalDuration) {
        renderFrame(totalDuration, dt);
        setExportProgress(100);
        recorder.stop();
        return;
      }
      setCurrentTime(elapsed);
      setExportProgress(Math.round((elapsed / totalDuration) * 100));
      renderFrame(elapsed, dt);
      requestAnimationFrame(recordLoop);
    };

    requestAnimationFrame(recordLoop);
  };

  const canvasWidth = aspect === "9:16" ? 720 : 1280;
  const canvasHeight = aspect === "9:16" ? 1280 : 720;

  const fxButtons: Array<{
    key: keyof Scene4DFxState;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "rain", label: "बारिश (Rain)", icon: CloudRain },
    { key: "sparks", label: "चिंगारियाँ (Sparks)", icon: Flame },
    { key: "fog", label: "कोहरा (Fog)", icon: CloudFog },
    { key: "flare", label: "लेंस फ़्लेयर (Flare)", icon: Sparkles },
    { key: "shake", label: "कैमरा शेक (Shake)", icon: Vibrate },
    { key: "subtitles3d", label: "3D सबटाइटल", icon: Subtitles },
  ];

  return (
    <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Move3d className="w-4 h-4 text-[#EF4444]" />
            <h3 className="font-display text-base font-semibold text-white">
              4D लाइव डेप्थ प्रीव्यू और FX
            </h3>
          </div>
          <p className="text-xs font-mono text-[#94A3B8] tabular-nums mt-0.5">
            {currentTime.toFixed(1)}s / {totalDuration}s · {aspect} · माउस/मोबाइल से घुमाएँ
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

      {/* Interactive 3D Parallax Stage */}
      <div
        ref={stageContainerRef}
        onPointerDown={() => {
          isDraggingRef.current = true;
        }}
        onPointerUp={() => {
          isDraggingRef.current = false;
        }}
        onPointerLeave={() => {
          isDraggingRef.current = false;
          targetTiltRef.current = { x: 0, y: 0 };
        }}
        onPointerMove={handlePointerMove}
        className="rounded-xl bg-[#090B0E] border border-white/[0.08] p-4 flex items-center justify-center overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing"
        style={{ perspective: "1100px" }}
      >
        <div
          ref={tiltWrapperRef}
          className="transition-transform duration-75 ease-out will-change-transform"
        >
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            className={`rounded-lg bg-black shadow-2xl ${
              aspect === "9:16"
                ? "w-full max-w-[270px] aspect-[9/16]"
                : "w-full aspect-video"
            }`}
          />
        </div>
      </div>

      {gyroPromptNeeded && (
        <button
          type="button"
          onClick={requestMobileGyro}
          className="w-full py-2 px-3 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-[#CBD5E1] hover:text-white flex items-center justify-center gap-2 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#EF4444]" />
          <span>मोबाइल टिल्ट 3D पैरेलैक्स चालू करें</span>
        </button>
      )}

      {/* Timeline + Voiceover Controls */}
      <div className="space-y-3">
        <input
          type="range"
          min={0}
          max={totalDuration}
          step={0.1}
          value={currentTime}
          disabled={isExporting}
          onChange={(e) => {
            setIsPlaying(false);
            stopVoiceover();
            const val = Number(e.target.value);
            currentTimeRef.current = val;
            setCurrentTime(val);
            onSelectSceneIndex(Math.min(scenes.length - 1, Math.floor(val / 20)));
          }}
          aria-label="4D सीन टाइमलाइन"
          className="w-full accent-[#EF4444]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => {
                if (isPlaying) {
                  setIsPlaying(false);
                  stopVoiceover();
                } else {
                  if (currentTimeRef.current >= totalDuration - 0.2) {
                    currentTimeRef.current = 0;
                    setCurrentTime(0);
                  }
                  lastSpokenSceneRef.current = -1;
                  setIsPlaying(true);
                }
              }}
              className="px-4 py-2 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? "रोकें" : "4D प्रीव्यू चलाएँ"}</span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => {
                setIsPlaying(false);
                stopVoiceover();
                currentTimeRef.current = 0;
                setCurrentTime(0);
                onSelectSceneIndex(0);
              }}
              aria-label="शुरू से देखें"
              className="p-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (voiceEnabled) stopVoiceover();
                setVoiceEnabled((v) => !v);
              }}
              className="px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {voiceEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#EF4444]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>{voiceEnabled ? "हिंदी वॉइसओवर चालू" : "वॉइसओवर बंद"}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport4DVideo}
            className="px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? `रेंडर ${exportProgress}%` : "4D वीडियो डाउनलोड"}</span>
          </button>
        </div>
      </div>

      {/* आवाज़ चुनें (Voice Selector) — पुरुष हिंदी वॉइसओवर */}
      <div className="pt-4 border-t border-white/[0.07] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="scene4d-voice-selector" className="text-xs font-medium text-[#94A3B8]">
            आवाज़ चुनें (Voice Selector) · गति {settings.speechRate.toFixed(2)}x · पिच {settings.speechPitch.toFixed(2)}
          </label>
          <button
            type="button"
            onClick={() =>
              speakWithStudioVoice({
                text:
                  scenes[activeSceneIndex]?.hindiVoiceover ||
                  "नमस्ते क्रिएटर! यह आपकी गहरी और साफ़ हिंदी पुरुष आवाज़ का टेस्ट है।",
                settings,
                language: "Hindi",
              })
            }
            className="text-xs font-medium text-[#FCA5A5] hover:text-white cursor-pointer whitespace-nowrap"
          >
            आवाज़ टेस्ट करें
          </button>
        </div>
        <select
          id="scene4d-voice-selector"
          value={settings.voiceName}
          onChange={(e) => onChangeVoiceName(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-white focus:border-[#EF4444] focus:outline-none"
        >
          <option value="">ऑटो (गहरी पुरुष हिंदी आवाज़ · Madhur/Hemant/Rishi)</option>
          {sortVoicesForSelector(availableVoices).map((v) => (
            <option key={`${v.name}-${v.lang}`} value={v.name}>
              {formatVoiceOptionLabel(v)}
            </option>
          ))}
        </select>
      </div>

      {/* 4D Live FX Overlay Toggles */}
      <div className="pt-4 border-t border-white/[0.07] space-y-2.5">
        <p className="text-xs font-medium text-[#94A3B8]">
          4D लाइव इफ़ेक्ट्स (बटन दबाकर चालू/बंद करें)
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {fxButtons.map((item) => {
            const Icon = item.icon;
            const active = fx[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onToggleFx(item.key)}
                className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#191D26] border-[#EF4444] text-white"
                    : "bg-[#0B0D11] border-white/[0.07] text-[#94A3B8] hover:text-white"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? "text-[#EF4444]" : "text-[#64748B]"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {exportStatus && (
        <p className="text-xs text-[#CBD5E1] bg-[#0B0D11] border border-white/[0.08] rounded-lg px-3 py-2">
          {exportStatus}
        </p>
      )}
    </div>
  );
};
