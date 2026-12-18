import React, { useEffect, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Clapperboard,
  Copy,
  Image as ImageIcon,
  Loader2,
  Wand2,
} from "lucide-react";
import {
  MemoryVaultData,
  MetadataResult,
  SavedProject,
  StudioLanguage,
  StudioSettings,
  ThumbnailHook,
  VideoScene,
} from "../types/studio";
import { generateMetadataDirect } from "../utils/geminiClient";

interface MetadataGeneratorViewProps {
  settings: StudioSettings;
  memoryVault: MemoryVaultData;
  initialTopic?: string;
  initialFormat?: "short" | "long";
  autoTriggerKey?: number;
  result: MetadataResult | null;
  onResultChange: (res: MetadataResult) => void;
  onSendToVideoMaker: (scenes: VideoScene[]) => void;
  onSendToThumbnail: (hook: ThumbnailHook, title: string) => void;
  onSaveProject: (project: SavedProject) => void;
}

const SAMPLE_TOPICS = [
  "2026 में हर सोलो यूट्यूबर के लिए 5 मुफ्त एआई टूल्स",
  "YouTube Shorts पहले 3 सेकंड में वायरल कैसे करें",
  "₹5,000 से कम में होम स्टूडियो ऑडियो सेटअप",
  "90% फेसलेस चैनल मोनेटाइज़ेशन से पहले क्यों बंद हो जाते हैं",
];

const ACCENT_CYCLE = ["#EF4444", "#F59E0B", "#10B981", "#38BDF8", "#EF4444"];
const BACKDROP_CYCLE = ["crimson-beam", "creator-desk", "stage-spotlight", "obsidian-amber", "slate-cobalt"];
const MOTION_CYCLE: Array<VideoScene["motionStyle"]> = ["kinetic", "spotlight", "grid", "pulse", "kinetic"];

const LANGUAGE_DISPLAY: Record<StudioLanguage, string> = {
  Hindi: "हिंदी",
  Hinglish: "हिंग्लिश",
  English: "इंग्लिश",
};

export const MetadataGeneratorView: React.FC<MetadataGeneratorViewProps> = ({
  settings,
  memoryVault,
  initialTopic,
  initialFormat,
  autoTriggerKey,
  result,
  onResultChange,
  onSendToVideoMaker,
  onSendToThumbnail,
  onSaveProject,
}) => {
  const [topic, setTopic] = useState(initialTopic || result?.topic || "");
  const [language, setLanguage] = useState<StudioLanguage>(result?.language || settings.language);
  const [format, setFormat] = useState<"short" | "long">(initialFormat || result?.format || "short");
  const [tone, setTone] = useState(result?.tone || "उत्साही और तेज़");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const runGeneration = async (
    targetTopic: string,
    targetLang: StudioLanguage,
    targetFormat: "short" | "long",
    targetTone: string
  ) => {
    const clean = targetTopic.trim();
    if (!clean) {
      setError("कृपया पहले वीडियो का विषय लिखें।");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const generated = await generateMetadataDirect({
        topic: clean,
        language: targetLang,
        format: targetFormat,
        tone: targetTone,
        channelName: settings.channelName,
        memoryVault,
      });
      onResultChange(generated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "मेटाडेटा जनरेट नहीं हो सका।");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    }
    if (initialFormat) {
      setFormat(initialFormat);
    }
    if (autoTriggerKey && autoTriggerKey > 0 && initialTopic) {
      runGeneration(initialTopic, settings.language, initialFormat || "short", tone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTriggerKey]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      setError("इस ब्राउज़र में क्लिपबोर्ड कॉपी की अनुमति नहीं है।");
    }
  };

  const handleExportToVideo = () => {
    if (!result) return;
    const scenes: VideoScene[] = result.script.scenes.map((s, idx) => ({
      id: `gen-scene-${Date.now()}-${idx}`,
      headline: s.onScreenText || s.section,
      caption: s.narration.length > 96 ? `${s.narration.slice(0, 93)}...` : s.narration,
      durationSec: 4,
      accentColor: ACCENT_CYCLE[idx % ACCENT_CYCLE.length],
      bgPresetId: BACKDROP_CYCLE[idx % BACKDROP_CYCLE.length],
      motionStyle: MOTION_CYCLE[idx % MOTION_CYCLE.length],
    }));
    onSendToVideoMaker(scenes);
  };

  const handleSaveToLibrary = () => {
    if (!result) return;
    const primaryTitle = result.titles[0]?.title || result.topic;
    const scriptText = result.script.scenes
      .map((s) => `[${s.timecode}] ${s.section}\nदृश्य: ${s.visualCue}\nबोलने की लाइन: ${s.narration}`)
      .join("\n\n");

    const project: SavedProject = {
      id: `proj-${Date.now()}`,
      title: primaryTitle,
      topic: result.topic,
      language: result.language,
      format: result.format,
      status: "Scripted",
      scheduledDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      description: result.description,
      tags: result.tags,
      scriptText,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onSaveProject(project);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const commaTags = result ? result.tags.join(", ") : "";
  const fullScriptCopy = result
    ? result.script.scenes
        .map(
          (s) =>
            `[${s.timecode}] ${s.section}\nस्क्रीन टेक्स्ट: ${s.onScreenText}\nदृश्य: ${s.visualCue}\nस्क्रिप्ट: ${s.narration}`
        )
        .join("\n\n")
    : "";

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runGeneration(topic, language, format, tone);
        }}
        className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 space-y-2">
            <label htmlFor="topic-input" className="block text-sm font-medium text-white">
              वीडियो का विषय या आइडिया लिखें (हिंदी या इंग्लिश)
            </label>
            <input
              id="topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="उदाहरण: 2026 में YouTube Shorts वायरल करने के 5 मुफ्त AI टूल्स"
              className="w-full px-4 py-3 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>तैयार हो रहा है...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>वायरल पैक बनाएँ</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">वीडियो फॉर्मेट</label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0D11] border border-white/[0.07]">
              <button
                type="button"
                onClick={() => setFormat("short")}
                className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  format === "short" ? "bg-[#191D26] text-white" : "text-[#94A3B8] hover:text-white"
                }`}
              >
                60s Short
              </button>
              <button
                type="button"
                onClick={() => setFormat("long")}
                className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  format === "long" ? "bg-[#191D26] text-white" : "text-[#94A3B8] hover:text-white"
                }`}
              >
                लॉन्ग वीडियो
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">आउटपुट भाषा</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as StudioLanguage)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
            >
              <option value="Hindi">हिंदी (देवनागरी)</option>
              <option value="Hinglish">हिंग्लिश (रोमन हिंदी)</option>
              <option value="English">इंग्लिश</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1.5">अंदाज़ (Tone)</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
            >
              <option value="उत्साही और तेज़">उत्साही और तेज़</option>
              <option value="जानकारीपूर्ण और सरल">जानकारीपूर्ण और सरल</option>
              <option value="कहानी जैसा अंदाज़">कहानी जैसा अंदाज़</option>
              <option value="बोल्ड और अलग राय">बोल्ड और अलग राय</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-white/[0.06] text-xs">
          <span className="text-[#64748B]">उदाहरण चुनें:</span>
          {SAMPLE_TOPICS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setTopic(sample)}
              className="text-[#94A3B8] hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer text-left"
            >
              {sample}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FCA5A5]" role="alert">
            {error}
          </div>
        )}
      </form>

      {loading && !result && (
        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-12 text-center space-y-3">
          <Loader2 className="w-6 h-6 text-[#EF4444] animate-spin mx-auto" />
          <p className="text-sm text-[#CBD5E1]">
            5 वायरल टाइटल, SEO डिस्क्रिप्शन, टैग्स और 60-सेकंड की स्क्रिप्ट तैयार हो रही है...
          </p>
        </div>
      )}

      {!loading && !result && (
        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-12 text-center space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">
            अभी कोई मेटाडेटा पैक तैयार नहीं है
          </h3>
          <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
            ऊपर कोई भी YouTube वीडियो विषय लिखें — तुरंत 5 क्लिकेबल टाइटल, SEO डिस्क्रिप्शन, कॉमा वाले टैग्स और दृश्य-वार 60-सेकंड स्क्रिप्ट पाएँ।
          </p>
          <button
            type="button"
            onClick={() => {
              const first = SAMPLE_TOPICS[0];
              setTopic(first);
              runGeneration(first, language, format, tone);
            }}
            className="px-4 py-2 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-medium text-white transition-colors cursor-pointer"
          >
            उदाहरण विषय से तैयार करें
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span className="text-white font-medium">{LANGUAGE_DISPLAY[result.language]}</span>
              <span aria-hidden="true">·</span>
              <span>{result.format === "short" ? "60s YouTube Short" : "लॉन्ग वीडियो"}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{result.script.totalDuration}</span>
              <span aria-hidden="true">·</span>
              <span>{result.tone}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToLibrary}
                className="px-3.5 py-2 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-medium text-white transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {savedToast ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                <span>{savedToast ? "प्लानर में सेव हुआ" : "प्लानर में सेव करें"}</span>
              </button>

              <button
                type="button"
                onClick={handleExportToVideo}
                className="px-3.5 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>स्क्रिप्ट से वीडियो बनाएँ</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-6 space-y-6">
              <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-white">
                    5 क्लिकेबल वायरल टाइटल
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        "all-titles",
                        result.titles.map((t, i) => `${i + 1}. ${t.title}`).join("\n")
                      )
                    }
                    className="text-xs text-[#94A3B8] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedId === "all-titles" ? (
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === "all-titles" ? "कॉपी हो गया!" : "सभी कॉपी करें"}</span>
                  </button>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {result.titles.map((item, idx) => {
                    const id = `title-${idx}`;
                    return (
                      <div key={id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                            <span className="font-mono tabular-nums text-[#EF4444]">0{idx + 1}</span>
                            <span>{item.angle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{item.title.length} अक्षर</span>
                          </div>
                          <p className="text-sm font-semibold text-white leading-snug">{item.title}</p>
                          <p className="text-xs text-[#94A3B8] leading-relaxed">{item.whyItWorks}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(id, item.title)}
                          aria-label={`टाइटल ${idx + 1} कॉपी करें`}
                          className="p-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-[#94A3B8] hover:text-white hover:border-white/[0.2] transition-colors shrink-0 cursor-pointer"
                        >
                          {copiedId === id ? (
                            <Check className="w-4 h-4 text-[#10B981]" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-white">
                    SEO-अनुकूल डिस्क्रिप्शन
                  </h3>
                  <button
                    type="button"
                    onClick={() => copyText("desc", result.description)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedId === "desc" ? (
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === "desc" ? "कॉपी हो गया!" : "डिस्क्रिप्शन कॉपी करें"}</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm text-[#CBD5E1] leading-relaxed bg-[#0B0D11] rounded-lg p-4 border border-white/[0.06]">
                  {result.description}
                </pre>
              </section>

              <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      SEO टैग्स (कॉमा के साथ)
                    </h3>
                    <p className="text-xs font-mono text-[#94A3B8] tabular-nums mt-0.5">
                      {result.tags.length} टैग्स · {commaTags.length} / 500 अक्षर
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("tags", commaTags)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedId === "tags" ? (
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === "tags" ? "कॉपी हो गया!" : "टैग्स कॉपी करें"}</span>
                  </button>
                </div>
                <p className="text-xs font-mono text-[#CBD5E1] leading-relaxed bg-[#0B0D11] rounded-lg p-4 border border-white/[0.06]">
                  {commaTags}
                </p>
              </section>
            </div>

            <div className="xl:col-span-6 space-y-6">
              <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      {result.format === "short" ? "60-सेकंड Short स्क्रिप्ट" : "विस्तृत वीडियो स्क्रिप्ट"}
                    </h3>
                    {result.script.pacingNote && (
                      <p className="text-xs text-[#94A3B8] mt-0.5">{result.script.pacingNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("script", fullScriptCopy)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedId === "script" ? (
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === "script" ? "कॉपी हो गया!" : "स्क्रिप्ट कॉपी करें"}</span>
                  </button>
                </div>

                <div className="divide-y divide-white/[0.07]">
                  {result.script.scenes.map((scene, idx) => (
                    <div key={`${scene.timecode}-${idx}`} className="py-4 first:pt-1 last:pb-0 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono tabular-nums text-[#EF4444] font-medium">
                            {scene.timecode}
                          </span>
                          <span aria-hidden="true" className="text-[#475569]">/</span>
                          <span className="font-semibold text-white">{scene.section}</span>
                        </div>
                        <span className="text-xs font-mono text-[#94A3B8]">
                          स्क्रीन टेक्स्ट: {scene.onScreenText}
                        </span>
                      </div>
                      <p className="text-sm text-[#E2E8F0] leading-relaxed">{scene.narration}</p>
                      <p className="text-xs text-[#94A3B8]">विज़ुअल सुझाव: {scene.visualCue}</p>
                    </div>
                  ))}
                </div>
              </section>

              {result.thumbnailHooks.length > 0 && (
                <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
                  <h3 className="font-display text-base font-semibold text-white">
                    थंबनेल टेक्स्ट आइडिया
                  </h3>
                  <div className="divide-y divide-white/[0.07]">
                    {result.thumbnailHooks.map((hook, idx) => (
                      <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <p className="font-display text-sm font-bold text-white tracking-wide">
                            {hook.headline}{" "}
                            <span className="font-sans font-normal text-xs text-[#94A3B8]">
                              — {hook.subline}
                            </span>
                          </p>
                          <p className="text-xs text-[#94A3B8]">{hook.visualIdea}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onSendToThumbnail(hook, result.titles[0]?.title || result.topic)
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] hover:border-[#EF4444] text-xs font-medium text-white flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[#EF4444]" />
                          <span>थंबनेल बनाएँ</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
