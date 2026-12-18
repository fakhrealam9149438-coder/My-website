import React, { useEffect, useState } from "react";
import { Check, Download, RotateCcw, Shield, Sliders, Volume2, X, Tv } from "lucide-react";
import { StudioLanguage, StudioSettings } from "../types/studio";
import {
  formatVoiceOptionLabel,
  selectPreferredVoice,
  sortVoicesForSelector,
  speakWithStudioVoice,
} from "../utils/hindiVoice";

interface SettingsModalProps {
  isOpen: boolean;
  settings: StudioSettings;
  onClose: () => void;
  onSave: (next: StudioSettings) => void;
  onResetAll: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onClose,
  onSave,
  onResetAll,
}) => {
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [newPin, setNewPin] = useState(settings.pin);
  const [pinError, setPinError] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    setDraft(settings);
    setNewPin(settings.pin);
    setPinError("");
  }, [settings, isOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setPinError("स्टूडियो पिन ठीक 4 अंकों (0-9) का होना चाहिए।");
      return;
    }
    setPinError("");
    onSave({ ...draft, pin: newPin });
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 550);
  };

  const handleExportSettings = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      channelName: draft.channelName,
      channelNiche: draft.channelNiche,
      language: draft.language,
      defaultAspect: draft.defaultAspect,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "creatorbot-studio-profile.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#13161C] border border-white/[0.1] shadow-2xl">
        {/* हेडर */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] sticky top-0 bg-[#13161C] z-10">
          <div>
            <h2 id="settings-title" className="font-display text-lg font-semibold text-white">
              स्टूडियो सेटिंग्स
            </h2>
            <p className="text-xs text-[#94A3B8]">
              पिन लॉक, हिंदी वॉइस (hi-IN) और अपने चैनल की प्रोफ़ाइल यहाँ से बदलें
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="सेटिंग्स बंद करें"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-8">
          {/* भाग 1: पिन लॉक */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Shield className="w-4 h-4 text-[#EF4444]" />
              <h3>पिन लॉक सुरक्षा</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  4-अंकों का नया स्टूडियो पिन
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-white font-mono tracking-[0.4em] tabular-nums focus:border-[#EF4444] focus:outline-none"
                  placeholder="1234"
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  लॉक स्क्रीन खोलने के लिए 4 नंबर लिखें (डिफ़ॉल्ट: 1234)
                </p>
                {pinError && <p className="mt-1 text-xs text-[#F87171]">{pinError}</p>}
              </div>

              <div className="flex flex-col justify-center gap-3 pt-1">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-sm text-[#CBD5E1]">ऐप खुलते ही पिन लॉक दिखाएँ</span>
                  <input
                    type="checkbox"
                    checked={draft.lockOnStartup}
                    onChange={(e) => setDraft({ ...draft, lockOnStartup: e.target.checked })}
                    className="w-4 h-4 accent-[#EF4444]"
                  />
                </label>
              </div>
            </div>
          </section>

          <hr className="border-white/[0.07]" />

          {/* भाग 2: आवाज़ और भाषा सेटिंग्स */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Volume2 className="w-4 h-4 text-[#EF4444]" />
              <h3>वॉइस असिस्टेंट और बोलने की सेटिंग्स (hi-IN)</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  असिस्टेंट की मुख्य भाषा
                </label>
                <select
                  value={draft.language}
                  onChange={(e) => setDraft({ ...draft, language: e.target.value as StudioLanguage })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white focus:border-[#EF4444] focus:outline-none"
                >
                  <option value="Hindi">हिंदी (hi-IN)</option>
                  <option value="Hinglish">हिंग्लिश (हिंदी + इंग्लिश)</option>
                  <option value="English">इंग्लिश (en-US)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="settings-voice-select" className="block text-xs font-medium text-[#CBD5E1]">
                    आवाज़ चुनें (Voice Selector)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      speakWithStudioVoice({
                        text: "नमस्ते क्रिएटर! यह आपकी गहरी और साफ़ हिंदी पुरुष आवाज़ का टेस्ट है।",
                        settings: draft,
                      })
                    }
                    className="text-[11px] font-medium text-[#FCA5A5] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    आवाज़ टेस्ट करें
                  </button>
                </div>
                <select
                  id="settings-voice-select"
                  value={draft.voiceName}
                  onChange={(e) => setDraft({ ...draft, voiceName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white focus:border-[#EF4444] focus:outline-none"
                >
                  <option value="">ऑटो (गहरी पुरुष हिंदी आवाज़)</option>
                  {sortVoicesForSelector(voices).map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {formatVoiceOptionLabel(v)}
                    </option>
                  ))}
                </select>
                {(() => {
                  const autoPicked = selectPreferredVoice(voices, draft.voiceName, draft.language);
                  return autoPicked ? (
                    <p className="mt-1 text-[11px] text-[#64748B] truncate">
                      सक्रिय आवाज़: {autoPicked.name} ({autoPicked.lang})
                    </p>
                  ) : null;
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs text-[#CBD5E1] mb-1.5">
                  <span>बोलने की गति (Speed · डिफ़ॉल्ट 1.00)</span>
                  <span className="font-mono tabular-nums text-[#94A3B8]">
                    {draft.speechRate.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.4}
                  step={0.05}
                  value={draft.speechRate}
                  onChange={(e) => setDraft({ ...draft, speechRate: Number(e.target.value) })}
                  className="w-full accent-[#EF4444]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-[#CBD5E1] mb-1.5">
                  <span>आवाज़ की गहराई / पिच (Pitch · डिफ़ॉल्ट 0.85)</span>
                  <span className="font-mono tabular-nums text-[#94A3B8]">
                    {draft.speechPitch.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.3}
                  step={0.05}
                  value={draft.speechPitch}
                  onChange={(e) => setDraft({ ...draft, speechPitch: Number(e.target.value) })}
                  className="w-full accent-[#EF4444]"
                />
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.autoSpeak}
                onChange={(e) => setDraft({ ...draft, autoSpeak: e.target.checked })}
                className="w-4 h-4 accent-[#EF4444]"
              />
              <span className="text-sm text-[#CBD5E1]">
                Future Verse Ai के हर जवाब को अपने-आप बोलकर सुनाएँ
              </span>
            </label>
          </section>

          <hr className="border-white/[0.07]" />

          {/* भाग 3: चैनल प्रोफ़ाइल */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Tv className="w-4 h-4 text-[#EF4444]" />
              <h3>चैनल प्रोफ़ाइल</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  आपके चैनल का नाम
                </label>
                <input
                  type="text"
                  value={draft.channelName}
                  onChange={(e) => setDraft({ ...draft, channelName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none"
                  placeholder="जैसे: टेक ज्ञान हिंदी"
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  वीडियो व थंबनेल प्रिव्यू में यही नाम दिखेगा
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  चैनल का विषय (Niche)
                </label>
                <input
                  type="text"
                  value={draft.channelNiche}
                  onChange={(e) => setDraft({ ...draft, channelNiche: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none"
                  placeholder="जैसे: टेक, फाइनेंस, एजुकेशन, व्लॉग"
                />
                <p className="mt-1 text-[11px] text-[#64748B]">
                  AI इसी विषय के अनुसार बेहतर आइडिया देगा
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <Sliders className="w-3.5 h-3.5" />
              <span>सभी AI फ़ीचर बिना किसी API Key के सीधे काम करते हैं।</span>
            </div>
          </section>

          {/* नीचे के बटन */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportSettings}
                className="px-3 py-2 rounded-lg text-xs font-medium text-[#CBD5E1] hover:text-white bg-[#191D26] hover:bg-[#222836] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>प्रोफ़ाइल डाउनलोड</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  onClose();
                }}
                className="px-3 py-2 rounded-lg text-xs font-medium text-[#F87171] hover:bg-[#EF4444]/10 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>सब रीसेट करें</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-medium text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-sm font-medium bg-[#EF4444] hover:bg-[#DC2626] text-white transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>सेव हो गया</span>
                  </>
                ) : (
                  <span>सेटिंग्स सेव करें</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
