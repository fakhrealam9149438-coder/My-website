import React, { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Film,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  ProjectStatus,
  SavedProject,
  StudioLanguage,
  StudioSettings,
} from "../types/studio";

interface ContentPlannerViewProps {
  projects: SavedProject[];
  settings: StudioSettings;
  latestRenderedVideo: { url: string; filename: string } | null;
  onUpdateProjects: (next: SavedProject[]) => void;
}

const STATUSES: ProjectStatus[] = ["Idea", "Scripted", "Rendered", "Scheduled", "Published"];

const STATUS_LABELS: Record<ProjectStatus, string> = {
  Idea: "आइडिया",
  Scripted: "स्क्रिप्ट तैयार",
  Rendered: "वीडियो तैयार",
  Scheduled: "शेड्यूल्ड",
  Published: "पब्लिश्ड",
};

const LANG_LABELS: Record<StudioLanguage, string> = {
  Hindi: "हिंदी",
  Hinglish: "हिंग्लिश",
  English: "इंग्लिश",
};

export const ContentPlannerView: React.FC<ContentPlannerViewProps> = ({
  projects,
  settings,
  latestRenderedVideo,
  onUpdateProjects,
}) => {
  const [filterStatus, setFilterStatus] = useState<"All" | ProjectStatus>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || "");
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newFormat, setNewFormat] = useState<"short" | "long">("short");
  const [newLang, setNewLang] = useState<StudioLanguage>(settings.language);
  const [newDate, setNewDate] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [copiedKey, setCopiedKey] = useState<"title" | "description" | "tags" | null>(null);

  const filtered = projects.filter((p) => {
    const matchStatus = filterStatus === "All" || p.status === filterStatus;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.topic.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q));
    return matchStatus && matchQuery;
  });

  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) || filtered[0] || projects[0];

  const handleStatusChange = (id: string, status: ProjectStatus) => {
    onUpdateProjects(projects.map((p) => (p.id === id ? { ...p, status } : p)));
  };

  const handleDelete = (id: string) => {
    const next = projects.filter((p) => p.id !== id);
    onUpdateProjects(next);
    if (selectedProjectId === id && next[0]) {
      setSelectedProjectId(next[0].id);
    }
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: SavedProject = {
      id: `proj-${Date.now()}`,
      title: newTitle.trim(),
      topic: newTitle.trim(),
      language: newLang,
      format: newFormat,
      status: "Idea",
      scheduledDate: newDate,
      description: "",
      tags: [],
      scriptText: "",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateProjects([item, ...projects]);
    setSelectedProjectId(item.id);
    setNewTitle("");
    setShowNewForm(false);
  };

  const downloadAssetsPack = (project: SavedProject) => {
    const content = [
      `शीर्षक (TITLE):\n${project.title}`,
      `\nफॉर्मेट: ${project.format === "short" ? "YouTube Short (9:16)" : "लॉन्ग वीडियो (16:9)"}`,
      `भाषा: ${LANG_LABELS[project.language]}`,
      `लक्ष्य तारीख: ${project.scheduledDate}`,
      `\nडिस्क्रिप्शन (DESCRIPTION):\n${project.description || "(डिस्क्रिप्शन जोड़ें)"}`,
      `\nटैग्स (TAGS):\n${project.tags.join(", ")}`,
      `\nस्क्रिप्ट (SCRIPT):\n${project.scriptText || "(अभी कोई स्क्रिप्ट सेव नहीं है)"}`,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `creatorbot-assets-${project.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyField = async (
    key: "title" | "description" | "tags",
    value: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      // अनदेखा करें
    }
  };

  const scheduledCount = projects.filter((p) => p.status === "Scheduled").length;
  const scriptedCount = projects.filter((p) => p.status === "Scripted" || p.status === "Rendered").length;
  const publishedCount = projects.filter((p) => p.status === "Published").length;

  return (
    <div className="space-y-6">
      {/* मुख्य संख्या पट्टी */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-5">
          <p className="text-xs text-[#94A3B8]">कुल वीडियो</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
            {projects.length}
          </p>
        </div>
        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-5">
          <p className="text-xs text-[#94A3B8]">बन रहे हैं</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
            {scriptedCount}
          </p>
        </div>
        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-5">
          <p className="text-xs text-[#94A3B8]">शेड्यूल्ड</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
            {scheduledCount}
          </p>
        </div>
        <div className="rounded-xl bg-[#13161C] border border-white/[0.08] p-5">
          <p className="text-xs text-[#94A3B8]">पब्लिश्ड</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
            {publishedCount}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* बायाँ कंटेंट पाइपलाइन टेबल */}
        <div className="xl:col-span-8 rounded-xl bg-[#13161C] border border-white/[0.08] overflow-hidden">
          <div className="p-5 border-b border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  वीडियो पाइपलाइन और लाइब्रेरी
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  आपके ब्राउज़र में सेव · किसी भी वीडियो पर क्लिक करके एक्सपोर्ट व कॉपी विकल्प देखें
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewForm((s) => !s)}
                className="px-3.5 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>नया आइडिया जोड़ें</span>
              </button>
            </div>

            {showNewForm && (
              <form
                onSubmit={handleAddProject}
                className="p-4 rounded-lg bg-[#0B0D11] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-12 gap-3"
              >
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="वीडियो का टाइटल या आइडिया लिखें..."
                  className="sm:col-span-6 px-3 py-2 rounded-lg bg-[#13161C] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
                />
                <select
                  value={newFormat}
                  onChange={(e) => setNewFormat(e.target.value as "short" | "long")}
                  className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-[#13161C] border border-white/[0.1] text-xs text-white"
                >
                  <option value="short">Short</option>
                  <option value="long">लॉन्ग</option>
                </select>
                <select
                  value={newLang}
                  onChange={(e) => setNewLang(e.target.value as StudioLanguage)}
                  className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-[#13161C] border border-white/[0.1] text-xs text-white"
                >
                  <option value="Hindi">हिंदी</option>
                  <option value="Hinglish">हिंग्लिश</option>
                  <option value="English">इंग्लिश</option>
                </select>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-[#13161C] border border-white/[0.1] text-xs font-mono text-white"
                />
                <div className="sm:col-span-12 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="px-3 py-1.5 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    रद्द करें
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-[#EF4444] text-xs font-medium text-white cursor-pointer"
                  >
                    सेव करें
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="टाइटल या टैग से खोजें..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-white placeholder:text-[#64748B] focus:border-[#EF4444] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-lg bg-[#0B0D11] border border-white/[0.06]">
                {(["All", ...STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      filterStatus === st
                        ? "bg-[#191D26] text-white"
                        : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {st === "All" ? "सभी" : STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm text-white font-medium">इस फ़िल्टर में कोई वीडियो नहीं मिला</p>
              <p className="text-xs text-[#94A3B8]">
                टाइटल व स्क्रिप्ट टैब से नया पैक बनाएँ या ऊपर नया आइडिया जोड़ें।
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.07] text-[11px] font-medium text-[#94A3B8]">
                    <th className="py-3 px-5">वीडियो टाइटल</th>
                    <th className="py-3 px-4 whitespace-nowrap">फॉर्मेट</th>
                    <th className="py-3 px-4 whitespace-nowrap">स्थिति</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">तारीख</th>
                    <th className="py-3 px-4 text-right">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {filtered.map((project) => {
                    const active = selectedProject?.id === project.id;
                    return (
                      <tr
                        key={project.id}
                        onClick={() => setSelectedProjectId(project.id)}
                        className={`transition-colors cursor-pointer ${
                          active ? "bg-[#191D26]" : "hover:bg-white/[0.025]"
                        }`}
                      >
                        <td className="py-3.5 px-5 max-w-[300px]">
                          <p className="font-medium text-white truncate">{project.title}</p>
                          <p className="text-[11px] text-[#94A3B8] mt-0.5">
                            {LANG_LABELS[project.language]} · {project.tags.length} टैग्स
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-[#CBD5E1] whitespace-nowrap">
                          {project.format === "short" ? "Short (9:16)" : "लॉन्ग (16:9)"}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={project.status}
                            onChange={(e) =>
                              handleStatusChange(project.id, e.target.value as ProjectStatus)
                            }
                            aria-label={`${project.title} की स्थिति बदलें`}
                            className="px-2 py-1 rounded bg-[#0B0D11] border border-white/[0.1] text-xs text-white focus:border-[#EF4444] focus:outline-none"
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                          {project.scheduledDate}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => downloadAssetsPack(project)}
                              aria-label="स्क्रिप्ट और एसेट्स डाउनलोड करें"
                              className="p-1.5 rounded text-[#94A3B8] hover:text-white cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(project.id)}
                              aria-label="प्रोजेक्ट हटाएँ"
                              className="p-1.5 rounded text-[#94A3B8] hover:text-[#F87171] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* दायाँ: एक्सपोर्ट और पब्लिश के लिए तैयार (Export & Publish Ready) */}
        <div className="xl:col-span-4 rounded-xl bg-[#13161C] border border-white/[0.08] p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              एक्सपोर्ट और पब्लिश के लिए तैयार
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              वीडियो व स्क्रिप्ट एसेट्स डाउनलोड करें और एक क्लिक में टाइटल, डिस्क्रिप्शन व टैग्स कॉपी करें
            </p>
          </div>

          {selectedProject ? (
            <div className="space-y-4">
              <div className="space-y-1 pb-3 border-b border-white/[0.07]">
                <p className="text-xs text-[#94A3B8]">चुना हुआ वीडियो</p>
                <p className="text-sm font-semibold text-white leading-snug">
                  {selectedProject.title}
                </p>
                <p className="text-xs text-[#64748B]">
                  {LANG_LABELS[selectedProject.language]} · {STATUS_LABELS[selectedProject.status]} · {selectedProject.scheduledDate}
                </p>
              </div>

              {/* वीडियो और एसेट्स डाउनलोड बटन */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#CBD5E1]">वीडियो और एसेट्स डाउनलोड करें</p>

                {latestRenderedVideo ? (
                  <div className="p-3.5 rounded-lg bg-[#0B0D11] border border-white/[0.08] space-y-2.5">
                    <video
                      src={latestRenderedVideo.url}
                      controls
                      className="w-full max-h-44 rounded bg-black"
                    />
                    <a
                      href={latestRenderedVideo.url}
                      download={latestRenderedVideo.filename}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
                    >
                      <Film className="w-4 h-4" />
                      <span>मोशन वीडियो डाउनलोड करें (.webm)</span>
                    </a>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-[#0B0D11] border border-white/[0.07] text-xs text-[#94A3B8]">
                    मोशन वीडियो मेकर में वीडियो एक्सपोर्ट करने के बाद वह यहाँ डाउनलोड के लिए दिखेगा।
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => downloadAssetsPack(selectedProject)}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>वीडियो स्क्रिप्ट और एसेट्स डाउनलोड करें (.txt)</span>
                </button>
              </div>

              {/* एक-क्लिक कॉपी बटन */}
              <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
                <p className="text-xs font-medium text-[#CBD5E1]">YouTube Studio के लिए तुरंत कॉपी करें</p>

                <button
                  type="button"
                  onClick={() => handleCopyField("title", selectedProject.title)}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-medium text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span>टाइटल कॉपी करें</span>
                  {copiedKey === "title" ? (
                    <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      <span>कॉपी हो गया!</span>
                    </span>
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopyField(
                      "description",
                      selectedProject.description || selectedProject.title
                    )
                  }
                  className="w-full py-2.5 px-4 rounded-lg bg-[#191D26] hover:bg-[#222836] border border-white/[0.1] text-xs font-medium text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span>डिस्क्रिप्शन कॉपी करें</span>
                  {copiedKey === "description" ? (
                    <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      <span>कॉपी हो गया!</span>
                    </span>
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopyField("tags", selectedProject.tags.join(", "))
                  }
                  disabled={selectedProject.tags.length === 0}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#191D26] hover:bg-[#222836] disabled:opacity-50 border border-white/[0.1] text-xs font-medium text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span>टैग्स कॉपी करें ({selectedProject.tags.length})</span>
                  {copiedKey === "tags" ? (
                    <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      <span>कॉपी हो गया!</span>
                    </span>
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              एसेट्स डाउनलोड या कॉपी करने के लिए टेबल से कोई वीडियो चुनें।
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
