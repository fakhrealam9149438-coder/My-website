import { StudioLanguage, StudioSettings } from "../types/studio";

const MALE_VOICE_KEYWORDS = [
  "madhur",
  "hemant",
  "prabhat",
  "rishi",
  "male",
  "man",
  "neeraj",
  "arjun",
  "rohan",
  "vikram",
  "raj",
];

const FEMALE_VOICE_KEYWORDS = [
  "female",
  "woman",
  "swara",
  "kalpana",
  "lekha",
  "heera",
  "neerja",
  "kanya",
  "aditi",
  "raveena",
];

export function isMaleVoiceName(name: string): boolean {
  const lower = name.toLowerCase();
  if (FEMALE_VOICE_KEYWORDS.some((kw) => lower.includes(kw))) return false;
  return MALE_VOICE_KEYWORDS.some((kw) => lower.includes(kw));
}

export function isHindiVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  return lang === "hi-in" || lang.startsWith("hi") || name.includes("hindi") || name.includes("हिन्दी");
}

export function scoreVoiceForHindiMale(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  const isHi = isHindiVoice(voice);
  const isMale = isMaleVoiceName(voice.name);
  const isFemale = FEMALE_VOICE_KEYWORDS.some((kw) => name.includes(kw));

  let score = 0;
  if (lang === "hi-in") score += 60;
  else if (isHi) score += 45;
  else if (lang === "en-in") score += 15;

  if (name.includes("madhur") || name.includes("hemant") || name.includes("prabhat")) {
    score += 120;
  } else if (name.includes("rishi")) {
    score += 110;
  } else if (isMale) {
    score += 95;
  }

  if (isFemale) {
    score -= 40;
  }

  return score;
}

export function selectPreferredVoice(
  voices: SpeechSynthesisVoice[],
  preferredVoiceName?: string,
  language: StudioLanguage = "Hindi"
): SpeechSynthesisVoice | undefined {
  if (!voices || voices.length === 0) return undefined;

  if (preferredVoiceName) {
    const exact = voices.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }

  if (language === "English") {
    const enMale = voices.find(
      (v) => v.lang.toLowerCase().startsWith("en") && isMaleVoiceName(v.name)
    );
    if (enMale) return enMale;
    const enAny = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (enAny) return enAny;
  }

  const ranked = [...voices].sort((a, b) => scoreVoiceForHindiMale(b) - scoreVoiceForHindiMale(a));
  const best = ranked[0];
  if (best && scoreVoiceForHindiMale(best) > 0) {
    return best;
  }

  return voices.find((v) => isHindiVoice(v)) || voices[0];
}

export function sortVoicesForSelector(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return [...voices].sort((a, b) => {
    const diff = scoreVoiceForHindiMale(b) - scoreVoiceForHindiMale(a);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export function formatVoiceOptionLabel(voice: SpeechSynthesisVoice): string {
  const tags: string[] = [voice.lang];
  if (isMaleVoiceName(voice.name)) {
    tags.push("पुरुष आवाज़");
  }
  return `${voice.name} (${tags.join(" · ")})`;
}

export function speakWithStudioVoice(params: {
  text: string;
  settings: StudioSettings;
  language?: StudioLanguage;
  onStart?: () => void;
  onBoundary?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): void {
  const { text, settings, language = settings.language, onStart, onBoundary, onEnd, onError } =
    params;

  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const chosen = selectPreferredVoice(voices, settings.voiceName, language);

  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang || (language === "English" ? "en-US" : "hi-IN");
  } else {
    utterance.lang = language === "English" ? "en-US" : "hi-IN";
  }

  utterance.rate = settings.speechRate || 1.0;
  utterance.pitch = settings.speechPitch || 0.85;

  if (onStart) utterance.onstart = onStart;
  if (onBoundary) utterance.onboundary = onBoundary;
  if (onEnd) utterance.onend = onEnd;
  if (onError) utterance.onerror = onError;

  window.speechSynthesis.speak(utterance);
}
