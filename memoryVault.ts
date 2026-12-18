import { ChatMessage, MemoryCategory, MemoryFact, MemoryVaultData } from "../types/studio";

const DB_NAME = "CreatorBotMemoryVaultDB";
const DB_VERSION = 1;
const STORE_NAME = "vault";
const RECORD_KEY = "primary_vault";
const LOCAL_STORAGE_KEY = "creatorbot_memory_vault_v1";

export const WELCOME_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "नमस्ते क्रिएटर! मैं Future Verse Ai हूँ। आप मुझसे हिंदी में बात कर सकते हैं — वीडियो आइडिया पूछें, वायरल टाइटल और स्क्रिप्ट बनवाएँ, या बोलकर वीडियो मेकर और थंबनेल स्टूडियो खोलें। आपकी सभी बातें और निर्देश मेमोरी वॉल्ट में सुरक्षित रहते हैं।",
  timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
};

export function createDefaultMemoryVault(): MemoryVaultData {
  return {
    customInstruction: "",
    facts: [],
    chatHistory: [WELCOME_MESSAGE],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeVault(raw: unknown): MemoryVaultData {
  const base = createDefaultMemoryVault();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Partial<MemoryVaultData>;

  const validCategories: MemoryCategory[] = ["निर्देश", "चैनल तथ्य", "पसंद", "संदर्भ"];
  const facts: MemoryFact[] = Array.isArray(obj.facts)
    ? obj.facts
        .filter((f): f is MemoryFact => Boolean(f && typeof f.text === "string" && f.text.trim()))
        .map((f, idx) => ({
          id: typeof f.id === "string" && f.id ? f.id : `fact-${Date.now()}-${idx}`,
          text: f.text.trim(),
          category: validCategories.includes(f.category) ? f.category : "चैनल तथ्य",
          createdAt: typeof f.createdAt === "string" ? f.createdAt : new Date().toISOString().slice(0, 10),
        }))
    : [];

  const chatHistory: ChatMessage[] = Array.isArray(obj.chatHistory) && obj.chatHistory.length > 0
    ? obj.chatHistory
        .filter(
          (m): m is ChatMessage =>
            Boolean(m && typeof m.text === "string" && (m.role === "user" || m.role === "assistant"))
        )
        .map((m, idx) => ({
          id: typeof m.id === "string" && m.id ? m.id : `msg-${Date.now()}-${idx}`,
          role: m.role,
          text: m.text,
          timestamp: typeof m.timestamp === "string" ? m.timestamp : "",
          ideas: Array.isArray(m.ideas) ? m.ideas : undefined,
          actionLabel: typeof m.actionLabel === "string" ? m.actionLabel : undefined,
        }))
    : [WELCOME_MESSAGE];

  return {
    customInstruction: typeof obj.customInstruction === "string" ? obj.customInstruction : "",
    facts,
    chatHistory,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : new Date().toISOString(),
  };
}

export function loadMemoryVaultSync(): MemoryVaultData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createDefaultMemoryVault();
    return normalizeVault(JSON.parse(raw));
  } catch {
    return createDefaultMemoryVault();
  }
}

function saveToLocalStorage(vault: MemoryVaultData): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(vault));
  } catch {
    // यदि स्थानीय संग्रहण भर जाए तो सबसे पुराने चैट संदेश कम करके सेव करें
    try {
      const compact: MemoryVaultData = {
        ...vault,
        chatHistory: vault.chatHistory.slice(-40),
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // अनदेखा करें
    }
  }
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB open error"));
  });
}

export async function loadMemoryVaultFromIndexedDB(): Promise<MemoryVaultData | null> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        if (!req.result) {
          resolve(null);
          return;
        }
        const normalized = normalizeVault(req.result);
        saveToLocalStorage(normalized);
        resolve(normalized);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function saveMemoryVault(vault: MemoryVaultData): Promise<void> {
  const updated: MemoryVaultData = {
    ...vault,
    updatedAt: new Date().toISOString(),
  };

  // तुरंत localStorage में सिंक करें
  saveToLocalStorage(updated);

  // स्थायी रूप से IndexedDB में भी सेव करें
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(updated, RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // localStorage पहले ही सेव हो चुका है
  }
}

export function parseMemoryBackupJson(jsonText: string): MemoryVaultData | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object") return null;
    if (!("facts" in parsed) && !("chatHistory" in parsed) && !("customInstruction" in parsed)) {
      return null;
    }
    return normalizeVault(parsed);
  } catch {
    return null;
  }
}
