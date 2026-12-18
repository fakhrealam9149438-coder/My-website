import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Brain,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  AssistantAction,
  ChatMessage,
  CompanionMood,
  MemoryFact,
  MemoryVaultData,
  StudioLanguage,
  StudioSettings,
} from "../types/studio";
import { askFutureVerseAssistant } from "../utils/geminiClient";
import {
  formatVoiceOptionLabel,
  sortVoicesForSelector,
  speakWithStudioVoice,
} from "../utils/hindiVoice";
import { CompanionFace } from "./CompanionFace";

interface VoiceAssistantViewProps {
  settings: StudioSettings;
  memoryVault: MemoryVaultData;
  onUpdateMemoryVault: (updater: (prev: MemoryVaultData) => MemoryVaultData) => void;
  onOpenMemoryVault: () => void;
  onChangeLanguage: (lang: StudioLanguage) => void;
  onChangeVoiceName: (voiceName: string) => void;
  onExecuteAction: (action: AssistantAction) => void;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

const LANGUAGE_LABELS: Record<StudioLanguage, string> = {
  Hindi: "हिंदी",
  Hinglish: "हिंग्लिश",
  English: "इंग्लिश",
};

const QUICK_COMMANDS: Array<{ label: string; prompt: string; lang?: StudioLanguage }> = [
  {
    label: "AI टूल्स पर टाइटल और स्क्रिप्ट बनाओ",
    prompt: "सोलो यूट्यूबर्स के लिए 5 मुफ्त AI टूल्स पर वायरल टाइटल और 60 सेकंड की स्क्रिप्ट बनाओ",
    lang: "Hindi",
  },
  {
    label: "वीडियो मेकर खोलो",
    prompt: "मोशन वीडियो मेकर खोलो ताकि मैं अपना Short वीडियो बना सकूँ",
    lang: "Hindi",
  },
  {
    label: "3 वायरल Shorts आइडिया बताओ",
    prompt: "मुझे हिंदी YouTube Shorts के लिए 3 तेज़ वायरल होने वाले वीडियो आइडिया बताओ",
    lang: "Hindi",
  },
  {
    label: "थंबनेल स्टूडियो खोलो",
    prompt: "मेरा अगला थंबनेल बनाने के लिए थंबनेल स्टूडियो खोलो",
    lang: "Hindi",
  },
];

const TAB_LABELS_HI: Record<string, string> = {
  assistant: "वॉइस असिस्टेंट",
  metadata: "टाइटल और स्क्रिप्ट",
  video: "वीडियो मेकर",
  scene4d: "20s 3D/4D स्टूडियो",
  thumbnail: "थंबनेल स्टूडियो",
  planner: "प्लानर और एक्सपोर्ट हब",
  memory: "मेमोरी वॉल्ट (Memory)",
};

export const VoiceAssistantView: React.FC<VoiceAssistantViewProps> = ({
  settings,
  memoryVault,
  onUpdateMemoryVault,
  onOpenMemoryVault,
  onChangeLanguage,
  onChangeVoiceName,
  onExecuteAction,
}) => {
  const messages = memoryVault.chatHistory;

  const [inputText, setInputText] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechLevel, setSpeechLevel] = useState(0.75);
  const [mood, setMood] = useState<CompanionMood>("neutral");
  const [muted, setMuted] = useState(!settings.autoSpeak);
  const [errorMsg, setErrorMsg] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const speakTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMuted(!settings.autoSpeak);
  }, [settings.autoSpeak]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
      setSpeechSupported(false);
    }
    const loadVoices = () => {
      if ("speechSynthesis" in window) {
        setAvailableVoices(window.speechSynthesis.getVoices());
      }
    };
    loadVoices();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // अनदेखा करें
        }
      }
      if (speakTimerRef.current) {
        window.clearInterval(speakTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (speakTimerRef.current) {
      window.clearInterval(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    setIsSpeaking(false);
  };

  const speakText = (text: string, lang: StudioLanguage) => {
    if (muted) return;
    stopSpeaking();

    speakWithStudioVoice({
      text,
      settings,
      language: lang,
      onStart: () => {
        setIsSpeaking(true);
        speakTimerRef.current = window.setInterval(() => {
          setSpeechLevel(0.45 + Math.random() * 0.55);
        }, 110);
      },
      onBoundary: () => {
        setSpeechLevel(0.65 + Math.random() * 0.35);
      },
      onEnd: () => {
        stopSpeaking();
      },
      onError: () => {
        stopSpeaking();
      },
    });
  };

  const sendMessage = async (textToSend: string, overrideLang?: StudioLanguage) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isThinking) return;

    const activeLang = overrideLang ?? settings.language;
    if (overrideLang && overrideLang !== settings.language) {
      onChangeLanguage(overrideLang);
    }

    setErrorMsg("");
    setInputText("");
    setInterimTranscript("");
    stopSpeaking();

    const nowLabel = new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: nowLabel,
    };

    const nextHistory = [...messages, userMsg];
    onUpdateMemoryVault((prev) => ({
      ...prev,
      chatHistory: [...prev.chatHistory, userMsg],
      updatedAt: new Date().toISOString(),
    }));
    setIsThinking(true);
    setMood("thinking");

    try {
      const vaultForRequest: MemoryVaultData = {
        ...memoryVault,
        chatHistory: nextHistory,
      };
      const data = await askFutureVerseAssistant({
        message: trimmed,
        language: activeLang,
        channelName: settings.channelName,
        niche: settings.channelNiche,
        history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        memoryVault: vaultForRequest,
      });

      const actionLabel =
        data.action && data.action.type !== "none"
          ? data.action.type === "generate_metadata"
            ? `टाइटल और स्क्रिप्ट जनरेटर शुरू किया गया${data.action.topic ? `: ${data.action.topic}` : ""}`
            : `खोला गया: ${TAB_LABELS_HI[data.action.tab || ""] || data.action.tab || "स्टूडियो टूल"}`
          : undefined;

      const remembered = typeof data.rememberedFact === "string" ? data.rememberedFact.trim() : "";

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.reply,
        timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
        ideas: Array.isArray(data.ideas) ? data.ideas : [],
        actionLabel,
        savedFactNote: remembered || undefined,
      };

      onUpdateMemoryVault((prev) => {
        const alreadyHas =
          remembered &&
          prev.facts.some((f) => f.text.trim().toLowerCase() === remembered.toLowerCase());
        const newFact: MemoryFact | null =
          remembered && !alreadyHas
            ? {
                id: `fact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                text: remembered,
                category: "संदर्भ",
                createdAt: new Date().toISOString().slice(0, 10),
              }
            : null;

        return {
          ...prev,
          facts: newFact ? [newFact, ...prev.facts] : prev.facts,
          chatHistory: [...prev.chatHistory, botMsg],
          updatedAt: new Date().toISOString(),
        };
      });

      setMood(data.expression || "happy");
      speakText(data.reply, activeLang);

      if (data.action && data.action.type !== "none") {
        setTimeout(() => {
          onExecuteAction(data.action!);
        }, 750);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gemini असिस्टेंट से जुड़ने में त्रुटि हुई।";
      setErrorMsg(msg);
      setMood("neutral");
    } finally {
      setIsThinking(false);
    }
  };

  const toggleListening = () => {
    setErrorMsg("");
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg("इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया नीचे टाइप करके पूछें।");
      return;
    }

    stopSpeaking();
    const recognition = new SpeechRec();
    recognition.lang = settings.language === "English" ? "en-US" : "hi-IN";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = "";

    recognition.onstart = () => {
      setIsListening(true);
      setMood("listening");
      setInterimTranscript("");
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += chunk;
        } else {
          interim += chunk;
        }
      }
      setInterimTranscript(finalTranscript || interim);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setMood("neutral");
      if (event.error === "not-allowed") {
        setErrorMsg("माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया माइक की अनुमति दें या नीचे टाइप करें।");
      } else if (event.error !== "aborted") {
        setErrorMsg(`वॉइस इनपुट त्रुटि: ${event.error}। कृपया दोबारा बोलें या लिखकर पूछें।`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (finalTranscript.trim()) {
        sendMessage(finalTranscript.trim());
      } else {
        setMood("neutral");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setErrorMsg("माइक्रोफ़ोन शुरू नहीं हो सका। कृपया फिर से प्रयास करें।");
      setIsListening(false);
    }
  };

  const activeBcp47 = settings.language === "English" ? "en-US" : "hi-IN";
  const statusText = isListening
    ? `सुन रहा है (${activeBcp47})`
    : isThinking
    ? "AI सोच रहा है..."
    : isSpeaking
    ? "हिंदी में जवाब बोल रहा है (hi-IN)"
    : `वॉइस या टेक्स्ट कमांड के लिए तैयार (${activeBcp47})`;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
      {/* बायाँ एनिमेटेड असिस्टेंट स्टेज */}
      <div className="xl:col-span-5 rounded-xl bg-[#13161C] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Future Verse Ai असिस्टेंट
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">{statusText}</p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0D11] border border-white/[0.06]">
            {(["Hindi", "Hinglish", "English"] as StudioLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onChangeLanguage(lang)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.language === lang
                    ? "bg-[#191D26] text-white"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {LANGUAGE_LABELS[lang]}
              </button>
            ))}
          </div>
        </div>

        <div className="py-4 flex flex-col items-center justify-center">
          <CompanionFace
            mood={mood}
            isSpeaking={isSpeaking}
            isListening={isListening}
            isThinking={isThinking}
            speechLevel={speechLevel}
          />
          {interimTranscript && (
            <p className="mt-4 text-sm text-center text-[#E2E8F0] max-w-xs">
              “{interimTranscript}”
            </p>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={toggleListening}
              disabled={!speechSupported || isThinking}
              className={`px-6 py-3 rounded-lg text-sm font-semibold transition-all flex items-center gap-2.5 cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                isListening
                  ? "bg-[#EF4444] text-white shadow-lg shadow-[#EF4444]/25"
                  : "bg-[#EF4444] hover:bg-[#DC2626] text-white"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span>सुनना बंद करें</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>बोलने के लिए दबाएँ ({LANGUAGE_LABELS[settings.language]})</span>
                </>
              )}
            </button>

            {isSpeaking ? (
              <button
                type="button"
                onClick={stopSpeaking}
                aria-label="बोलना रोकें"
                className="p-3 rounded-lg bg-[#191D26] border border-white/[0.1] text-white hover:bg-[#222836] transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}
                className="p-3 rounded-lg bg-[#191D26] border border-white/[0.1] text-[#CBD5E1] hover:text-white hover:bg-[#222836] transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-white/[0.07] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="assistant-voice-selector" className="text-xs text-[#94A3B8]">
                आवाज़ चुनें (Voice Selector) · पिच {settings.speechPitch.toFixed(2)}
              </label>
              <button
                type="button"
                onClick={() =>
                  speakWithStudioVoice({
                    text: "नमस्ते क्रिएटर! मैं गहरी पुरुष हिंदी आवाज़ में बोल रहा हूँ।",
                    settings,
                  })
                }
                className="text-[11px] font-medium text-[#FCA5A5] hover:text-white cursor-pointer whitespace-nowrap"
              >
                टेस्ट करें
              </button>
            </div>
            <select
              id="assistant-voice-selector"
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

          <div className="pt-4 border-t border-white/[0.07]">
            <p className="text-xs text-[#94A3B8] mb-2.5">तुरंत आज़माएँ (वॉइस कमांड उदाहरण)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd.label}
                  type="button"
                  onClick={() => sendMessage(cmd.prompt, cmd.lang)}
                  disabled={isThinking}
                  className="text-left px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.07] hover:border-white/[0.18] text-xs text-[#CBD5E1] hover:text-white transition-colors truncate cursor-pointer"
                >
                  {cmd.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* दायाँ बातचीत पैनल */}
      <div className="xl:col-span-7 rounded-xl bg-[#13161C] border border-white/[0.08] flex flex-col min-h-[520px] max-h-[680px]">
        <div className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              प्रोड्यूसर बातचीत
            </h3>
            <p className="text-xs text-[#94A3B8]">
              सभी संदेश स्थायी रूप से मेमोरी वॉल्ट में सुरक्षित रहते हैं · बोलें “याद रखो...” या “वीडियो मेकर खोलो”
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenMemoryVault}
              className="px-2.5 py-1.5 rounded-lg bg-[#0B0D11] hover:bg-[#191D26] border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Brain className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>मेमोरी ({memoryVault.facts.length} तथ्य)</span>
            </button>
            <span className="text-xs font-mono text-[#64748B] tabular-nums whitespace-nowrap">
              {messages.length} संदेश
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1.5">
                <span>{msg.role === "user" ? settings.channelName : "Future Verse Ai"}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{msg.timestamp}</span>
              </div>
              <div
                className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#EF4444] text-white"
                    : "bg-[#191D26] border border-white/[0.07] text-[#E2E8F0]"
                }`}
              >
                <p>{msg.text}</p>

                {msg.savedFactNote && (
                  <p className="mt-2 pt-2 border-t border-white/[0.08] text-xs text-[#6EE7B7]">
                    मेमोरी वॉल्ट में सेव: {msg.savedFactNote}
                  </p>
                )}

                {msg.actionLabel && (
                  <p className="mt-2 pt-2 border-t border-white/[0.08] text-xs font-mono text-[#FCA5A5]">
                    एक्शन: {msg.actionLabel}
                  </p>
                )}

                {msg.ideas && msg.ideas.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2">
                    <p className="text-xs text-[#94A3B8]">
                      किसी भी आइडिया पर क्लिक करके तुरंत टाइटल और स्क्रिप्ट बनाएँ:
                    </p>
                    {msg.ideas.map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() =>
                          onExecuteAction({
                            type: "generate_metadata",
                            tab: "metadata",
                            topic: idea,
                            format: "short",
                          })
                        }
                        className="w-full text-left px-3 py-2 rounded-lg bg-[#0B0D11] hover:bg-[#13161C] border border-white/[0.07] hover:border-[#EF4444]/60 text-xs text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span className="line-clamp-2">{idea}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex items-start">
              <div className="rounded-xl px-4 py-3 bg-[#191D26] border border-white/[0.07] text-sm text-[#94A3B8]">
                जवाब तैयार हो रहा है...
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FCA5A5]" role="alert">
              {errorMsg}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputText);
          }}
          className="p-4 border-t border-white/[0.08] flex items-center gap-2.5"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="अपना सवाल या कमांड लिखें (जैसे: 'वीडियो मेकर खोलो' या 'AI टूल्स पर स्क्रिप्ट बनाओ')..."
            className="flex-1 px-4 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isThinking}
            aria-label="संदेश भेजें"
            className="px-4 py-2.5 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-45 text-white text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">भेजें</span>
          </button>
        </form>
      </div>
    </div>
  );
};
