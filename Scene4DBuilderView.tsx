import React, { useState } from "react";
import {
  Check,
  Copy,
  Film,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from "lucide-react";
import {
  FaceLockProfile,
  MemoryVaultData,
  Scene3DStyle,
  Scene4DFxState,
  Scene4DItem,
  StudioSettings,
} from "../types/studio";
import { generateScene4DDirect } from "../utils/geminiClient";
import { speakWithStudioVoice } from "../utils/hindiVoice";
import { Scene4DCanvasPreview } from "./Scene4DCanvasPreview";

interface Scene4DBuilderViewProps {
  settings: StudioSettings;
  memoryVault: MemoryVaultData;
  faceLock: FaceLockProfile;
  scenes: Scene4DItem[];
  fx: Scene4DFxState;
  onChangeFaceLock: (next: FaceLockProfile) => void;
  onChangeScenes: (next: Scene4DItem[]) => void;
  onChangeVoiceName: (voiceName: string) => void;
  onToggleFx: (key: keyof Scene4DFxState) => void;
  onVideoRendered: (blobUrl: string, filename: string) => void;
}

const STYLE_3D_OPTIONS: Scene3DStyle[] = [
  "Pixar 3D Cinematic",
  "Unreal Engine 5 Hyper-Real",
  "Anime 3D Stylized",
  "Cyberpunk 3D Neon",
];

const SAMPLE_IDEAS = [
  "बारिश में छत पर खड़ा हीरो अपने भविष्य के शहर को देखकर बड़ा फैसला लेता है",
  "भविष्य की 3D लैब में पहली बार चमकता हुआ AI कोर चालू होता है",
  "रात के कोहरे में रहस्यमयी दरवाज़े के सामने रोमांचक एंट्री",
];

export const Scene4DBuilderView: React.FC<Scene4DBuilderViewProps> = ({
  settings,
  memoryVault,
  faceLock,
  scenes,
  fx,
  onChangeFaceLock,
  onChangeScenes,
  onChangeVoiceName,
  onToggleFx,
  onVideoRendered,
}) => {
  const [storyIdea, setStoryIdea] = useState("");
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [extendingSceneId, setExtendingSceneId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const safeIndex = Math.min(Math.max(0, activeSceneIndex), Math.max(0, scenes.length - 1));

  const copyPrompt = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      setErrorMsg("क्लिपबोर्ड कॉपी की अनुमति नहीं है।");
    }
  };

  const handleFacePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChangeFaceLock({ ...faceLock, referenceImageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateScene = async (e: React.FormEvent) => {
    e.preventDefault();
    const idea = storyIdea.trim();
    if (!idea) {
      setErrorMsg("कृपया पहले सीन की कहानी या विषय लिखें।");
      return;
    }
    if (isGenerating || extendingSceneId) return;

    setErrorMsg("");
    setIsGenerating(true);
    try {
      const nextNum = scenes.length + 1;
      const created = await generateScene4DDirect({
        mode: "new",
        storyIdea: idea,
        sceneNumber: nextNum,
        faceLock,
        channelName: settings.channelName,
        memoryVault,
      });
      const updated = [...scenes, created];
      onChangeScenes(updated);
      setActiveSceneIndex(updated.length - 1);
      setStoryIdea("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "3D/4D सीन तैयार करने में त्रुटि हुई।");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExtendFromScene = async (baseScene: Scene4DItem) => {
    if (isGenerating || extendingSceneId) return;
    setErrorMsg("");
    setExtendingSceneId(baseScene.id);

    try {
      const nextNum = scenes.length + 1;
      const extended = await generateScene4DDirect({
        mode: "extend",
        storyIdea: storyIdea.trim(),
        sceneNumber: nextNum,
        faceLock,
        previousScene: baseScene,
        channelName: settings.channelName,
        memoryVault,
      });
      const updated = [...scenes, extended];
      onChangeScenes(updated);
      setActiveSceneIndex(updated.length - 1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "अगला 20s सीन जोड़ने में समस्या आई।");
    } finally {
      setExtendingSceneId(null);
    }
  };

  const handleDeleteScene = (id: string) => {
    if (scenes.length <= 1) return;
    const filtered = scenes
      .filter((s) => s.id !== id)
      .map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));
    onChangeScenes(filtered);
    setActiveSceneIndex((curr) => Math.min(curr, filtered.length - 1));
  };

  const handleUpdateVoiceover = (id: string, hindiVoiceover: string) => {
    onChangeScenes(scenes.map((s) => (s.id === id ? { ...s, hindiVoiceover } : s)));
  };

  const speakSingleScene = (text: string) => {
    speakWithStudioVoice({
      text,
      settings,
      language: "Hindi",
    });
  };

  const totalSec = scenes.length * 20;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* बायाँ स्तंभ: 4D लाइव डेप्थ प्रीव्यू + चेहरा लॉक (Face Lock) पैनल */}
      <div className="xl:col-span-5 space-y-6">
        <Scene4DCanvasPreview
          scenes={scenes}
          activeSceneIndex={safeIndex}
          faceLock={faceLock}
          fx={fx}
          settings={settings}
          onChangeVoiceName={onChangeVoiceName}
          onToggleFx={onToggleFx}
          onSelectSceneIndex={setActiveSceneIndex}
          onVideoRendered={onVideoRendered}
        />

        {/* चेहरा लॉक (Face Lock) पैनल */}
        <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#EF4444]" />
                <h3 className="font-display text-base font-semibold text-white">
                  चेहरा लॉक (Face Lock)
                </h3>
              </div>
              <p className="text-xs text-[#94A3B8] mt-1">
                यहाँ लॉक किया गया चेहरा, कपड़े और लोकेशन हर 20s सीन (0–10s व 10–20s) में एक जैसे रहेंगे।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="fl-name" className="block text-xs text-[#94A3B8] mb-1">
                पात्र का नाम (Name)
              </label>
              <input
                id="fl-name"
                type="text"
                value={faceLock.characterName}
                onChange={(e) => onChangeFaceLock({ ...faceLock, characterName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="fl-style" className="block text-xs text-[#94A3B8] mb-1">
                3D स्टाइल (3D Style)
              </label>
              <select
                id="fl-style"
                value={faceLock.style3D}
                onChange={(e) =>
                  onChangeFaceLock({ ...faceLock, style3D: e.target.value as Scene3DStyle })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
              >
                {STYLE_3D_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="fl-face" className="block text-xs text-[#94A3B8] mb-1">
                चेहरे का पूरा विवरण (Face Details)
              </label>
              <textarea
                id="fl-face"
                rows={2}
                value={faceLock.faceDetails}
                onChange={(e) => onChangeFaceLock({ ...faceLock, faceDetails: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="fl-outfit" className="block text-xs text-[#94A3B8] mb-1">
                कपड़े / पहनावा (Outfit)
              </label>
              <textarea
                id="fl-outfit"
                rows={2}
                value={faceLock.outfit}
                onChange={(e) => onChangeFaceLock({ ...faceLock, outfit: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="fl-setting" className="block text-xs text-[#94A3B8] mb-1">
                लॉक की गई लोकेशन / माहौल (Setting)
              </label>
              <input
                id="fl-setting"
                type="text"
                value={faceLock.setting}
                onChange={(e) => onChangeFaceLock({ ...faceLock, setting: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] hover:border-white/[0.25] text-xs text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#EF4444]" />
                <span>{faceLock.referenceImageUrl ? "चेहरे की फोटो बदलें" : "4D प्रीव्यू के लिए फोटो चुनें"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFacePhotoUpload}
                  className="hidden"
                />
              </label>

              {faceLock.referenceImageUrl && (
                <button
                  type="button"
                  onClick={() => onChangeFaceLock({ ...faceLock, referenceImageUrl: undefined })}
                  className="text-xs text-[#94A3B8] hover:text-[#EF4444] cursor-pointer"
                >
                  फोटो हटाएँ
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* दायाँ स्तंभ: नया 20s सीन बनाएँ + 20s -> 40s -> 60s+ सीन कार्ड्स ("+" बटन सहित) */}
      <div className="xl:col-span-7 space-y-6">
        <form
          onSubmit={handleGenerateScene}
          className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4"
        >
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-white">
              नया 20-सेकंड 3D/4D सीन बनाएँ
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Gemini हर 20s सीन के लिए Google Flow / Kling AI के 2 जुड़े हुए इंग्लिश प्रॉम्प्ट (0–10s और 10–20s) और हिंदी वॉइसओवर तैयार करेगा।
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={storyIdea}
              onChange={(e) => setStoryIdea(e.target.value)}
              placeholder="सीन की कहानी लिखें (जैसे: बारिश में छत पर हीरो को रहस्यमयी सिग्नल मिलता है)..."
              className="flex-1 px-4 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isGenerating || Boolean(extendingSceneId)}
              className="px-5 py-2.5 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-50 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>बन रहा है...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>20s सीन जोड़ें</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <span className="text-[#64748B]">उदाहरण:</span>
            {SAMPLE_IDEAS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setStoryIdea(sample)}
                className="text-[#94A3B8] hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
              >
                {sample}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-2.5 text-xs text-[#FCA5A5]"
            >
              {errorMsg}
            </div>
          )}
        </form>

        {/* सीन टाइमलाइन सारांश */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <Film className="w-4 h-4 text-[#EF4444]" />
            <span className="text-white font-medium">स्टोरी टाइमलाइन</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-white">{scenes.length} सीन</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FCA5A5]">कुल {totalSec} सेकंड</span>
          </div>
          <p className="text-xs text-[#64748B]">
            सीधे अगले 20s सीन के लिए किसी भी कार्ड के नीचे दाएँ कोने में “+” दबाएँ
          </p>
        </div>

        {/* 20s सीन कार्ड्स सूची */}
        <div className="space-y-5">
          {scenes.map((scene, idx) => {
            const startSec = idx * 20;
            const endSec = (idx + 1) * 20;
            const isActive = idx === safeIndex;
            const isExtendingThis = extendingSceneId === scene.id;

            return (
              <article
                key={scene.id}
                onClick={() => setActiveSceneIndex(idx)}
                className={`relative rounded-xl bg-[#13161C] border p-6 pb-14 space-y-4 transition-colors cursor-pointer ${
                  isActive
                    ? "border-[#EF4444]"
                    : "border-white/[0.08] hover:border-white/[0.18]"
                }`}
              >
                {/* कार्ड शीर्षक और मेटाडेटा */}
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="font-mono tabular-nums text-[#EF4444] font-semibold">
                        सीन 0{idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-white">
                        {startSec}s–{endSec}s (20s)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{scene.cameraMoveHi}</span>
                    </div>
                    <h4 className="font-display text-base font-semibold text-white">
                      {scene.titleHi}
                    </h4>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{scene.storyBeatHi}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSceneIndex(idx);
                        speakSingleScene(scene.hindiVoiceover);
                      }}
                      aria-label="हिंदी वॉइसओवर सुनें"
                      className="p-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-[#CBD5E1] hover:text-white cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4 text-[#EF4444]" />
                    </button>
                    <button
                      type="button"
                      disabled={scenes.length <= 1}
                      onClick={() => handleDeleteScene(scene.id)}
                      aria-label="सीन हटाएँ"
                      className="p-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* हिंदी वॉइसओवर */}
                <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                  <label className="block text-xs text-[#94A3B8]">
                    हिंदी वॉइसओवर (20s प्रीव्यू व 3D सबटाइटल)
                  </label>
                  <textarea
                    rows={2}
                    value={scene.hindiVoiceover}
                    onChange={(e) => handleUpdateVoiceover(scene.id, e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-[#E2E8F0] focus:border-[#EF4444] focus:outline-none resize-none leading-relaxed"
                  />
                </div>

                {/* Google Flow / Kling AI के लिए 2 जुड़े हुए इंग्लिश 3D प्रॉम्प्ट */}
                <div className="space-y-3 pt-1" onClick={(e) => e.stopPropagation()}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-white">
                      Google Flow / Kling AI 3D प्रॉम्प्ट (Face Lock सहित)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyPrompt(
                          `both-${scene.id}`,
                          `[Part 1: 0-10s]\n${scene.promptPart1}\n\n[Part 2: 10-20s]\n${scene.promptPart2}`
                        )
                      }
                      className="text-xs text-[#94A3B8] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedKey === `both-${scene.id}` ? (
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedKey === `both-${scene.id}` ? "दोनों कॉपी हो गए!" : "दोनों पार्ट कॉपी करें"}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#0B0D11] border border-white/[0.07] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#FCA5A5] font-medium">
                          Part 1 · 0–10s
                        </span>
                        <button
                          type="button"
                          onClick={() => copyPrompt(`p1-${scene.id}`, scene.promptPart1)}
                          className="text-[11px] text-[#94A3B8] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          {copiedKey === `p1-${scene.id}` ? (
                            <Check className="w-3 h-3 text-[#10B981]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedKey === `p1-${scene.id}` ? "कॉपी!" : "कॉपी"}</span>
                        </button>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed select-text">
                        {scene.promptPart1}
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#0B0D11] border border-white/[0.07] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#FCA5A5] font-medium">
                          Part 2 · 10–20s (Connected)
                        </span>
                        <button
                          type="button"
                          onClick={() => copyPrompt(`p2-${scene.id}`, scene.promptPart2)}
                          className="text-[11px] text-[#94A3B8] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          {copiedKey === `p2-${scene.id}` ? (
                            <Check className="w-3 h-3 text-[#10B981]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedKey === `p2-${scene.id}` ? "कॉपी!" : "कॉपी"}</span>
                        </button>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed select-text">
                        {scene.promptPart2}
                      </p>
                    </div>
                  </div>
                </div>

                {/* नीचे दाएँ कोने में "+" (Extend) फ्लोटिंग बटन */}
                <button
                  type="button"
                  disabled={isGenerating || Boolean(extendingSceneId)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleExtendFromScene(scene);
                  }}
                  title={`इसी किरदार के साथ अगला 20s सीन (${endSec}s–${endSec + 20}s) जोड़ें`}
                  aria-label="अगला 20s सीन जोड़ें (Extend)"
                  className="absolute bottom-3 right-3 h-9 px-3 rounded-full bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-55 text-white shadow-lg shadow-[#EF4444]/30 flex items-center gap-1.5 text-xs font-semibold transition-transform hover:scale-105 cursor-pointer"
                >
                  {isExtendingThis ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>जोड़ रहे हैं...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>+20s</span>
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};
