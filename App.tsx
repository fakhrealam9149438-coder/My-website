import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Box,
  Brain,
  CalendarCheck,
  Clapperboard,
  FileText,
  Image as ImageIcon,
  Lock,
  Menu,
  Settings as SettingsIcon,
  X,
} from "lucide-react";
import {
  AssistantAction,
  DEFAULT_4D_FX,
  DEFAULT_FACE_LOCK,
  DEFAULT_SETTINGS,
  DEMO_VIDEO_SCENES,
  FaceLockProfile,
  INITIAL_4D_SCENES,
  INITIAL_SAVED_PROJECTS,
  MemoryVaultData,
  MetadataResult,
  SavedProject,
  Scene4DFxState,
  Scene4DItem,
  StudioLanguage,
  StudioSettings,
  StudioTab,
  ThumbnailConfig,
  ThumbnailHook,
  VideoScene,
} from "./types/studio";
import {
  load4DFx,
  load4DScenes,
  loadFaceLock,
  loadSavedProjects,
  loadStudioSettings,
  resetStudioStorage,
  save4DFx,
  save4DScenes,
  saveFaceLock,
  saveProjects,
  saveStudioSettings,
} from "./utils/storage";
import {
  loadMemoryVaultFromIndexedDB,
  loadMemoryVaultSync,
  saveMemoryVault,
} from "./utils/memoryVault";
import { PinLockScreen } from "./components/PinLockScreen";
import { SettingsModal } from "./components/SettingsModal";
import { VoiceAssistantView } from "./components/VoiceAssistantView";
import { MetadataGeneratorView } from "./components/MetadataGeneratorView";
import { MotionVideoMakerView } from "./components/MotionVideoMakerView";
import { Scene4DBuilderView } from "./components/Scene4DBuilderView";
import { ThumbnailStudioView } from "./components/ThumbnailStudioView";
import { ContentPlannerView } from "./components/ContentPlannerView";
import { MemoryVaultView } from "./components/MemoryVaultView";

const NAV_ITEMS: Array<{
  id: StudioTab;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "assistant",
    label: "AI वॉइस असिस्टेंट",
    shortLabel: "असिस्टेंट",
    subtitle: "हिंदी में आमने-सामने बात करें और आवाज़ से स्टूडियो के टूल्स चलाएँ",
    icon: Bot,
  },
  {
    id: "metadata",
    label: "टाइटल और स्क्रिप्ट",
    shortLabel: "स्क्रिप्ट",
    subtitle: "5 वायरल टाइटल, SEO डिस्क्रिप्शन, टैग्स और 60-सेकंड की स्क्रिप्ट तैयार करें",
    icon: FileText,
  },
  {
    id: "video",
    label: "मोशन वीडियो मेकर",
    shortLabel: "वीडियो",
    subtitle: "बिना वॉटरमार्क के ब्राउज़र में YouTube Shorts और मोशन वीडियो बनाएँ",
    icon: Clapperboard,
  },
  {
    id: "scene4d",
    label: "20s 3D/4D स्टूडियो",
    shortLabel: "3D/4D",
    subtitle: "चेहरा लॉक (Face Lock), 2 जुड़े 10s प्रॉम्प्ट, +20s एक्सटेंशन और 4D लाइव डेप्थ FX",
    icon: Box,
  },
  {
    id: "thumbnail",
    label: "थंबनेल स्टूडियो",
    shortLabel: "थंबनेल",
    subtitle: "1280×720 हाई-कंट्रास्ट थंबनेल डिज़ाइन करें और फ़ीड प्रिव्यू देखें",
    icon: ImageIcon,
  },
  {
    id: "planner",
    label: "प्लानर और एक्सपोर्ट हब",
    shortLabel: "एक्सपोर्ट",
    subtitle: "वीडियो की स्थिति मैनेज करें, एसेट्स डाउनलोड करें और एक क्लिक में कॉपी करें",
    icon: CalendarCheck,
  },
  {
    id: "memory",
    label: "मेमोरी वॉल्ट (Memory)",
    shortLabel: "मेमोरी",
    subtitle: "स्थायी चैट इतिहास, AI निर्देश, याद रखे गए तथ्य और .json बैकअप व रीस्टोर",
    icon: Brain,
  },
];

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(() => loadStudioSettings());
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !loadStudioSettings().lockOnStartup);
  const [activeTab, setActiveTab] = useState<StudioTab>("assistant");
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [metadataResult, setMetadataResult] = useState<MetadataResult | null>(null);
  const [metadataSeedTopic, setMetadataSeedTopic] = useState<string>("");
  const [metadataSeedFormat, setMetadataSeedFormat] = useState<"short" | "long">("short");
  const [metadataAutoKey, setMetadataAutoKey] = useState<number>(0);

  const [videoScenes, setVideoScenes] = useState<VideoScene[]>(DEMO_VIDEO_SCENES);
  const [latestRenderedVideo, setLatestRenderedVideo] = useState<{
    url: string;
    filename: string;
  } | null>(null);

  const [thumbnailConfig, setThumbnailConfig] = useState<ThumbnailConfig>({
    headline: "5 फ्री AI टूल्स",
    subline: "बिना एक रुपया खर्च किए",
    callout: "2026 क्रिएटर गाइड",
    layout: "split",
    backdropId: "creator-desk",
    accentColor: "#EF4444",
    textColor: "#FFFFFF",
    vignette: 0.65,
    fontSize: 104,
    previewTitle: "5 मुफ्त AI टूल्स जो आपकी पूरी एडिटिंग टीम का काम करेंगे",
  });

  const [projects, setProjects] = useState<SavedProject[]>(() => loadSavedProjects());
  const [memoryVault, setMemoryVault] = useState<MemoryVaultData>(() => loadMemoryVaultSync());
  const [faceLock, setFaceLock] = useState<FaceLockProfile>(() => loadFaceLock());
  const [scenes4D, setScenes4D] = useState<Scene4DItem[]>(() => load4DScenes());
  const [fx4D, setFx4D] = useState<Scene4DFxState>(() => load4DFx());

  useEffect(() => {
    let active = true;
    loadMemoryVaultFromIndexedDB().then((idbVault) => {
      if (!active || !idbVault) return;
      setMemoryVault((curr) => {
        const currScore =
          curr.facts.length * 10 + curr.chatHistory.length + (curr.customInstruction ? 5 : 0);
        const idbScore =
          idbVault.facts.length * 10 + idbVault.chatHistory.length + (idbVault.customInstruction ? 5 : 0);
        if (idbVault.updatedAt >= curr.updatedAt || idbScore > currScore) {
          return idbVault;
        }
        return curr;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const updateMemoryVault = useCallback(
    (updater: (prev: MemoryVaultData) => MemoryVaultData) => {
      setMemoryVault((prev) => {
        const next = updater(prev);
        void saveMemoryVault(next);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    saveStudioSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveFaceLock(faceLock);
  }, [faceLock]);

  useEffect(() => {
    save4DScenes(scenes4D);
  }, [scenes4D]);

  useEffect(() => {
    save4DFx(fx4D);
  }, [fx4D]);

  const handleSaveSettings = (next: StudioSettings) => {
    setSettings(next);
  };

  const handleLanguageChange = (lang: StudioLanguage) => {
    setSettings((prev) => ({ ...prev, language: lang }));
  };

  const handleVoiceNameChange = (voiceName: string) => {
    setSettings((prev) => ({ ...prev, voiceName }));
  };

  const handleResetAll = () => {
    resetStudioStorage();
    setSettings(DEFAULT_SETTINGS);
    setProjects(INITIAL_SAVED_PROJECTS);
    setVideoScenes(DEMO_VIDEO_SCENES);
    setFaceLock(DEFAULT_FACE_LOCK);
    setScenes4D(INITIAL_4D_SCENES);
    setFx4D(DEFAULT_4D_FX);
    setMetadataResult(null);
  };

  const handleAssistantAction = (action: AssistantAction) => {
    if (action.type === "open_tab" && action.tab) {
      setActiveTab(action.tab);
      return;
    }

    if (action.type === "generate_metadata") {
      setActiveTab("metadata");
      if (action.topic) {
        setMetadataSeedTopic(action.topic);
        setMetadataSeedFormat(action.format || "short");
        setMetadataAutoKey((k) => k + 1);
      }
      return;
    }

    if (action.type === "create_video_scenes") {
      if (action.topic) {
        const topicHeadline = action.topic.slice(0, 36);
        setVideoScenes([
          {
            id: `voice-scene-1-${Date.now()}`,
            headline: topicHeadline,
            caption: "पहले 3 सेकंड में दर्शकों का ध्यान खींचें",
            durationSec: 4,
            accentColor: "#EF4444",
            bgPresetId: "crimson-beam",
            motionStyle: "kinetic",
          },
          {
            id: `voice-scene-2-${Date.now()}`,
            headline: "सबसे ज़रूरी बात",
            caption: `${action.topic} से क्रिएटर का समय कैसे बचता है`,
            durationSec: 4,
            accentColor: "#F59E0B",
            bgPresetId: "creator-desk",
            motionStyle: "spotlight",
          },
          {
            id: `voice-scene-3-${Date.now()}`,
            headline: "चैनल सब्सक्राइब करें",
            caption: `रोज़ नए आइडिया के लिए ${settings.channelName} से जुड़ें`,
            durationSec: 3,
            accentColor: "#10B981",
            bgPresetId: "stage-spotlight",
            motionStyle: "pulse",
          },
        ]);
      }
      setActiveTab("video");
    }
  };

  const handleSendScriptToVideo = (scenes: VideoScene[]) => {
    setVideoScenes(scenes);
    setActiveTab("video");
  };

  const handleSendHookToThumbnail = (hook: ThumbnailHook, title: string) => {
    setThumbnailConfig((prev) => ({
      ...prev,
      headline: hook.headline,
      subline: hook.subline,
      previewTitle: title,
    }));
    setActiveTab("thumbnail");
  };

  const handleSaveProject = (project: SavedProject) => {
    setProjects((prev) => [project, ...prev]);
  };

  if (!isUnlocked) {
    return (
      <PinLockScreen
        expectedPin={settings.pin}
        channelName={settings.channelName}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const langLabel =
    settings.language === "Hindi"
      ? "हिंदी"
      : settings.language === "Hinglish"
      ? "हिंग्लिश"
      : "इंग्लिश";

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F5F7] flex">
      {/* डेस्कटॉप साइडबार */}
      <aside className="hidden lg:flex lg:w-[248px] shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#0E1117] sticky top-0 h-screen">
        <div className="p-5 space-y-8">
          <div className="flex items-center gap-3 px-1">
            <div className="w-8 h-8 rounded-lg bg-[#EF4444] flex items-center justify-center text-white font-display font-bold text-base shrink-0">
              C
            </div>
            <span className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap">
              CreatorBot Studio
            </span>
          </div>

          <nav className="space-y-1" aria-label="स्टूडियो टूल्स">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-[#191D26] text-white"
                      : "text-[#94A3B8] hover:text-white hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? "text-[#EF4444]" : "text-[#64748B]"}`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/[0.07] space-y-2">
          <div className="px-2 pb-2">
            <p className="text-xs font-medium text-white truncate">{settings.channelName}</p>
            <p className="text-[11px] text-[#64748B] truncate">
              {langLabel} · पब्लिक स्टूडियो
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#CBD5E1] hover:text-white hover:bg-white/[0.05] flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <SettingsIcon className="w-4 h-4 text-[#64748B]" />
            <span>स्टूडियो सेटिंग्स</span>
          </button>
          <button
            type="button"
            onClick={() => setIsUnlocked(false)}
            className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#94A3B8] hover:text-white hover:bg-white/[0.05] flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4 text-[#64748B]" />
            <span>स्टूडियो लॉक करें</span>
          </button>
        </div>
      </aside>

      {/* मोबाइल मेन्यू ड्रॉअर */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] bg-[#0E1117] border-r border-white/[0.08] p-5 flex flex-col justify-between h-full">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-semibold text-white">
                  CreatorBot Studio
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="मेन्यू बंद करें"
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 ${
                        active ? "bg-[#191D26] text-white" : "text-[#94A3B8]"
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? "text-[#EF4444]" : "text-[#64748B]"}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-white/[0.08] space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#CBD5E1] flex items-center gap-2.5"
              >
                <SettingsIcon className="w-4 h-4" />
                <span>स्टूडियो सेटिंग्स</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsUnlocked(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#94A3B8] flex items-center gap-2.5"
              >
                <Lock className="w-4 h-4" />
                <span>स्टूडियो लॉक करें</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* मुख्य स्टूडियो क्षेत्र */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-8 border-b border-white/[0.08] bg-[#0B0D11]/95 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="नेविगेशन मेन्यू खोलें"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#CBD5E1] hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#64748B] whitespace-nowrap">स्टूडियो</span>
              <span className="hidden sm:inline text-[#475569]">/</span>
              <h1 className="font-display font-semibold text-white truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-[#13161C] hover:bg-[#191D26] border border-white/[0.1] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              सेटिंग्स
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1360px] w-full mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                {currentNav.label}
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1">{currentNav.subtitle}</p>
            </div>
          </div>

          {activeTab === "assistant" && (
            <VoiceAssistantView
              settings={settings}
              memoryVault={memoryVault}
              onUpdateMemoryVault={updateMemoryVault}
              onOpenMemoryVault={() => setActiveTab("memory")}
              onChangeLanguage={handleLanguageChange}
              onChangeVoiceName={handleVoiceNameChange}
              onExecuteAction={handleAssistantAction}
            />
          )}

          {activeTab === "metadata" && (
            <MetadataGeneratorView
              settings={settings}
              memoryVault={memoryVault}
              initialTopic={metadataSeedTopic}
              initialFormat={metadataSeedFormat}
              autoTriggerKey={metadataAutoKey}
              result={metadataResult}
              onResultChange={setMetadataResult}
              onSendToVideoMaker={handleSendScriptToVideo}
              onSendToThumbnail={handleSendHookToThumbnail}
              onSaveProject={handleSaveProject}
            />
          )}

          {activeTab === "video" && (
            <MotionVideoMakerView
              scenes={videoScenes}
              defaultAspect={settings.defaultAspect}
              channelName={settings.channelName}
              onScenesChange={setVideoScenes}
              onVideoRendered={(url, filename) => setLatestRenderedVideo({ url, filename })}
            />
          )}

          {activeTab === "scene4d" && (
            <Scene4DBuilderView
              settings={settings}
              memoryVault={memoryVault}
              faceLock={faceLock}
              scenes={scenes4D}
              fx={fx4D}
              onChangeFaceLock={setFaceLock}
              onChangeScenes={setScenes4D}
              onChangeVoiceName={handleVoiceNameChange}
              onToggleFx={(key) => setFx4D((prev) => ({ ...prev, [key]: !prev[key] }))}
              onVideoRendered={(url, filename) => setLatestRenderedVideo({ url, filename })}
            />
          )}

          {activeTab === "thumbnail" && (
            <ThumbnailStudioView
              config={thumbnailConfig}
              channelName={settings.channelName}
              onChange={setThumbnailConfig}
            />
          )}

          {activeTab === "planner" && (
            <ContentPlannerView
              projects={projects}
              settings={settings}
              latestRenderedVideo={latestRenderedVideo}
              onUpdateProjects={setProjects}
            />
          )}

          {activeTab === "memory" && (
            <MemoryVaultView
              vault={memoryVault}
              onUpdateVault={updateMemoryVault}
            />
          )}
        </main>
      </div>

      {/* मोबाइल बॉटम नेविगेशन बार */}
      <nav
        aria-label="मोबाइल स्टूडियो टैब"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#0E1117]/95 backdrop-blur-sm border-t border-white/[0.08] grid grid-cols-7"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? "text-white" : "text-[#64748B]"
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? "text-[#EF4444]" : ""}`} />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* सेटिंग्स मोडल */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onResetAll={handleResetAll}
      />
    </div>
  );
}
