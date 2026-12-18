import React, { useEffect, useRef, useState } from "react";
import { Download, Monitor, Smartphone, Upload } from "lucide-react";
import { STUDIO_BACKDROPS, ThumbnailConfig } from "../types/studio";

interface ThumbnailStudioViewProps {
  config: ThumbnailConfig;
  channelName: string;
  onChange: (next: ThumbnailConfig) => void;
}

const ACCENTS = ["#EF4444", "#F59E0B", "#10B981", "#38BDF8", "#FFFFFF"];

export const ThumbnailStudioView: React.FC<ThumbnailStudioViewProps> = ({
  config,
  channelName,
  onChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [feedMode, setFeedMode] = useState<"mobile" | "desktop">("desktop");
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);

  const selectedBackdrop =
    STUDIO_BACKDROPS.find((b) => b.id === config.backdropId) || STUDIO_BACKDROPS[0];
  const activeImgSrc = config.customImageUrl || selectedBackdrop.src;

  useEffect(() => {
    if (!activeImgSrc) {
      setLoadedImage(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = activeImgSrc;
    img.onload = () => setLoadedImage(img);
    img.onerror = () => setLoadedImage(null);
  }, [activeImgSrc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 1280;
    const h = 720;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, selectedBackdrop.gradient[0]);
    grad.addColorStop(0.55, selectedBackdrop.gradient[1]);
    grad.addColorStop(1, selectedBackdrop.gradient[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (loadedImage && loadedImage.naturalWidth > 0) {
      const imgAspect = loadedImage.naturalWidth / loadedImage.naturalHeight;
      const canvasAspect = w / h;
      let drawW = w;
      let drawH = h;
      if (imgAspect > canvasAspect) {
        drawW = h * imgAspect;
      } else {
        drawH = w / imgAspect;
      }
      ctx.drawImage(loadedImage, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
    }

    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.12, w * 0.5, h * 0.5, w * 0.72);
    vig.addColorStop(0, `rgba(11,13,17,${Math.max(0.12, config.vignette * 0.35)})`);
    vig.addColorStop(1, `rgba(7,9,13,${Math.min(0.92, config.vignette * 0.95)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    if (config.layout === "split") {
      const side = ctx.createLinearGradient(0, 0, w * 0.72, 0);
      side.addColorStop(0, "rgba(8,10,14,0.92)");
      side.addColorStop(0.7, "rgba(8,10,14,0.58)");
      side.addColorStop(1, "rgba(8,10,14,0)");
      ctx.fillStyle = side;
      ctx.fillRect(0, 0, w, h);
    } else if (config.layout === "bottom") {
      const bottomScrim = ctx.createLinearGradient(0, h * 0.35, 0, h);
      bottomScrim.addColorStop(0, "rgba(8,10,14,0)");
      bottomScrim.addColorStop(1, "rgba(8,10,14,0.94)");
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, 0, w, h);
    } else if (config.layout === "versus") {
      ctx.fillStyle = "rgba(8,10,14,0.68)";
      ctx.fillRect(0, 0, w / 2, h);
      ctx.strokeStyle = config.accentColor;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(w * 0.52, 0);
      ctx.lineTo(w * 0.48, h);
      ctx.stroke();
    }

    const words = (config.headline || "5 फ्री AI टूल्स").trim().toUpperCase().split(/\s+/);
    const lines: string[] = [];
    if (words.length <= 2) {
      lines.push(words.join(" "));
    } else {
      const mid = Math.ceil(words.length / 2);
      lines.push(words.slice(0, mid).join(" "));
      lines.push(words.slice(mid).join(" "));
    }

    const fontPx = config.fontSize;
    ctx.font = `800 ${fontPx}px "Bricolage Grotesque", "Noto Sans Devanagari", system-ui, sans-serif`;
    ctx.textBaseline = "middle";

    let x = 84;
    let y = h * 0.46;
    if (config.layout === "center") {
      ctx.textAlign = "center";
      x = w / 2;
      y = h * 0.48;
    } else if (config.layout === "bottom") {
      ctx.textAlign = "left";
      x = 76;
      y = h * 0.68;
    } else {
      ctx.textAlign = "left";
      x = 76;
      y = h * 0.45;
    }

    if (config.callout.trim()) {
      ctx.save();
      ctx.font = `700 28px "JetBrains Mono", "Noto Sans Devanagari", monospace`;
      const calloutText = config.callout.trim().toUpperCase();
      const metrics = ctx.measureText(calloutText);
      const boxW = metrics.width + 36;
      const boxH = 48;
      const boxX = config.layout === "center" ? x - boxW / 2 : x;
      const boxY = y - fontPx * 0.9 - 58;

      ctx.fillStyle = config.accentColor;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.fillStyle = config.accentColor === "#FFFFFF" ? "#0B0D11" : "#FFFFFF";
      ctx.textAlign = "left";
      ctx.fillText(calloutText, boxX + 18, boxY + boxH / 2 + 1);
      ctx.restore();
    }

    ctx.save();
    ctx.font = `800 ${fontPx}px "Bricolage Grotesque", "Noto Sans Devanagari", system-ui, sans-serif`;
    ctx.textAlign = config.layout === "center" ? "center" : "left";
    ctx.lineJoin = "round";
    ctx.lineWidth = 14;
    ctx.strokeStyle = "rgba(8,10,14,0.88)";
    ctx.shadowColor = "rgba(0,0,0,0.72)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;

    const lineGap = fontPx * 1.12;
    const startY = y - ((lines.length - 1) * lineGap) / 2;
    lines.forEach((line, idx) => {
      const ly = startY + idx * lineGap;
      ctx.strokeText(line, x, ly);
      ctx.fillStyle = idx === 1 ? config.accentColor : config.textColor;
      ctx.fillText(line, x, ly);
    });
    ctx.restore();

    if (config.subline.trim()) {
      ctx.save();
      ctx.font = `600 34px "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif`;
      ctx.textAlign = config.layout === "center" ? "center" : "left";
      ctx.fillStyle = "#E2E8F0";
      ctx.shadowColor = "rgba(0,0,0,0.8)";
      ctx.shadowBlur = 12;
      const subY = startY + lines.length * lineGap + 18;
      ctx.fillText(config.subline.trim().toUpperCase(), x, subY);
      ctx.restore();
    }

    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    try {
      setPreviewUrl(canvas.toDataURL("image/png"));
    } catch {
      // अनदेखा करें
    }
  }, [config, loadedImage, selectedBackdrop]);

  const handleUploadBackdrop = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onChange({ ...config, customImageUrl: url });
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `creatorbot-thumbnail-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* बायाँ कैनवास और YouTube फ़ीड टेस्ट */}
      <div className="xl:col-span-7 space-y-6">
        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                1280 × 720 थंबनेल कैनवास
              </h2>
              <p className="text-xs text-[#94A3B8]">
                YouTube स्टूडियो के लिए साफ़ हाई-कंट्रास्ट PNG डाउनलोड
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportPng}
              className="px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG डाउनलोड करें</span>
            </button>
          </div>

          <div className="rounded-lg overflow-hidden border border-white/[0.1] bg-black">
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              className="w-full h-auto block aspect-video"
            />
          </div>
        </div>

        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                YouTube फ़ीड में कैसा दिखेगा
              </h3>
              <p className="text-xs text-[#94A3B8]">
                जाँचें कि छोटे मोबाइल और डेस्कटॉप स्क्रीन पर टेक्स्ट साफ़ पढ़ा जा रहा है या नहीं
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0D11] border border-white/[0.07]">
              <button
                type="button"
                onClick={() => setFeedMode("desktop")}
                className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer ${
                  feedMode === "desktop" ? "bg-[#191D26] text-white" : "text-[#94A3B8]"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>डेस्कटॉप</span>
              </button>
              <button
                type="button"
                onClick={() => setFeedMode("mobile")}
                className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer ${
                  feedMode === "mobile" ? "bg-[#191D26] text-white" : "text-[#94A3B8]"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>मोबाइल</span>
              </button>
            </div>
          </div>

          <div className={feedMode === "mobile" ? "max-w-[300px]" : "max-w-[360px]"}>
            <div className="relative rounded-lg overflow-hidden bg-black aspect-video border border-white/[0.08]">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="YouTube फ़ीड थंबनेल प्रीव्यू"
                  className="w-full h-full object-cover"
                />
              )}
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 font-mono text-[11px] tabular-nums text-white">
                08:42
              </span>
            </div>
            <div className="mt-3 flex gap-3">
              <div className="w-9 h-9 rounded-full bg-[#EF4444] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                {channelName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-white line-clamp-2 leading-snug">
                  {config.previewTitle}
                </p>
                <p className="text-xs text-[#94A3B8]">
                  {channelName} · 14K व्यूज़ · 2 घंटे पहले
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* दायाँ डिज़ाइन कंट्रोल पैनल */}
      <div className="xl:col-span-5 rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-5">
        <h3 className="font-display text-base font-semibold text-white">
          थंबनेल टेक्स्ट और बैकग्राउंड
        </h3>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">
              मुख्य बड़ी हेडिंग (2 से 4 दमदार शब्द)
            </label>
            <input
              type="text"
              value={config.headline}
              onChange={(e) => onChange({ ...config, headline: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm font-semibold text-white focus:border-[#EF4444] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">रंगीन कॉलआउट टैग</label>
              <input
                type="text"
                value={config.callout}
                onChange={(e) => onChange({ ...config, callout: e.target.value })}
                placeholder="2026 अपडेट"
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">नीचे की सब-लाइन</label>
              <input
                type="text"
                value={config.subline}
                onChange={(e) => onChange({ ...config, subline: e.target.value })}
                placeholder="बिना वॉटरमार्क"
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">फ़ीड प्रीव्यू टाइटल</label>
            <input
              type="text"
              value={config.previewTitle}
              onChange={(e) => onChange({ ...config, previewTitle: e.target.value })}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">लेआउट डिज़ाइन</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "split", label: "बायाँ स्प्लिट" },
                  { id: "center", label: "सेंटर फोकस" },
                  { id: "bottom", label: "नीचे की पट्टी" },
                  { id: "versus", label: "VS तुलना" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChange({ ...config, layout: item.id })}
                  className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    config.layout === item.id
                      ? "bg-[#191D26] border-[#EF4444] text-white"
                      : "bg-[#0B0D11] border-white/[0.08] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs text-[#94A3B8] mb-1.5">
                <span>टेक्स्ट साइज</span>
                <span className="font-mono tabular-nums text-white">{config.fontSize}px</span>
              </div>
              <input
                type="range"
                min={76}
                max={142}
                value={config.fontSize}
                onChange={(e) => onChange({ ...config, fontSize: Number(e.target.value) })}
                className="w-full accent-[#EF4444]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8] mb-1.5">
                <span>डार्क शैडो</span>
                <span className="font-mono tabular-nums text-white">
                  {Math.round(config.vignette * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={0.95}
                step={0.05}
                value={config.vignette}
                onChange={(e) => onChange({ ...config, vignette: Number(e.target.value) })}
                className="w-full accent-[#EF4444]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-2">हाइलाइट रंग</label>
            <div className="flex items-center gap-2.5">
              {ACCENTS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`हाइलाइट रंग ${hex}`}
                  onClick={() => onChange({ ...config, accentColor: hex })}
                  className={`w-7 h-7 rounded-md border-2 cursor-pointer ${
                    config.accentColor === hex ? "border-white scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-2">बैकग्राउंड चुनें</label>
            <div className="grid grid-cols-3 gap-2">
              {STUDIO_BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() =>
                    onChange({ ...config, backdropId: bg.id, customImageUrl: undefined })
                  }
                  className={`h-14 rounded-md border overflow-hidden relative text-[10px] font-medium text-white flex items-end p-1.5 cursor-pointer ${
                    config.backdropId === bg.id && !config.customImageUrl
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
                      className="absolute inset-0 w-full h-full object-cover opacity-65"
                    />
                  )}
                  <span className="relative z-10 truncate">{bg.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] hover:border-white/[0.25] text-xs font-medium text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>{config.customImageUrl ? "अपनी फोटो बदलें" : "अपनी फोटो अपलोड करें"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadBackdrop}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
