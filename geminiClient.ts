import {
  AssistantAction,
  CompanionMood,
  FaceLockProfile,
  MemoryVaultData,
  MetadataResult,
  Scene4DItem,
  Scene4DSubtitle,
  StudioLanguage,
} from "../types/studio";
import { loadMemoryVaultSync } from "./memoryVault";

const NETLIFY_GEMINI_ENDPOINT = "/.netlify/functions/gemini";

function safeParseJson<T>(raw: string): T | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function buildCompactVaultPayload(vault?: MemoryVaultData) {
  const resolved = vault || loadMemoryVaultSync();
  return {
    customInstruction: resolved.customInstruction,
    facts: resolved.facts.slice(0, 40).map((f) => ({
      text: f.text,
      category: f.category,
    })),
    chatHistory: resolved.chatHistory.slice(-14).map((m) => ({
      role: m.role,
      text: m.text,
    })),
  };
}

async function callServerGemini<T>(payload: Record<string, unknown>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(NETLIFY_GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "AI सर्वर से कनेक्शन नहीं हो पा रहा है। कृपया अपना इंटरनेट जाँचें और दोबारा प्रयास करें।"
    );
  }

  const rawText = await response.text();
  if (rawText.trimStart().startsWith("<")) {
    throw new Error(
      "AI सेवा अभी उपलब्ध नहीं है। कृपया कुछ देर बाद दोबारा प्रयास करें।"
    );
  }

  const parsed = safeParseJson<T & { error?: string }>(rawText);
  if (!parsed) {
    throw new Error("सर्वर से सही JSON डेटा प्राप्त नहीं हुआ। कृपया फिर से प्रयास करें।");
  }

  if (!response.ok) {
    throw new Error(
      parsed.error || `AI अनुरोध में त्रुटि (${response.status})। कृपया दोबारा प्रयास करें।`
    );
  }

  return parsed;
}

export interface AssistantDirectReply {
  reply: string;
  expression: CompanionMood;
  action: AssistantAction;
  ideas: string[];
  rememberedFact?: string;
}

export async function askFutureVerseAssistant(params: {
  message: string;
  language: StudioLanguage;
  channelName: string;
  niche: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  memoryVault?: MemoryVaultData;
}): Promise<AssistantDirectReply> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  return callServerGemini<AssistantDirectReply>({
    task: "assistant",
    message: params.message,
    language: params.language,
    channelName: params.channelName,
    niche: params.niche,
    history: params.history,
    memoryVault: memoryPayload,
  });
}

export async function generateMetadataDirect(params: {
  topic: string;
  language: StudioLanguage;
  format: "short" | "long";
  tone: string;
  channelName: string;
  memoryVault?: MemoryVaultData;
}): Promise<MetadataResult> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  const data = await callServerGemini<
    Omit<MetadataResult, "topic" | "language" | "format" | "tone">
  >({
    task: "metadata",
    topic: params.topic,
    language: params.language,
    format: params.format,
    tone: params.tone,
    channelName: params.channelName,
    memoryVault: memoryPayload,
  });

  return {
    topic: params.topic.trim(),
    language: params.language,
    format: params.format,
    tone: params.tone,
    titles: Array.isArray(data.titles) ? data.titles : [],
    description: data.description || "",
    tags: Array.isArray(data.tags) ? data.tags : [],
    script: data.script || { totalDuration: "60 सेकंड", pacingNote: "", scenes: [] },
    thumbnailHooks: Array.isArray(data.thumbnailHooks) ? data.thumbnailHooks : [],
  };
}

interface Scene4DRawResponse {
  titleHi: string;
  storyBeatHi: string;
  hindiVoiceover: string;
  cameraMoveHi: string;
  promptPart1: string;
  promptPart2: string;
  subtitles: Scene4DSubtitle[];
  backdropId: string;
  accentColor: string;
}

export async function generateScene4DDirect(params: {
  mode: "new" | "extend";
  storyIdea: string;
  sceneNumber: number;
  faceLock: FaceLockProfile;
  previousScene?: Scene4DItem;
  channelName: string;
  memoryVault?: MemoryVaultData;
}): Promise<Scene4DItem> {
  const memoryPayload = buildCompactVaultPayload(params.memoryVault);
  const data = await callServerGemini<Scene4DRawResponse>({
    task: "scene4d",
    mode: params.mode,
    storyIdea: params.storyIdea,
    sceneNumber: params.sceneNumber,
    faceLock: {
      characterName: params.faceLock.characterName,
      faceDetails: params.faceLock.faceDetails,
      outfit: params.faceLock.outfit,
      style3D: params.faceLock.style3D,
      setting: params.faceLock.setting,
      framing: params.faceLock.framing,
    },
    previousScene: params.previousScene
      ? {
          sceneNumber: params.previousScene.sceneNumber,
          titleHi: params.previousScene.titleHi,
          storyBeatHi: params.previousScene.storyBeatHi,
          promptPart2: params.previousScene.promptPart2,
          hindiVoiceover: params.previousScene.hindiVoiceover,
        }
      : undefined,
    channelName: params.channelName,
    memoryVault: memoryPayload,
  });

  const fallbackSubs: Scene4DSubtitle[] = [
    { startSec: 0, endSec: 5, text: data.titleHi || "नया 3D/4D दृश्य" },
    { startSec: 5, endSec: 12, text: data.storyBeatHi || "कहानी आगे बढ़ती है..." },
    { startSec: 12, endSec: 20, text: data.hindiVoiceover || "" },
  ];

  const validSubs =
    Array.isArray(data.subtitles) && data.subtitles.length > 0
      ? data.subtitles.map((s, idx) => ({
          startSec: typeof s.startSec === "number" ? s.startSec : idx * 5,
          endSec: typeof s.endSec === "number" ? s.endSec : (idx + 1) * 5,
          text: String(s.text || ""),
        }))
      : fallbackSubs;

  return {
    id: `scene4d-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sceneNumber: params.sceneNumber,
    titleHi: data.titleHi || `सीन ${params.sceneNumber}`,
    storyBeatHi: data.storyBeatHi || "",
    hindiVoiceover: data.hindiVoiceover || "",
    cameraMoveHi: data.cameraMoveHi || "स्मूथ 3D पैरेलैक्स मोशन",
    promptPart1: data.promptPart1 || "",
    promptPart2: data.promptPart2 || "",
    subtitles: validSubs,
    backdropId: data.backdropId || "crimson-beam",
    accentColor: /^#[0-9a-f]{6}$/i.test(data.accentColor || "") ? data.accentColor : "#EF4444",
    durationSec: 20,
    customImageUrl: params.faceLock.referenceImageUrl,
  };
}
