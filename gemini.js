const DEFAULT_GEMINI_MODEL = "models/gemini-3.5-flash-lite";

function resolveGeminiEndpoint() {
  const raw = (process.env.GEMINI_MODEL || "").trim();
  const selected = raw && raw !== "MY_GEMINI_MODEL" ? raw : DEFAULT_GEMINI_MODEL;
  const modelPath = selected.startsWith("models/") ? selected : `models/${selected}`;
  return `https://generativelanguage.googleapis.com/v1beta/${modelPath}:generateContent`;
}

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  };
}

function safeParseJson(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

function formatMemoryVaultContext(memoryVault, fallbackHistory) {
  if (!memoryVault || typeof memoryVault !== "object") {
    const turns = Array.isArray(fallbackHistory)
      ? fallbackHistory
          .slice(-8)
          .filter((h) => h && typeof h.text === "string" && (h.role === "user" || h.role === "assistant"))
          .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse Ai"}: ${h.text.slice(0, 320)}`)
          .join("\n")
      : "";
    return { memoryBlock: "", recentTurns: turns };
  }

  const customInstruction =
    typeof memoryVault.customInstruction === "string"
      ? memoryVault.customInstruction.trim().slice(0, 1800)
      : "";

  const facts = Array.isArray(memoryVault.facts)
    ? memoryVault.facts
        .filter((f) => f && typeof f.text === "string" && f.text.trim())
        .slice(0, 40)
        .map((f) => `- [${String(f.category || "चैनल तथ्य").slice(0, 30)}] ${f.text.trim().slice(0, 260)}`)
    : [];

  const sourceHistory = Array.isArray(memoryVault.chatHistory) && memoryVault.chatHistory.length > 0
    ? memoryVault.chatHistory
    : Array.isArray(fallbackHistory)
    ? fallbackHistory
    : [];

  const recentTurns = sourceHistory
    .slice(-12)
    .filter((h) => h && typeof h.text === "string" && (h.role === "user" || h.role === "assistant"))
    .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse Ai"}: ${h.text.slice(0, 320)}`)
    .join("\n");

  const sections = [];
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

function buildAssistantPayload(body) {
  const { message, language, history, channelName, niche, memoryVault } = body;
  const cleanMessage = typeof message === "string" ? message.trim().slice(0, 1500) : "";
  if (!cleanMessage) {
    return { error: "कृपया कोई संदेश या प्रश्न लिखें।" };
  }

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

  const responseSchema = {
    type: "OBJECT",
    properties: {
      reply: {
        type: "STRING",
        description: "Natural, speakable Hindi (hi-IN) reply in Devanagari without markdown or emojis.",
      },
      expression: {
        type: "STRING",
        enum: ["neutral", "happy", "excited", "focused"],
      },
      action: {
        type: "OBJECT",
        properties: {
          type: {
            type: "STRING",
            enum: ["none", "open_tab", "generate_metadata", "create_video_scenes"],
          },
          tab: {
            type: "STRING",
            enum: ["assistant", "metadata", "video", "scene4d", "thumbnail", "planner", "memory"],
          },
          topic: { type: "STRING" },
          format: {
            type: "STRING",
            enum: ["short", "long"],
          },
        },
        required: ["type"],
      },
      ideas: {
        type: "ARRAY",
        items: { type: "STRING" },
      },
      rememberedFact: {
        type: "STRING",
        description: "A concise 1-sentence Hindi fact/rule to permanently save when the user asks to remember something, otherwise empty string.",
      },
    },
    required: ["reply", "expression", "action", "ideas", "rememberedFact"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

function buildMetadataPayload(body) {
  const { topic, language, format, tone, channelName, memoryVault } = body;
  const cleanTopic = typeof topic === "string" ? topic.trim().slice(0, 400) : "";
  if (!cleanTopic) {
    return { error: "कृपया वीडियो का विषय लिखें।" };
  }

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

  const promptInput = `इस विषय के लिए पूरा वायरल YouTube पैक और स्क्रिप्ट तैयार करें: ${cleanTopic}`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      titles: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            angle: { type: "STRING" },
            whyItWorks: { type: "STRING" },
          },
          required: ["title", "angle", "whyItWorks"],
        },
      },
      description: { type: "STRING" },
      tags: {
        type: "ARRAY",
        items: { type: "STRING" },
      },
      script: {
        type: "OBJECT",
        properties: {
          totalDuration: { type: "STRING" },
          pacingNote: { type: "STRING" },
          scenes: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                timecode: { type: "STRING" },
                section: { type: "STRING" },
                visualCue: { type: "STRING" },
                narration: { type: "STRING" },
                onScreenText: { type: "STRING" },
              },
              required: ["timecode", "section", "visualCue", "narration", "onScreenText"],
            },
          },
        },
        required: ["totalDuration", "pacingNote", "scenes"],
      },
      thumbnailHooks: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            headline: { type: "STRING" },
            subline: { type: "STRING" },
            visualIdea: { type: "STRING" },
          },
          required: ["headline", "subline", "visualIdea"],
        },
      },
    },
    required: ["titles", "description", "tags", "script", "thumbnailHooks"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

function buildScene4DPayload(body) {
  const {
    mode,
    storyIdea,
    sceneNumber,
    faceLock,
    previousScene,
    channelName,
    memoryVault,
  } = body;

  const isExtend = mode === "extend" && previousScene && typeof previousScene === "object";
  const cleanIdea = typeof storyIdea === "string" ? storyIdea.trim().slice(0, 600) : "";
  if (!isExtend && !cleanIdea) {
    return { error: "कृपया 20-सेकंड 3D/4D सीन के लिए कहानी या विषय लिखें।" };
  }

  const lock = faceLock && typeof faceLock === "object" ? faceLock : {};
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

  const promptInput = isExtend
    ? [
        `Seamlessly EXTEND the story to Scene ${num} (${startSec}s–${endSec}s) right after Scene ${num - 1}.`,
        `Previous Scene Title: ${String(previousScene.titleHi || "").slice(0, 120)}`,
        `Previous Story Beat: ${String(previousScene.storyBeatHi || "").slice(0, 300)}`,
        `Previous Scene 10-20s Ending Prompt: ${String(previousScene.promptPart2 || "").slice(0, 600)}`,
        cleanIdea ? `Creator direction for this next 20s extension: ${cleanIdea}` : "Continue the dramatic visual progression naturally while keeping the exact same locked character and setting.",
      ].join("\n")
    : `Create Scene ${num} (${startSec}s–${endSec}s) for this story idea: ${cleanIdea}`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      titleHi: { type: "STRING" },
      storyBeatHi: { type: "STRING" },
      hindiVoiceover: { type: "STRING" },
      cameraMoveHi: { type: "STRING" },
      promptPart1: { type: "STRING" },
      promptPart2: { type: "STRING" },
      subtitles: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            startSec: { type: "NUMBER" },
            endSec: { type: "NUMBER" },
            text: { type: "STRING" },
          },
          required: ["startSec", "endSec", "text"],
        },
      },
      backdropId: {
        type: "STRING",
        enum: [
          "creator-desk",
          "crimson-beam",
          "stage-spotlight",
          "obsidian-amber",
          "slate-cobalt",
          "emerald-studio",
        ],
      },
      accentColor: { type: "STRING" },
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
  };

  return { systemInstruction, promptInput, responseSchema };
}

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: JSON_HEADERS, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { error: "केवल POST अनुरोध की अनुमति है।" });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return jsonResponse(503, {
      error: "सर्वर पर GEMINI_API_KEY सेट नहीं है। कृपया Netlify Environment Variables में GEMINI_API_KEY जोड़ें।",
    });
  }

  const body = safeParseJson(event.body || "");
  if (!body || typeof body !== "object") {
    return jsonResponse(400, { error: "अमान्य JSON अनुरोध।" });
  }

  const task =
    body.task === "metadata"
      ? "metadata"
      : body.task === "scene4d"
      ? "scene4d"
      : "assistant";
  const built =
    task === "metadata"
      ? buildMetadataPayload(body)
      : task === "scene4d"
      ? buildScene4DPayload(body)
      : buildAssistantPayload(body);

  if (built.error) {
    return jsonResponse(400, { error: built.error });
  }

  try {
    const endpoint = resolveGeminiEndpoint();
    const geminiRes = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: built.systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: built.promptInput }],
          },
        ],
        generationConfig: {
          temperature: 0.8,
          responseMimeType: "application/json",
          responseSchema: built.responseSchema,
        },
      }),
    });

    const rawText = await geminiRes.text();
    const parsedEnvelope = safeParseJson(rawText);

    if (!geminiRes.ok) {
      const apiMsg = parsedEnvelope?.error?.message || "";
      if (geminiRes.status === 400 || geminiRes.status === 401 || geminiRes.status === 403) {
        return jsonResponse(403, {
          error: "सर्वर की Gemini API Key अमान्य है। कृपया Netlify में GEMINI_API_KEY जाँचें।",
        });
      }
      if (geminiRes.status === 429) {
        return jsonResponse(429, {
          error: "Gemini API की सीमा पूरी हो गई है। कृपया कुछ सेकंड रुककर दोबारा प्रयास करें।",
        });
      }
      return jsonResponse(geminiRes.status || 500, {
        error: apiMsg || "Gemini API से उत्तर प्राप्त करने में समस्या आई।",
      });
    }

    const candidateText =
      parsedEnvelope?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "";

    const result = safeParseJson(candidateText);
    if (!result) {
      return jsonResponse(502, {
        error: "Gemini से वैध JSON उत्तर प्राप्त नहीं हुआ। कृपया फिर से प्रयास करें।",
      });
    }

    return jsonResponse(200, result);
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : "सर्वर त्रुटि। कृपया फिर प्रयास करें।",
    });
  }
}
