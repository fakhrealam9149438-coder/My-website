export type StudioTab = "assistant" | "metadata" | "video" | "scene4d" | "thumbnail" | "planner" | "memory";

export type StudioLanguage = "Hindi" | "Hinglish" | "English";

export type MemoryCategory = "निर्देश" | "चैनल तथ्य" | "पसंद" | "संदर्भ";

export interface MemoryFact {
  id: string;
  text: string;
  category: MemoryCategory;
  createdAt: string;
}

export interface MemoryVaultData {
  customInstruction: string;
  facts: MemoryFact[];
  chatHistory: ChatMessage[];
  updatedAt: string;
}

export type CompanionMood = "neutral" | "happy" | "excited" | "focused" | "listening" | "thinking";

export interface StudioSettings {
  pin: string;
  lockOnStartup: boolean;
  language: StudioLanguage;
  voiceName: string;
  speechRate: number;
  speechPitch: number;
  autoSpeak: boolean;
  channelName: string;
  channelNiche: string;
  defaultAspect: "9:16" | "16:9";
}

export interface AssistantAction {
  type: "none" | "open_tab" | "generate_metadata" | "create_video_scenes";
  tab?: StudioTab;
  topic?: string;
  format?: "short" | "long";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  ideas?: string[];
  actionLabel?: string;
  savedFactNote?: string;
}

export interface GeneratedTitle {
  title: string;
  angle: string;
  whyItWorks: string;
}

export interface ScriptScene {
  timecode: string;
  section: string;
  visualCue: string;
  narration: string;
  onScreenText: string;
}

export interface ThumbnailHook {
  headline: string;
  subline: string;
  visualIdea: string;
}

export interface MetadataResult {
  topic: string;
  language: StudioLanguage;
  format: "short" | "long";
  tone: string;
  titles: GeneratedTitle[];
  description: string;
  tags: string[];
  script: {
    totalDuration: string;
    pacingNote: string;
    scenes: ScriptScene[];
  };
  thumbnailHooks: ThumbnailHook[];
}

export type MotionStyle = "kinetic" | "pulse" | "grid" | "spotlight";

export interface VideoScene {
  id: string;
  headline: string;
  caption: string;
  durationSec: number;
  accentColor: string;
  bgPresetId: string;
  customImageUrl?: string;
  motionStyle: MotionStyle;
}

export interface ThumbnailConfig {
  headline: string;
  subline: string;
  callout: string;
  layout: "split" | "center" | "bottom" | "versus";
  backdropId: string;
  customImageUrl?: string;
  accentColor: string;
  textColor: string;
  vignette: number;
  fontSize: number;
  previewTitle: string;
}

export type ProjectStatus = "Idea" | "Scripted" | "Rendered" | "Scheduled" | "Published";

export interface SavedProject {
  id: string;
  title: string;
  topic: string;
  language: StudioLanguage;
  format: "short" | "long";
  status: ProjectStatus;
  scheduledDate: string;
  description: string;
  tags: string[];
  scriptText: string;
  createdAt: string;
}

export interface StudioBackdrop {
  id: string;
  label: string;
  src?: string;
  gradient: [string, string, string];
}

export const STUDIO_BACKDROPS: StudioBackdrop[] = [
  {
    id: "creator-desk",
    label: "क्रिएटर डेस्क",
    src: "/src/assets/images/backdrop_creator_desk_1797391926718.jpg",
    gradient: ["#141820", "#1E1A18", "#0A0C10"],
  },
  {
    id: "crimson-beam",
    label: "लाल लाइट बीम",
    src: "/src/assets/images/backdrop_crimson_beam_1797391929324.jpg",
    gradient: ["#191014", "#2B1115", "#0B0D11"],
  },
  {
    id: "stage-spotlight",
    label: "स्पॉटलाइट स्टेज",
    src: "/src/assets/images/backdrop_stage_spotlight_1797391926828.jpg",
    gradient: ["#161920", "#222732", "#090B0E"],
  },
  {
    id: "obsidian-amber",
    label: "डार्क एम्बर",
    gradient: ["#0D0F14", "#231912", "#090B0E"],
  },
  {
    id: "slate-cobalt",
    label: "कोबाल्ट स्लेट",
    gradient: ["#0C111D", "#152238", "#080B12"],
  },
  {
    id: "emerald-studio",
    label: "एमरल्ड डार्क",
    gradient: ["#0B1311", "#122620", "#080C0B"],
  },
];

export const DEFAULT_SETTINGS: StudioSettings = {
  pin: "1234",
  lockOnStartup: false,
  language: "Hindi",
  voiceName: "",
  speechRate: 1.0,
  speechPitch: 0.85,
  autoSpeak: true,
  channelName: "CreatorBot Studio",
  channelNiche: "टेक, एआई और यूट्यूब क्रिएटर टिप्स",
  defaultAspect: "9:16",
};

export const DEMO_METADATA_RESULT: MetadataResult = {
  topic: "2026 में हर सोलो यूट्यूबर के लिए 5 मुफ्त एआई टूल्स",
  language: "Hindi",
  format: "short",
  tone: "उत्साही और तेज़",
  titles: [
    {
      title: "5 मुफ्त AI टूल्स जो आपकी पूरी एडिटिंग टीम का काम करेंगे",
      angle: "सीधा फ़ायदा",
      whyItWorks: "बिना पैसे खर्च किए बड़े काम होने का वादा तुरंत ध्यान खींचता है।",
    },
    {
      title: "मैनुअल एडिटिंग बंद करें: 2026 के 5 बेस्ट फ्री AI टूल्स",
      angle: "पैटर्न इंटरप्ट",
      whyItWorks: "शुरुआती शब्दों में क्रिएटर की असली परेशानी पर सीधा वार करता है।",
    },
    {
      title: "मैंने फ्री AI से सिर्फ 4 मिनट में 60 सेकंड का Short बनाया!",
      angle: "समय की बचत",
      whyItWorks: "कम समय का पक्का प्रमाण दर्शकों में जानने की उत्सुकता जगाता है।",
    },
    {
      title: "सोलो यूट्यूबर्स का सीक्रेट स्टैक (100% बिल्कुल मुफ्त)",
      angle: "सीक्रेट हुक",
      whyItWorks: "बिना पेड सब्सक्रिप्शन वाले अंदरूनी तरीकों की जिज्ञासा बढ़ाता है।",
    },
    {
      title: "इन 5 फ्री टूल्स ने मेरे Shorts का रिटेंशन दोगुना कर दिया",
      angle: "परिणाम आधारित",
      whyItWorks: "सीधे व्यूज़ और रिटेंशन बढ़ने की बात क्रिएटर्स को क्लिक करने पर मजबूर करती है।",
    },
  ],
  description:
    "क्या आप भी एक वीडियो की स्क्रिप्ट, एडिटिंग और थंबनेल बनाने में 6 घंटे लगा देते हैं? इस 60 सेकंड के वीडियो में जानिए वो 5 मुफ्त AI टूल्स जिनसे आप 10 मिनट में पूरा YouTube Short तैयार कर सकते हैं।\n\nइस वीडियो में आप सीखेंगे:\n0:00 शुरुआती 3-सेकंड का वायरल हुक\n0:06 ऑटोमेटिक टाइटल और स्क्रिप्ट बनाना\n0:22 बिना भारी सॉफ्टवेयर के मोशन वीडियो बनाना\n0:42 मोबाइल स्क्रीन पर चमकने वाला थंबनेल डिज़ाइन\n\nअगर पूरा गाइड चाहिए तो कमेंट में 'STACK' लिखें और चैनल को सब्सक्राइब ज़रूर करें।",
  tags: [
    "youtube shorts tips hindi",
    "free ai tools 2026",
    "youtube creator workflow",
    "ai script generator hindi",
    "youtube viral titles",
    "faceless youtube shorts",
    "free motion video maker",
    "shorts retention kaise badhaye",
    "creatorbot studio",
    "thumbnail design hindi",
    "indian youtuber tools",
    "youtube growth 2026",
  ],
  script: {
    totalDuration: "58 सेकंड",
    pacingNote: "हर 3–4 सेकंड में स्क्रीन टेक्स्ट बदलें ताकि दर्शक वीडियो बीच में न छोड़ें।",
    scenes: [
      {
        timecode: "0:00 – 0:06",
        section: "हुक (शुरुआत)",
        visualCue: "डार्क स्टूडियो डेस्क शॉट के साथ स्क्रीन के बीच में बड़ा लाल टेक्स्ट आए।",
        narration: "अब रोज़ YouTube Shorts डालने के लिए आपको महंगी एडिटिंग टीम रखने की कोई ज़रूरत नहीं है।",
        onScreenText: "6 घंटे एडिटिंग बंद करो",
      },
      {
        timecode: "0:06 – 0:18",
        section: "टूल 1: स्क्रिप्ट व टाइटल",
        visualCue: "5 क्लिकेबल टाइटल कार्ड्स तेज़ी से स्क्रीन पर उभरते हुए दिखाएँ।",
        narration: "सबसे पहले अपने टॉपिक से AI की मदद से 5 वायरल टाइटल और सटीक 60-सेकंड की स्क्रिप्ट लॉक करें।",
        onScreenText: "1. पहले वायरल हुक लॉक करें",
      },
      {
        timecode: "0:18 – 0:34",
        section: "टूल 2: मोशन कैनवास",
        visualCue: "चलते हुए टेक्स्ट स्लाइड्स और नीचे लाइव ऑडियो वेवफॉर्म।",
        narration: "दूसरा, उन स्क्रिप्ट लाइनों को सीधे अपने ब्राउज़र में एनिमेटेड मोशन वीडियो में बदलें — बिना किसी वॉटरमार्क के।",
        onScreenText: "2. ब्राउज़र से मोशन वीडियो",
      },
      {
        timecode: "0:34 – 0:48",
        section: "टूल 3: थंबनेल जांच",
        visualCue: "मोबाइल फ़ीड साइज पर हाई-कंट्रास्ट थंबनेल का प्रिव्यू।",
        narration: "तीसरा, अपना 3-शब्दों का थंबनेल असली मोबाइल फ़ीड साइज में जांचें ताकि हर कोई आधे सेकंड में पढ़ सके।",
        onScreenText: "3. 3-शब्द थंबनेल टेस्ट",
      },
      {
        timecode: "0:48 – 0:58",
        section: "निष्कर्ष और CTA",
        visualCue: "स्पॉटलाइट फ्रेम के साथ सब्सक्राइब बटन संकेत।",
        narration: "पूरा अपलोड पैक सिर्फ दस मिनट में तैयार है। वीडियो सेव करें और रोज़ ऐसी ट्रिक्स के लिए सब्सक्राइब करें।",
        onScreenText: "10 मिनट में वीडियो तैयार",
      },
    ],
  },
  thumbnailHooks: [
    {
      headline: "5 फ्री AI टूल्स",
      subline: "बिना एक रुपया खर्च किए",
      visualIdea: "डार्क क्रिएटर डेस्क के ऊपर सफेद बड़ा हिंदी टेक्स्ट और लाल कॉलआउट बॉक्स।",
    },
    {
      headline: "4 मिनट में SHORT",
      subline: "कोई एडिटिंग टीम नहीं",
      visualIdea: "स्पॉटलाइट स्टेज बैकग्राउंड पर चमकता नंबर और साफ लेआउट।",
    },
    {
      headline: "एडिटिंग बंद!",
      subline: "2026 क्रिएटर तरीका",
      visualIdea: "तिरछी लाल लाइट के सामने बोल्ड अक्षरों में थंबनेल लॉकअप।",
    },
  ],
};

export const DEMO_VIDEO_SCENES: VideoScene[] = [
  {
    id: "scene-1",
    headline: "6 घंटे एडिटिंग बंद करो",
    caption: "सीधे अपने ब्राउज़र से रोज़ YouTube Shorts बनाएँ",
    durationSec: 4,
    accentColor: "#EF4444",
    bgPresetId: "crimson-beam",
    motionStyle: "kinetic",
  },
  {
    id: "scene-2",
    headline: "1. वायरल हुक तैयार करें",
    caption: "कुछ ही सेकंड में 5 क्लिकेबल टाइटल और 60s स्क्रिप्ट पाएँ",
    durationSec: 4,
    accentColor: "#F59E0B",
    bgPresetId: "creator-desk",
    motionStyle: "spotlight",
  },
  {
    id: "scene-3",
    headline: "2. मोशन वीडियो एक्सपोर्ट",
    caption: "बिना वॉटरमार्क के स्मूथ 60fps एनिमेशन वीडियो डाउनलोड करें",
    durationSec: 4,
    accentColor: "#10B981",
    bgPresetId: "stage-spotlight",
    motionStyle: "grid",
  },
  {
    id: "scene-4",
    headline: "अभी सब्सक्राइब करें",
    caption: "हर हफ्ते आसान और तेज़ क्रिएटर वर्कफ़्लो सीखें",
    durationSec: 3,
    accentColor: "#EF4444",
    bgPresetId: "obsidian-amber",
    motionStyle: "pulse",
  },
];

export const INITIAL_SAVED_PROJECTS: SavedProject[] = [
  {
    id: "proj-1",
    title: "5 मुफ्त AI टूल्स जो आपकी पूरी एडिटिंग टीम का काम करेंगे",
    topic: "सोलो यूट्यूबर्स के लिए मुफ्त एआई टूल्स 2026",
    language: "Hindi",
    format: "short",
    status: "Scheduled",
    scheduledDate: "2026-12-18",
    description: DEMO_METADATA_RESULT.description,
    tags: DEMO_METADATA_RESULT.tags,
    scriptText: DEMO_METADATA_RESULT.script.scenes
      .map((s) => `[${s.timecode}] ${s.section}: ${s.narration}`)
      .join("\n"),
    createdAt: "2026-12-15",
  },
  {
    id: "proj-2",
    title: "YouTube Shorts वायरल करने के 3 असरदार हुक्स (2026)",
    topic: "हिंदी में YouTube Shorts वायरल करने के तरीके",
    language: "Hindi",
    format: "short",
    status: "Scripted",
    scheduledDate: "2026-12-20",
    description:
      "अगर आपके YouTube Shorts 500 व्यूज़ पर अटक जाते हैं, तो पहले 3 सेकंड का हुक बदलना सबसे ज़रूरी है। इस 60-सेकंड वीडियो में जानिए 3 ऐसे आज़माए हुए तरीके जो रिटेंशन दोगुना कर देते हैं।\n\n#YouTubeShorts #CreatorTips #HindiCreator #YouTubeGrowth",
    tags: [
      "youtube shorts viral",
      "hindi youtube tips",
      "shorts retention trick",
      "creatorbot studio",
      "youtube growth 2026",
    ],
    scriptText:
      "[0:00–0:05] हुक: आपके Shorts 500 व्यूज़ पर क्यों रुक जाते हैं? असली वजह एडिटिंग नहीं, पहले 3 सेकंड हैं।\n[0:05–0:25] टिप 1: कभी भी 'नमस्ते दोस्तों' से शुरू मत करो — सीधे सवाल या नतीजा दिखाओ।\n[0:25–0:45] टिप 2: हर 4 सेकंड में स्क्रीन पर बड़ा टेक्स्ट बदलते रहो ताकि दर्शक स्क्रॉल न करें।\n[0:45–0:60] CTA: इस ट्रिक को आज के Short में अपनाएँ और चैनल सब्सक्राइब करें।",
    createdAt: "2026-12-14",
  },
  {
    id: "proj-3",
    title: "कम बजट में फेसलेस चैनल के लिए बेस्ट डेस्क और माइक सेटअप",
    topic: "यूट्यूब वॉइसओवर के लिए कम बजट होम स्टूडियो सेटअप",
    language: "Hindi",
    format: "long",
    status: "Idea",
    scheduledDate: "2026-12-23",
    description:
      "साफ़ वॉइसओवर और तेज़ वीडियो प्रोडक्शन के लिए किफ़ायती होम स्टूडियो डेस्क सेटअप की पूरी जानकारी।",
    tags: ["डेस्क सेटअप", "फेसलेस यूट्यूब", "माइक सेटअप", "क्रिएटर डेस्क"],
    scriptText:
      "[0:00–0:45] परिचय: महंगे कैमरे से ज़्यादा ज़रूरी साफ़ आवाज़ क्यों होती है।\n[0:45–3:00] माइक और बूम आर्म की सही जगह।\n[3:00–6:00] सिंगल लाइट और डार्क बैकग्राउंड सेटअप।",
    createdAt: "2026-12-12",
  },
];

export type Scene3DStyle =
  | "Pixar 3D Cinematic"
  | "Unreal Engine 5 Hyper-Real"
  | "Anime 3D Stylized"
  | "Cyberpunk 3D Neon";

export interface FaceLockProfile {
  characterName: string;
  faceDetails: string;
  outfit: string;
  style3D: Scene3DStyle;
  setting: string;
  framing: string;
  referenceImageUrl?: string;
}

export interface Scene4DFxState {
  rain: boolean;
  sparks: boolean;
  fog: boolean;
  flare: boolean;
  shake: boolean;
  subtitles3d: boolean;
}

export interface Scene4DSubtitle {
  startSec: number;
  endSec: number;
  text: string;
}

export interface Scene4DItem {
  id: string;
  sceneNumber: number;
  titleHi: string;
  storyBeatHi: string;
  hindiVoiceover: string;
  cameraMoveHi: string;
  promptPart1: string;
  promptPart2: string;
  subtitles: Scene4DSubtitle[];
  backdropId: string;
  accentColor: string;
  durationSec: 20;
  customImageUrl?: string;
}

export const DEFAULT_FACE_LOCK: FaceLockProfile = {
  characterName: "आर्यन वर्मा (Aryan)",
  faceDetails:
    "26-year-old Indian male creator, sharp jawline, warm expressive brown eyes, neat trimmed beard, confident slight smile, styled dark wavy hair",
  outfit:
    "matte charcoal bomber jacket over a crimson crewneck t-shirt, sleek silver wristwatch, dark fitted cargo trousers",
  style3D: "Pixar 3D Cinematic",
  setting:
    "rain-kissed neon rooftop overlooking a glowing futuristic Mumbai skyline at twilight with subtle volumetric fog",
  framing: "medium close-up at eye level, 35mm anamorphic lens, shallow depth of field",
};

export const DEFAULT_4D_FX: Scene4DFxState = {
  rain: true,
  sparks: false,
  fog: true,
  flare: true,
  shake: false,
  subtitles3d: true,
};

export const INITIAL_4D_SCENES: Scene4DItem[] = [
  {
    id: "scene4d-1",
    sceneNumber: 1,
    titleHi: "तूफ़ानी छत पर नई शुरुआत",
    storyBeatHi: "आर्यन बारिश में छत के किनारे खड़े होकर भविष्य के शहर की ओर देखता है और अपनी कहानी शुरू करता है।",
    hindiVoiceover:
      "हर बड़ी कहानी एक ऐसे पल से शुरू होती है जब चारों तरफ़ अंधेरा हो, लेकिन आपकी नज़रें सिर्फ़ आगे के रास्ते पर टिकी हों।",
    cameraMoveHi: "धीमा 3D डॉली ज़ूम और हल्का पैन",
    promptPart1:
      "Pixar 3D Cinematic animation, 0-10s opening shot: Aryan (26-year-old Indian male, sharp jawline, warm brown eyes, neat trimmed beard, styled dark wavy hair) wearing a matte charcoal bomber jacket over a crimson crewneck t-shirt, sleek silver wristwatch, dark fitted cargo trousers. Medium close-up at eye level, 35mm anamorphic lens, shallow depth of field. Standing on a rain-kissed neon rooftop overlooking a glowing futuristic Mumbai skyline at twilight with volumetric fog. Camera slowly pushes in as glowing raindrops fall past rim lighting while Aryan turns toward the camera with a determined expression. Consistent character face lock, 8k 3D render.",
    promptPart2:
      "Pixar 3D Cinematic animation, 10-20s seamless continuation from Part 1 end frame: Exact same character Aryan (26-year-old Indian male, sharp jawline, warm brown eyes, neat trimmed beard, styled dark wavy hair) in the identical matte charcoal bomber jacket over crimson crewneck t-shirt and silver wristwatch. Same medium close-up eye-level framing, 35mm anamorphic lens, rain-kissed twilight rooftop and glowing futuristic Mumbai skyline. Aryan raises one hand slightly as warm orange sparks drift across the wet rooftop floor and lens flare sweeps behind him, maintaining identical face lock, outfit, and lighting.",
    subtitles: [
      { startSec: 0, endSec: 5, text: "हर बड़ी कहानी एक शांत पल से शुरू होती है..." },
      { startSec: 5, endSec: 10, text: "जब चारों तरफ़ बारिश और चमकती रोशनी हो," },
      { startSec: 10, endSec: 15, text: "तब भी नज़रें सिर्फ़ अपने लक्ष्य पर टिकी रहती हैं।" },
      { startSec: 15, endSec: 20, text: "आइए इस सफ़र की शुरुआत अभी करते हैं!" },
    ],
    backdropId: "crimson-beam",
    accentColor: "#EF4444",
    durationSec: 20,
  },
];

