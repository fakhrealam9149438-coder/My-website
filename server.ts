import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-3.5-flash-lite";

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
      message: `मॉडल ${MODEL_NAME} उपलब्ध नहीं मिला। कृपया API सेटिंग्स जाँचें।`,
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

async function handleAssistantTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { message, language, history, channelName, niche } = body;
  if (typeof message !== "string" || !message.trim()) {
    return { status: 400, payload: { error: "कृपया कोई संदेश या प्रश्न लिखें।" } };
  }

  const cleanMessage = message.trim().slice(0, 1500);
  const lang = typeof language === "string" ? language : "Hindi";
  const channelContext = channelName
    ? `क्रिएटर का चैनल: "${String(channelName).slice(0, 80)}" (विषय: ${String(niche || "YouTube Creator").slice(0, 80)})।`
    : "क्रिएटर का चैनल: स्वतंत्र YouTube क्रिएटर।";

  const recentTurns = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((h): h is { role: string; text: string } => Boolean(h && typeof (h as { text?: unknown }).text === "string"))
        .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse Ai"}: ${h.text.slice(0, 300)}`)
        .join("\n")
    : "";

  const replyLangRule =
    lang === "English"
      ? "Reply in clear, friendly English when English is selected, unless the user writes in Hindi."
      : "हमेशा सरल, स्वाभाविक और बोलचाल की हिंदी (देवनागरी लिपि) में जवाब दें।";

  const systemInstruction = [
    "आप Future Verse Ai हैं — CreatorBot Studio के अंदर एक समझदार, मिलनसार और व्यावहारिक आमने-सामने बात करने वाले YouTube प्रोड्यूसर और वॉइस असिस्टेंट।",
    channelContext,
    `${replyLangRule} जवाब छोटा और स्पष्ट रखें (2 से 4 वाक्य), ताकि Text-to-Speech (hi-IN) उसे साफ़ पढ़ सके। जवाब में कोई भी स्टार (*), हैश (#), या इमोजी न डालें।`,
    "यदि यूज़र ऐप के अंदर कोई काम करने को कहे तो आप एक्शन भी ट्रिगर कर सकते हैं:",
    '- यदि यूज़र किसी विषय पर टाइटल, डिस्क्रिप्शन, टैग या स्क्रिप्ट बनाने को कहे (जैसे "AI टूल्स पर टाइटल बनाओ", "Generate titles for...", "स्क्रिप्ट लिखो"), तो action.type = "generate_metadata", action.tab = "metadata", और action.topic में वह विषय सेट करें।',
    '- यदि यूज़र वीडियो मेकर खोलने या मोशन वीडियो बनाने को कहे (जैसे "वीडियो मेकर खोलो", "Open video maker", "शॉर्ट वीडियो बनाओ"), तो विषय होने पर action.type = "create_video_scenes" (अन्यथा "open_tab") और action.tab = "video" सेट करें।',
    '- यदि यूज़र थंबनेल स्टूडियो खोलने को कहे ("थंबनेल बनाओ", "Open thumbnail studio"), तो action.type = "open_tab" और action.tab = "thumbnail" सेट करें।',
    '- यदि यूज़र कंटेंट प्लानर या एक्सपोर्ट हब खोलने को कहे ("प्लानर खोलो", "एक्सपोर्ट हब दिखाओ"), तो action.type = "open_tab" और action.tab = "planner" सेट करें।',
    '- अन्यथा action.type = "none" सेट करें।',
    "यदि यूज़र वीडियो आइडिया माँग रहा हो, तो `ideas` में 2-3 दमदार हिंदी YouTube वीडियो आइडिया दें, वरना खाली array रखें।",
  ].join("\n");

  const promptInput = recentTurns
    ? `पिछली बातचीत:\n${recentTurns}\n\nक्रिएटर ने कहा: ${cleanMessage}`
    : `क्रिएटर ने कहा: ${cleanMessage}`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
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
                  enum: ["assistant", "metadata", "video", "thumbnail", "planner"],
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
          },
          required: ["reply", "expression", "action", "ideas"],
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
  const { topic, language, format, tone, channelName } = body;
  if (typeof topic !== "string" || !topic.trim()) {
    return { status: 400, payload: { error: "कृपया वीडियो का विषय लिखें।" } };
  }

  const cleanTopic = topic.trim().slice(0, 400);
  const lang = typeof language === "string" ? language : "Hindi";
  const isLong = format === "long";
  const selectedTone = typeof tone === "string" ? tone : "उत्साही और तेज़";
  const channelLine = channelName ? `चैनल का नाम: ${String(channelName).slice(0, 80)}।` : "";

  const systemInstruction = [
    "आप एक अनुभवी YouTube स्ट्रैटेजिस्ट और स्क्रिप्टराइटर हैं।",
    channelLine,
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
    .join("\n");

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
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

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  const configured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
  );
  res.json({ ok: true, model: MODEL_NAME, configured });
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
  const task = body.task === "metadata" ? "metadata" : "assistant";

  try {
    const out =
      task === "metadata"
        ? await handleMetadataTask(ai, body)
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
