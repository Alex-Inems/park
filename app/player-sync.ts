const PLAYER_ID_KEY = "hangout-player-id";
const NAME_KEY = "hangout-name";
const DISMISS_KEY = "hangout-pwa-dismiss";

export type PlayerItem = {
  kind: string;
  name: string;
  qty: number;
};

export type PlayerRecord = {
  id: string;
  name: string;
  look: number[];
  cash: number;
  items: PlayerItem[];
  preferences: Record<string, unknown>;
};

type SyncInput = {
  event: "login" | "look" | "enter" | "sync";
  name?: string;
  look?: number[];
  cash?: number;
  items?: PlayerItem[];
  preferences?: Record<string, unknown>;
};

let remembered: { name?: string; look?: number[] } = {};

export function rememberPlayer(name?: string, look?: number[]) {
  if (name) remembered.name = name;
  if (look) remembered.look = look;
}

export function playerId() {
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) {
      return existing;
    }
    const next = window.crypto.randomUUID();
    window.localStorage.setItem(PLAYER_ID_KEY, next);
    return next;
  } catch {
    return "00000000-0000-4000-8000-000000000000";
  }
}

function clientContext() {
  const nav = window.navigator as Navigator & { userAgentData?: { platform?: string } };
  return {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    locale: Intl.DateTimeFormat().resolvedOptions().locale || nav.language,
    language: nav.language,
    languages: [...(nav.languages ?? [])].join(","),
    platform: nav.userAgentData?.platform || nav.platform,
    userAgent: nav.userAgent,
    referrer: document.referrer || undefined,
    screen: `${window.screen.width}x${window.screen.height}@${window.devicePixelRatio || 1}`,
    standalone:
      Boolean((nav as Navigator & { standalone?: boolean }).standalone) ||
      window.matchMedia("(display-mode: standalone)").matches,
  };
}

function localPreferences(extra?: Record<string, unknown>) {
  const preferences: Record<string, unknown> = { ...extra };
  try {
    preferences.pwaDismiss = window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    /* ignore */
  }
  return preferences;
}

let lookTimer = 0;

function postPlayer(input: SyncInput) {
  rememberPlayer(input.name, input.look);
  const body = {
    id: playerId(),
    event: input.event,
    name: input.name ?? remembered.name ?? undefined,
    look: input.look ?? remembered.look,
    cash: input.cash,
    items: input.items,
    preferences: localPreferences(input.preferences),
    client: clientContext(),
  };
  try {
    fetch("/api/player", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}

export function syncPlayer(input: SyncInput) {
  if (input.event === "look") {
    window.clearTimeout(lookTimer);
    lookTimer = window.setTimeout(() => postPlayer(input), 700);
    return;
  }
  postPlayer(input);
}

export async function loadRemotePlayer(): Promise<PlayerRecord | null> {
  try {
    const response = await fetch(`/api/player?id=${encodeURIComponent(playerId())}`);
    if (!response.ok) return null;
    const data = (await response.json()) as { player?: PlayerRecord | null };
    return data.player ?? null;
  } catch {
    return null;
  }
}

export function savedLocalName() {
  try {
    return window.localStorage.getItem(NAME_KEY)?.trim().slice(0, 16) ?? "";
  } catch {
    return "";
  }
}
