const CHATS_KEY = "ai-assistant.chats.v1";
const THEME_KEY = "ai-assistant.theme.v1";

export function loadChats() {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CHATS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveChats(chats) {
  if (typeof window === "undefined") return;
  try {
    // Don't persist huge base64 attachments — keep storage light.
    const slim = chats.map((c) => ({
      ...c,
      messages: c.messages.map((m) => ({
        ...m,
        attachments: (m.attachments || []).map((a) => ({
          kind: a.kind,
          name: a.name,
          mediaType: a.mediaType,
          // drop heavy data on persist; previews are regenerated on send only
        })),
      })),
    }));
    localStorage.setItem(CHATS_KEY, JSON.stringify(slim));
  } catch {
    /* storage full or unavailable — ignore */
  }
}

export function loadTheme() {
  if (typeof window === "undefined") return "light";
  try {
    return localStorage.getItem(THEME_KEY) || "light";
  } catch {
    return "light";
  }
}

export function saveTheme(theme) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

export function newChat() {
  return {
    id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title: "New chat",
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
