import React, { useEffect, useRef, useState } from "react";
import {
  Brain,
  Check,
  Download,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { MemoryCategory, MemoryFact, MemoryVaultData } from "../types/studio";
import { parseMemoryBackupJson, WELCOME_MESSAGE } from "../utils/memoryVault";

interface MemoryVaultViewProps {
  vault: MemoryVaultData;
  onUpdateVault: (updater: (prev: MemoryVaultData) => MemoryVaultData) => void;
}

const MEMORY_CATEGORIES: MemoryCategory[] = ["चैनल तथ्य", "निर्देश", "पसंद", "संदर्भ"];

const EXAMPLE_FACTS: Array<{ category: MemoryCategory; text: string }> = [
  {
    category: "निर्देश",
    text: "हर स्क्रिप्ट के पहले 3 सेकंड में एक चौंकाने वाला सवाल या हुक ज़रूर रखें।",
  },
  {
    category: "चैनल तथ्य",
    text: "मेरे दर्शक मुख्य रूप से हिंदी बोलने वाले नए YouTube क्रिएटर्स हैं जो मोबाइल से वीडियो बनाते हैं।",
  },
  {
    category: "पसंद",
    text: "जवाब और स्क्रिप्ट हमेशा आसान बोलचाल की हिंदी में रखें, भारी अंग्रेज़ी शब्दों से बचें।",
  },
];

export const MemoryVaultView: React.FC<MemoryVaultViewProps> = ({ vault, onUpdateVault }) => {
  const [instructionDraft, setInstructionDraft] = useState(vault.customInstruction);
  const [instructionSaved, setInstructionSaved] = useState(false);

  const [newFactText, setNewFactText] = useState("");
  const [newFactCategory, setNewFactCategory] = useState<MemoryCategory>("चैनल तथ्य");

  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [confirmClearChat, setConfirmClearChat] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setInstructionDraft(vault.customInstruction);
  }, [vault.customInstruction]);

  const showStatus = (type: "success" | "error", text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  };

  const handleSaveInstruction = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = instructionDraft.trim();
    onUpdateVault((prev) => ({
      ...prev,
      customInstruction: cleaned,
      updatedAt: new Date().toISOString(),
    }));
    setInstructionSaved(true);
    window.setTimeout(() => setInstructionSaved(false), 1800);
  };

  const handleAddFact = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFactText.trim();
    if (!trimmed) return;

    const newFact: MemoryFact = {
      id: `fact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed,
      category: newFactCategory,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    onUpdateVault((prev) => ({
      ...prev,
      facts: [newFact, ...prev.facts],
      updatedAt: new Date().toISOString(),
    }));
    setNewFactText("");
    showStatus("success", "नया तथ्य मेमोरी वॉल्ट में स्थायी रूप से सेव हो गया।");
  };

  const handleDeleteFact = (id: string) => {
    onUpdateVault((prev) => ({
      ...prev,
      facts: prev.facts.filter((f) => f.id !== id),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleExportJson = () => {
    const payload: MemoryVaultData = {
      customInstruction: vault.customInstruction,
      facts: vault.facts,
      chatHistory: vault.chatHistory,
      updatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `creatorbot-memory-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showStatus("success", "मेमोरी वॉल्ट की .json बैकअप फ़ाइल डाउनलोड हो गई।");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const content = await file.text();
      const restored = parseMemoryBackupJson(content);
      if (!restored) {
        showStatus("error", "यह वैध CreatorBot मेमोरी वॉल्ट (.json) बैकअप फ़ाइल नहीं है।");
        return;
      }

      onUpdateVault(() => ({
        ...restored,
        updatedAt: new Date().toISOString(),
      }));
      setInstructionDraft(restored.customInstruction);
      showStatus(
        "success",
        `रीस्टोर सफल रहा! ${restored.facts.length} तथ्य और ${restored.chatHistory.length} चैट संदेश वापस लोड हो गए।`
      );
    } catch {
      showStatus("error", "बैकअप फ़ाइल पढ़ने में त्रुटि हुई। कृपया दूसरी .json फ़ाइल चुनें।");
    }
  };

  const handleClearChatHistory = () => {
    onUpdateVault((prev) => ({
      ...prev,
      chatHistory: [
        {
          ...WELCOME_MESSAGE,
          timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
        },
      ],
      updatedAt: new Date().toISOString(),
    }));
    setConfirmClearChat(false);
    showStatus("success", "चैट इतिहास साफ़ कर दिया गया। आपके सेव किए गए तथ्य और निर्देश सुरक्षित हैं।");
  };

  const updatedLabel = vault.updatedAt
    ? new Date(vault.updatedAt).toLocaleString("hi-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "अभी";

  return (
    <div className="space-y-6">
      {/* सारांश और बैकअप नियंत्रण */}
      <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <Brain className="w-5 h-5 text-[#EF4444]" />
            <h3 className="font-display text-lg font-semibold text-white">
              स्थायी AI स्मृति (IndexedDB + localStorage)
            </h3>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed max-w-2xl">
            यहाँ सहेजे गए सभी निर्देश, तथ्य और बातचीत पेज रीफ़्रेश करने के बाद भी सुरक्षित रहते हैं और हर Gemini अनुरोध के साथ अपने आप जुड़ जाते हैं।
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#CBD5E1] font-mono tabular-nums">
            <span>{vault.facts.length} सेव किए गए तथ्य</span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span>{vault.chatHistory.length} चैट संदेश</span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span className="text-[#94A3B8]">अंतिम अपडेट: {updatedLabel}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-4 py-2.5 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-semibold text-white flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#EF4444]" />
            <span>बैकअप डाउनलोड (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>बैकअप रीस्टोर (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>
      </section>

      {statusMessage && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-xs border ${
            statusMessage.type === "success"
              ? "bg-[#10B981]/10 border-[#10B981]/30 text-[#6EE7B7]"
              : "bg-[#EF4444]/10 border-[#EF4444]/30 text-[#FCA5A5]"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* बायाँ स्तंभ: स्थायी निर्देश + नया तथ्य जोड़ें */}
        <div className="xl:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveInstruction}
            className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4"
          >
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-white">
                स्थायी AI निर्देश (Custom Instructions)
              </h3>
              <p className="text-xs text-[#94A3B8]">
                AI को बताएँ कि आपके चैनल का अंदाज़, भाषा, दर्शक वर्ग या नियम क्या हैं।
              </p>
            </div>

            <textarea
              rows={5}
              value={instructionDraft}
              onChange={(e) => setInstructionDraft(e.target.value)}
              placeholder="उदाहरण: मेरा नाम राहुल है। मेरे टेक चैनल के लिए हमेशा तेज़ और सरल हिंदी में 60 सेकंड की Shorts स्क्रिप्ट लिखो और अंत में सब्सक्राइब करने के लिए अनोखा CTA दो।"
              className="w-full px-3.5 py-3 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none leading-relaxed resize-y"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                {instructionDraft.length} अक्षर
              </span>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {instructionSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>निर्देश सेव हो गए!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>निर्देश सेव करें</span>
                  </>
                )}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleAddFact}
            className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4"
          >
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-white">
                नई याद या तथ्य जोड़ें
              </h3>
              <p className="text-xs text-[#94A3B8]">
                आप सीधे चैट में भी बोल सकते हैं: “याद रखो कि मेरे वीडियो रात 8 बजे आते हैं।”
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="fact-category" className="block text-xs text-[#94A3B8] mb-1.5">
                  श्रेणी चुनें
                </label>
                <select
                  id="fact-category"
                  value={newFactCategory}
                  onChange={(e) => setNewFactCategory(e.target.value as MemoryCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
                >
                  {MEMORY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fact-text" className="block text-xs text-[#94A3B8] mb-1.5">
                  याद रखने योग्य बात लिखें
                </label>
                <textarea
                  id="fact-text"
                  rows={3}
                  value={newFactText}
                  onChange={(e) => setNewFactText(e.target.value)}
                  placeholder="जैसे: मेरे वीडियो का मुख्य विषय AI टूल्स और कमाई के आसान तरीके हैं।"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none resize-y"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!newFactText.trim()}
                className="px-4 py-2 rounded-lg bg-[#191D26] hover:bg-[#222836] disabled:opacity-45 border border-white/[0.1] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[#EF4444]" />
                <span>मेमोरी में जोड़ें</span>
              </button>
            </div>
          </form>
        </div>

        {/* दायाँ स्तंभ: सहेजे गए तथ्य + चैट इतिहास */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  सहेजे गए तथ्य और नियम
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  हर बार Gemini को भेजने से पहले ये सभी तथ्य सिस्टम प्रॉम्प्ट में जोड़े जाते हैं।
                </p>
              </div>
              <span className="text-xs font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                {vault.facts.length} तथ्य
              </span>
            </div>

            {vault.facts.length === 0 ? (
              <div className="rounded-lg bg-[#0B0D11] border border-white/[0.07] p-6 space-y-4">
                <p className="text-sm text-[#CBD5E1]">
                  अभी मेमोरी वॉल्ट में कोई अलग तथ्य सेव नहीं है। नीचे किसी उदाहरण पर क्लिक करें या बाईं ओर से अपना तथ्य जोड़ें:
                </p>
                <div className="space-y-2">
                  {EXAMPLE_FACTS.map((ex, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setNewFactCategory(ex.category);
                        setNewFactText(ex.text);
                      }}
                      className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#13161C] hover:bg-[#191D26] border border-white/[0.07] text-xs text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
                    >
                      <span className="text-[#EF4444] font-medium">{ex.category}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#475569]">·</span>
                      <span>{ex.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-[340px] overflow-y-auto pr-1">
                {vault.facts.map((fact) => (
                  <div
                    key={fact.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-medium text-[#FCA5A5]">{fact.category}</span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className="font-mono text-[#64748B] tabular-nums">{fact.createdAt}</span>
                      </div>
                      <p className="text-sm text-[#E2E8F0] leading-relaxed">{fact.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFact(fact.id)}
                      aria-label="तथ्य हटाएँ"
                      className="p-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-[#94A3B8] hover:text-[#EF4444] hover:border-[#EF4444]/40 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#EF4444]" />
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    स्थायी चैट इतिहास
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    Future Verse Ai के साथ आपकी पिछली बातचीत ब्राउज़र में स्थायी रूप से सुरक्षित रहती है।
                  </p>
                </div>
              </div>

              {!confirmClearChat ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearChat(true)}
                  disabled={vault.chatHistory.length <= 1}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0D11] border border-white/[0.08] hover:border-white/[0.2] disabled:opacity-40 text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>चैट इतिहास साफ़ करें</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearChatHistory}
                    className="px-3 py-1.5 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    हाँ, चैट हटाएँ
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-xs text-[#CBD5E1] cursor-pointer whitespace-nowrap"
                  >
                    रद्द करें
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-lg bg-[#0B0D11] border border-white/[0.06] divide-y divide-white/[0.06] max-h-[280px] overflow-y-auto">
              {[...vault.chatHistory].reverse().slice(0, 20).map((msg) => (
                <div key={msg.id} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className={msg.role === "user" ? "text-[#FCA5A5] font-medium" : "text-[#94A3B8] font-medium"}>
                      {msg.role === "user" ? "आप (क्रिएटर)" : "Future Verse Ai"}
                    </span>
                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{msg.text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
