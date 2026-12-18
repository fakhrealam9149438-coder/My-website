import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_GEMINI_MODEL = "models/gemini-3.5-flash-lite";

function resolveGeminiModel(): { full: string; id: string } {
  const raw = (process.env.GEMINI_MODEL || "").trim();
  const selected = raw && raw !== "MY_GEMINI_MODEL" ? raw : DEFAULT_GEMINI_MODEL;
  const id = selected.replace(/^models\//, "");
  return { full: `models/${id}`, id };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API कुंजी मान्य नहीं है। कृपया Settings > Secrets में जाकर अपनी GEMINI_API_KEY जाँचें।",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Gemini API की सीमा पूरी हो गई है। कृपया कुछ सेकंड रुककर दोबारा प्रयास करें।",
    };
  }
  if (raw.includes("NOT_FOUND") || raw.includes("404")) {
    return {
      status: 404,
      message: `मॉडल ${resolveGeminiModel().full} उपलब्ध नहीं मिला। कृपया API सेटिंग्स जाँचें।`,
    };
  }
  return {
    status: 500,
    message: raw || "Gemini से जुड़ने में समस्या आई। कृपया फिर से प्रयास करें।",
  };
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("503") || msg.includes("500") || msg.includes("ECONNRESET");
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

function formatMemoryVaultContext(
  memoryVault: unknown,
  fallbackHistory: unknown
): { memoryBlock: string; recentTurns: string } {
  if (!memoryVault || typeof memoryVault !== "object") {
    const turns = Array.isArray(fallbackHistory)
      ? fallbackHistory
          .slice(-8)
          .filter(
            (h): h is { role: string; text: string } =>
              Boolean(h && typeof (h as { text?: unknown }).text === "string")
          )
          .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse Ai"}: ${h.text.slice(0, 320)}`)
          .join("\n")
      : "";
    return { memoryBlock: "", recentTurns: turns };
  }

  const vault = memoryVault as {
    customInstruction?: unknown;
    facts?: unknown;
    chatHistory?: unknown;
  };

  const customInstruction =
    typeof vault.customInstruction === "string"
      ? vault.customInstruction.trim().slice(0, 1800)
      : "";

  const facts = Array.isArray(vault.facts)
    ? vault.facts
        .filter(
          (f): f is { text: string; category?: string } =>
            Boolean(f && typeof (f as { text?: unknown }).text === "string" && (f as { text: string }).text.trim())
        )
        .slice(0, 40)
        .map(
          (f) =>
            `- [${String(f.category || "चैनल तथ्य").slice(0, 30)}] ${f.text.trim().slice(0, 260)}`
        )
    : [];

  const sourceHistory =
    Array.isArray(vault.chatHistory) && vault.chatHistory.length > 0
      ? vault.chatHistory
      : Array.isArray(fallbackHistory)
      ? fallbackHistory
      : [];

  const recentTurns = sourceHistory
    .slice(-12)
    .filter(
      (h): h is { role: string; text: string } =>
        Boolean(h && typeof (h as { text?: unknown }).text === "string")
    )
    .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse Ai"}: ${h.text.slice(0, 320)}`)
    .join("\n");

  const sections: string[] = [];
  if (customInstruction) {
    sections.push(`स्थायी क्रिएटर निर्देश:\n${customInstruction}`);
  }
  if (facts.length > 0) {
    sections.push(`मेमोरी वॉल्ट के महत्वपूर्ण तथ्य और नियम:\n${facts.join("\n")}`);
  }
  if (recentTurns) {
    sections.push(`हाल की सहेजी गई बातचीत (संदर्भ के लिए):\n${recentTurns}`);
  }

  return {
    memoryBlock: sections.length > 0 ? `=== स्थायी मेमोरी वॉल्ट ===\n${sections.join("\n\n")}` : "",
    recentTurns,
  };
}

async function handleAssistantTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { message, language, history, channelName, niche, memoryVault } = body;
  if (typeof message !== "string" || !message.trim()) {
    return { status: 400, payload: { error: "कृपया कोई संदेश या प्रश्न लिखें।" } };
  }

  const cleanMessage = message.trim().slice(0, 1500);
  const lang = typeof language === "string" ? language : "Hindi";
  const channelContext = channelName
    ? `क्रिएटर का चैनल: "${String(channelName).slice(0, 80)}" (विषय: ${String(niche || "YouTube Creator").slice(0, 80)})।`
    : "क्रिएटर का चैनल: स्वतंत्र YouTube क्रिएटर।";

  const { memoryBlock, recentTurns } = formatMemoryVaultContext(memoryVault, history);

  const replyLangRule =
    lang === "English"
      ? "Reply in clear, friendly English when English is selected, unless the user writes in Hindi."
      : "हमेशा सरल, स्वाभाविक और बोलचाल की हिंदी (देवनागरी लिपि) में जवाब दें।";

  const systemInstruction = [
    "आप Future Verse Ai हैं — CreatorBot Studio के अंदर एक समझदार, मिलनसार और व्यावहारिक आमने-सामने बात करने वाले YouTube प्रोड्यूसर और वॉइस असिस्टेंट।",
    channelContext,
    memoryBlock,
    `${replyLangRule} ऊपर दिए गए स्थायी मेमोरी वॉल्ट के निर्देश, तथ्य और पिछली बातचीत हमेशा ध्यान में रखें और कभी न भूलें। जवाब छोटा और स्पष्ट रखें (2 से 4 वाक्य), ताकि Text-to-Speech (hi-IN) उसे साफ़ पढ़ सके। जवाब में कोई भी स्टार (*), हैश (#), या इमोजी न डालें।`,
    "यदि यूज़र ऐप के अंदर कोई काम करने को कहे तो आप एक्शन भी ट्रिगर कर सकते हैं:",
    '- यदि यूज़र किसी विषय पर टाइटल, डिस्क्रिप्शन, टैग या स्क्रिप्ट बनाने को कहे (जैसे "AI टूल्स पर टाइटल बनाओ", "Generate titles for...", "स्क्रिप्ट लिखो"), तो action.type = "generate_metadata", action.tab = "metadata", और action.topic में वह विषय सेट करें।',
    '- यदि यूज़र वीडियो मेकर खोलने या मोशन वीडियो बनाने को कहे (जैसे "वीडियो मेकर खोलो", "Open video maker", "शॉर्ट वीडियो बनाओ"), तो विषय होने पर action.type = "create_video_scenes" (अन्यथा "open_tab") और action.tab = "video" सेट करें।',
    '- यदि यूज़र थंबनेल स्टूडियो खोलने को कहे ("थंबनेल बनाओ", "Open thumbnail studio"), तो action.type = "open_tab" और action.tab = "thumbnail" सेट करें।',
    '- यदि यूज़र कंटेंट प्लानर या एक्सपोर्ट हब खोलने को कहे ("प्लानर खोलो", "एक्सपोर्ट हब दिखाओ"), तो action.type = "open_tab" और action.tab = "planner" सेट करें।',
    '- यदि यूज़र मेमोरी वॉल्ट खोलने को कहे ("मेमोरी वॉल्ट खोलो", "मेमोरी दिखाओ", "Open memory vault"), तो action.type = "open_tab" और action.tab = "memory" सेट करें।',
    '- यदि यूज़र 3D/4D सीन बिल्डर खोलने को कहे ("3D स्टूडियो खोलो", "4D सीन बनाओ", "20 सेकंड सीन बिल्डर खोलो"), तो action.type = "open_tab" और action.tab = "scene4d" सेट करें।',
    '- अन्यथा action.type = "none" सेट करें।',
    "यदि यूज़र आपको कोई स्थायी बात, नियम, पसंद या चैनल से जुड़ा तथ्य याद रखने को कहे (जैसे 'याद रखो...', 'हमेशा...', 'मेरा नाम...', 'नोट कर लो...'), तो उसे एक छोटे साफ हिंदी वाक्य में `rememberedFact` में लिखें; अन्यथा `rememberedFact` को खाली स्ट्रिंग \"\" रखें।",
    "यदि यूज़र वीडियो आइडिया माँग रहा हो, तो `ideas` में 2-3 दमदार हिंदी YouTube वीडियो आइडिया दें, वरना खाली array रखें।",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = recentTurns
    ? `ताज़ा बातचीत संदर्भ:\n${recentTurns}\n\nक्रिएटर ने अभी कहा: ${cleanMessage}`
    : `क्रिएटर ने कहा: ${cleanMessage}`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: promptInput,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            reply: {
              type: "string",
              description: "Natural, speakable Hindi (hi-IN) response in Devanagari without markdown or emojis.",
            },
            expression: {
              type: "string",
              enum: ["neutral", "happy", "excited", "focused"],
            },
            action: {
              type: "object",
              properties: {
                type: {
                  type: "string",
                  enum: ["none", "open_tab", "generate_metadata", "create_video_scenes"],
                },
                tab: {
                  type: "string",
                  enum: ["assistant", "metadata", "video", "scene4d", "thumbnail", "planner", "memory"],
                },
                topic: { type: "string" },
                format: {
                  type: "string",
                  enum: ["short", "long"],
                },
              },
              required: ["type"],
            },
            ideas: {
              type: "array",
              items: { type: "string" },
            },
            rememberedFact: {
              type: "string",
              description: "A concise 1-sentence Hindi fact/rule to permanently save when the user asks to remember something, otherwise empty string.",
            },
          },
          required: ["reply", "expression", "action", "ideas", "rememberedFact"],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से खाली उत्तर मिला। कृपया फिर से प्रयास करें।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

async function handleMetadataTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { topic, language, format, tone, channelName, memoryVault } = body;
  if (typeof topic !== "string" || !topic.trim()) {
    return { status: 400, payload: { error: "कृपया वीडियो का विषय लिखें।" } };
  }

  const cleanTopic = topic.trim().slice(0, 400);
  const lang = typeof language === "string" ? language : "Hindi";
  const isLong = format === "long";
  const selectedTone = typeof tone === "string" ? tone : "उत्साही और तेज़";
  const channelLine = channelName ? `चैनल का नाम: ${String(channelName).slice(0, 80)}।` : "";
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);

  const systemInstruction = [
    "आप एक अनुभवी YouTube स्ट्रैटेजिस्ट और स्क्रिप्टराइटर हैं।",
    channelLine,
    memoryBlock,
    "यदि ऊपर स्थायी मेमोरी वॉल्ट में चैनल के निर्देश, शैली, पसंद या तथ्य दिए गए हैं, तो टाइटल और स्क्रिप्ट बनाते समय उनका पूरी तरह पालन करें।",
    `आउटपुट भाषा: ${lang}। (यदि Hindi हो तो आसान, दमदार बोलचाल की देवनागरी हिंदी में लिखें; यदि Hinglish हो तो रोमन हिंदी+इंग्लिश में; यदि English हो तो साफ़ इंग्लिश में लिखें।)`,
    `वीडियो फॉर्मेट: ${isLong ? "लॉन्ग वीडियो (8-10 मिनट की विस्तृत स्क्रिप्ट)" : "60-सेकंड YouTube Short (तेज़ और आकर्षक स्क्रिप्ट)"}।`,
    `अंदाज़ (Tone): ${selectedTone}।`,
    "यह सब तैयार करें:",
    "1. पूरे 5 क्लिकेबल वायरल YouTube टाइटल (70 अक्षरों से कम) और हर टाइटल क्यों काम करेगा इसकी एक लाइन की वजह।",
    "2. SEO से भरपूर YouTube डिस्क्रिप्शन (ऊपर 2 लाइन का दमदार हुक, वीडियो का सार, CTA और 4 हैशटैग)।",
    "3. 14 उपयोगी SEO टैग्स।",
    "4. 5 दृश्यों (Scenes) में बँटी स्क्रिप्ट — समय (timecode), भाग (section), विज़ुअल संकेत (visualCue), बोलने की लाइन (narration), और स्क्रीन पर दिखने वाला छोटा टेक्स्ट (onScreenText)।",
    "5. 3 थंबनेल टेक्स्ट हुक (2 से 4 शब्दों में) और विज़ुअल आइडिया।",
  ]
    .filter(Boolean)
    .join("\n\n");

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: `इस विषय के लिए पूरा वायरल YouTube पैक और स्क्रिप्ट तैयार करें: ${cleanTopic}`,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            titles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  angle: { type: "string" },
                  whyItWorks: { type: "string" },
                },
                required: ["title", "angle", "whyItWorks"],
              },
            },
            description: { type: "string" },
            tags: {
              type: "array",
              items: { type: "string" },
            },
            script: {
              type: "object",
              properties: {
                totalDuration: { type: "string" },
                pacingNote: { type: "string" },
                scenes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      timecode: { type: "string" },
                      section: { type: "string" },
                      visualCue: { type: "string" },
                      narration: { type: "string" },
                      onScreenText: { type: "string" },
                    },
                    required: ["timecode", "section", "visualCue", "narration", "onScreenText"],
                  },
                },
              },
              required: ["totalDuration", "pacingNote", "scenes"],
            },
            thumbnailHooks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  headline: { type: "string" },
                  subline: { type: "string" },
                  visualIdea: { type: "string" },
                },
                required: ["headline", "subline", "visualIdea"],
              },
            },
          },
          required: ["titles", "description", "tags", "script", "thumbnailHooks"],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से मेटाडेटा प्राप्त नहीं हुआ। कृपया फिर प्रयास करें।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

async function handleScene4DTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const {
    mode,
    storyIdea,
    sceneNumber,
    faceLock,
    previousScene,
    channelName,
    memoryVault,
  } = body;

  const isExtend =
    mode === "extend" && Boolean(previousScene && typeof previousScene === "object");
  const cleanIdea = typeof storyIdea === "string" ? storyIdea.trim().slice(0, 600) : "";
  if (!isExtend && !cleanIdea) {
    return {
      status: 400,
      payload: { error: "कृपया 20-सेकंड 3D/4D सीन के लिए कहानी या विषय लिखें।" },
    };
  }

  const lock = (faceLock && typeof faceLock === "object" ? faceLock : {}) as Record<string, unknown>;
  const charName = String(lock.characterName || "Aryan").slice(0, 80);
  const faceDetails = String(
    lock.faceDetails || "26-year-old Indian creator, expressive brown eyes, sharp jawline, neat beard"
  ).slice(0, 400);
  const outfit = String(
    lock.outfit || "matte charcoal bomber jacket over crimson t-shirt, silver wristwatch"
  ).slice(0, 300);
  const style3D = String(lock.style3D || "Pixar 3D Cinematic").slice(0, 80);
  const setting = String(
    lock.setting || "rain-kissed neon rooftop overlooking futuristic city skyline at twilight"
  ).slice(0, 350);
  const framing = String(
    lock.framing || "medium close-up at eye level, 35mm anamorphic lens, shallow depth of field"
  ).slice(0, 220);

  const num = Number(sceneNumber) > 0 ? Number(sceneNumber) : 1;
  const startSec = (num - 1) * 20;
  const endSec = num * 20;
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);
  const channelLine = channelName ? `चैनल: ${String(channelName).slice(0, 80)}।` : "";

  const systemInstruction = [
    "You are an expert 3D/4D AI Film Director and Google Flow / Kling AI Prompt Engineer.",
    channelLine,
    memoryBlock,
    "STRICT CHARACTER & WORLD LOCK RULES:",
    `- Character Name: ${charName}`,
    `- Locked Face Details (MUST remain 100% identical in BOTH Part 1 and Part 2): ${faceDetails}`,
    `- Locked Outfit (MUST remain 100% identical in BOTH Part 1 and Part 2): ${outfit}`,
    `- Locked 3D Visual Style: ${style3D}`,
    `- Locked Environment / Setting: ${setting}`,
    `- Locked Camera Framing Baseline: ${framing}`,
    "You are generating ONE 20-second scene split into TWO connected 10-second English AI video prompts (`promptPart1` for 0-10s and `promptPart2` for 10-20s) for Google Flow / Kling AI.",
    "Both prompts MUST be written in rich, vivid cinematic ENGLISH and explicitly repeat the exact character face, hair, outfit, 3D style, setting, and framing so the AI video generator preserves face lock across cuts.",
    "`promptPart2` MUST explicitly continue seamlessly from the ending pose, action, and camera momentum of `promptPart1`.",
    "All UI metadata fields (`titleHi`, `storyBeatHi`, `hindiVoiceover`, `cameraMoveHi`, and the 4 `subtitles`) MUST be in clear, natural spoken Hindi (Devanagari script) without markdown or emojis.",
    "`hindiVoiceover` should be 25-40 Hindi words so it fits naturally in a 20-second voiceover preview.",
    "`subtitles` must contain exactly 4 items covering 0-5s, 5-10s, 10-15s, and 15-20s (relative 0..20 seconds of this scene).",
  ]
    .filter(Boolean)
    .join("\n\n");

  const prev = (previousScene || {}) as Record<string, unknown>;
  const promptInput = isExtend
    ? [
        `Seamlessly EXTEND the story to Scene ${num} (${startSec}s–${endSec}s) right after Scene ${num - 1}.`,
        `Previous Scene Title: ${String(prev.titleHi || "").slice(0, 120)}`,
        `Previous Story Beat: ${String(prev.storyBeatHi || "").slice(0, 300)}`,
        `Previous Scene 10-20s Ending Prompt: ${String(prev.promptPart2 || "").slice(0, 600)}`,
        cleanIdea
          ? `Creator direction for this next 20s extension: ${cleanIdea}`
          : "Continue the dramatic visual progression naturally while keeping the exact same locked character and setting.",
      ].join("\n")
    : `Create Scene ${num} (${startSec}s–${endSec}s) for this story idea: ${cleanIdea}`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: promptInput,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            titleHi: { type: "string" },
            storyBeatHi: { type: "string" },
            hindiVoiceover: { type: "string" },
            cameraMoveHi: { type: "string" },
            promptPart1: { type: "string" },
            promptPart2: { type: "string" },
            subtitles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  startSec: { type: "number" },
                  endSec: { type: "number" },
                  text: { type: "string" },
                },
                required: ["startSec", "endSec", "text"],
              },
            },
            backdropId: {
              type: "string",
              enum: [
                "creator-desk",
                "crimson-beam",
                "stage-spotlight",
                "obsidian-amber",
                "slate-cobalt",
                "emerald-studio",
              ],
            },
            accentColor: { type: "string" },
          },
          required: [
            "titleHi",
            "storyBeatHi",
            "hindiVoiceover",
            "cameraMoveHi",
            "promptPart1",
            "promptPart2",
            "subtitles",
            "backdropId",
            "accentColor",
          ],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से 3D/4D सीन डेटा प्राप्त नहीं हुआ।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  const configured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
  );
  res.json({ ok: true, model: resolveGeminiModel().full, configured });
});

// Unified Netlify Function route mirrored locally in Express dev/preview server
app.post("/.netlify/functions/gemini", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: "सर्वर पर GEMINI_API_KEY सेट नहीं है। कृपया Settings > Secrets में कुंजी जोड़ें।",
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const task =
    body.task === "metadata"
      ? "metadata"
      : body.task === "scene4d"
      ? "scene4d"
      : "assistant";

  try {
    const out =
      task === "metadata"
        ? await handleMetadataTask(ai, body)
        : task === "scene4d"
        ? await handleScene4DTask(ai, body)
        : await handleAssistantTask(ai, body);
    res.status(out.status).json(out.payload);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Legacy /api/assistant and /api/metadata aliases
app.post("/api/assistant", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: "सर्वर पर GEMINI_API_KEY सेट नहीं है। कृपया Settings > Secrets में कुंजी जोड़ें।",
    });
    return;
  }
  try {
    const out = await handleAssistantTask(ai, (req.body ?? {}) as Record<string, unknown>);
    res.status(out.status).json(out.payload);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/metadata", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: "सर्वर पर GEMINI_API_KEY सेट नहीं है। कृपया Settings > Secrets में कुंजी जोड़ें।",
    });
    return;
  }
  try {
    const out = await handleMetadataTask(ai, (req.body ?? {}) as Record<string, unknown>);
    res.status(out.status).json(out.payload);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).json({ error: "Build artifacts not found. Run npm run build first." });
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CreatorBot Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
