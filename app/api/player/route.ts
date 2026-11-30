import { after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ClientInfo = {
  timezone?: string;
  locale?: string;
  language?: string;
  languages?: string;
  platform?: string;
  userAgent?: string;
  referrer?: string;
  screen?: string;
  standalone?: boolean;
};

type Body = {
  id?: string;
  event?: string;
  name?: string;
  look?: unknown;
  cash?: unknown;
  items?: unknown;
  preferences?: unknown;
  client?: ClientInfo;
};

function text(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const next = value.trim().slice(0, max);
  return next || null;
}

function lookCodes(value: unknown) {
  if (!Array.isArray(value)) return null;
  const next = [2, 0, 0, 0, 0];
  for (let slot = 0; slot < 5; slot += 1) {
    next[slot] = Math.abs(Math.trunc(Number(value[slot]) || 0));
  }
  next[3] %= 2;
  next[4] %= 5;
  return next;
}

function items(value: unknown) {
  if (!Array.isArray(value)) return null;
  const next: Array<{ kind: string; name: string; qty: number }> = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as { kind?: unknown; name?: unknown; qty?: unknown };
    const kind = text(row.kind, 24);
    if (!kind) continue;
    next.push({
      kind,
      name: text(row.name, 40) || kind,
      qty: Math.max(1, Math.trunc(Number(row.qty) || 1)),
    });
  }
  return next;
}

function jsonObject(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function clientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for") || headers.get("x-real-ip") || headers.get("cf-connecting-ip") || headers.get("true-client-ip") || "";
  const ip = forwarded.split(",")[0]?.trim() || "";
  return ip.slice(0, 64) || null;
}

function headerGeo(headers: Headers) {
  const country = headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry");
  const region = headers.get("x-vercel-ip-country-region") || headers.get("cf-region");
  const city = headers.get("x-vercel-ip-city") || headers.get("cf-ipcity");
  const latitude = Number(headers.get("x-vercel-ip-latitude") || headers.get("cf-iplatitude"));
  const longitude = Number(headers.get("x-vercel-ip-longitude") || headers.get("cf-iplongitude"));
  const timezone = headers.get("x-vercel-ip-timezone") || headers.get("cf-timezone");
  return {
    country: country && country !== "XX" ? country : null,
    region: region || null,
    city: city || null,
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    timezone: timezone || null,
    source: country ? "edge" : null,
  };
}

function isLocalIp(ip: string | null) {
  if (!ip) return true;
  return ip === "127.0.0.1" || ip === "::1" || ip.startsWith("10.") || ip.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip);
}

async function lookupIp(ip: string | null) {
  if (!ip || isLocalIp(ip)) return null;
  try {
    const response = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,region,city,latitude,longitude,timezone`,
      { signal: AbortSignal.timeout(2500) },
    );
    const data = (await response.json()) as {
      success?: boolean;
      country?: string;
      region?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
      timezone?: { id?: string } | string;
    };
    if (!data?.success) return null;
    const timezone = typeof data.timezone === "string" ? data.timezone : data.timezone?.id;
    return {
      country: data.country || null,
      region: data.region || null,
      city: data.city || null,
      latitude: typeof data.latitude === "number" ? data.latitude : null,
      longitude: typeof data.longitude === "number" ? data.longitude : null,
      timezone: timezone || null,
      source: "ipwho.is",
    };
  } catch {
    return null;
  }
}

async function recordLogin(input: {
  playerId: string;
  event: string;
  ip: string | null;
  edge: ReturnType<typeof headerGeo>;
  client: ClientInfo;
  userAgent: string | null;
}) {
  const looked = input.edge.country ? null : await lookupIp(input.ip);
  const geo = looked ?? input.edge;
  const local = isLocalIp(input.ip);
  const supabase = supabaseAdmin();
  const place = {
    country: geo.country,
    region: geo.region,
    city: geo.city || (local ? "local" : null),
    latitude: geo.latitude,
    longitude: geo.longitude,
    timezone: input.client.timezone || geo.timezone,
    source: geo.source || (local ? "local" : null),
  };
  await supabase.from("player_logins").insert({
    player_id: input.playerId,
    event: input.event,
    ip: input.ip,
    ...place,
    locale: input.client.locale || null,
    languages: input.client.languages || null,
    language: input.client.language || null,
    platform: input.client.platform || null,
    user_agent: input.userAgent,
    referrer: input.client.referrer || null,
    screen: input.client.screen || null,
    standalone: Boolean(input.client.standalone),
  });
  const current = await supabase.from("players").select("login_count").eq("id", input.playerId).maybeSingle();
  const count = Math.max(0, Number(current.data?.login_count) || 0) + 1;
  await supabase
    .from("players")
    .update({
      last_ip: input.ip,
      last_country: place.country,
      last_region: place.region,
      last_city: place.city,
      last_timezone: place.timezone,
      last_locale: input.client.locale || null,
      last_platform: input.client.platform || null,
      last_user_agent: input.userAgent,
      last_login_at: new Date().toISOString(),
      login_count: count,
    })
    .eq("id", input.playerId);
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return Response.json({ player: null }, { status: 400 });
  try {
    const { data, error } = await supabaseAdmin().from("players").select("id,name,look,cash,items,preferences").eq("id", id).maybeSingle();
    if (error) return Response.json({ player: null, error: error.message }, { status: 500 });
    return Response.json({ player: data });
  } catch (error) {
    return Response.json({ player: null, error: error instanceof Error ? error.message : "supabase" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const id = text(body.id, 36);
  if (!id || !UUID.test(id)) return Response.json({ ok: false }, { status: 400 });
  const event = text(body.event, 16) || "sync";
  const name = text(body.name, 16);
  const look = lookCodes(body.look);
  const cash = body.cash == null ? null : Math.max(0, Math.trunc(Number(body.cash) || 0));
  const bag = items(body.items);
  const preferences = jsonObject(body.preferences);
  const client = jsonObject(body.client) as ClientInfo | null;
  const now = new Date().toISOString();
  const row: Record<string, unknown> = {
    id,
    last_seen_at: now,
    updated_at: now,
  };
  if (name) row.name = name;
  if (look) row.look = look;
  if (cash != null) row.cash = cash;
  if (bag) row.items = bag;
  if (preferences) row.preferences = preferences;
  if (client?.timezone) row.last_timezone = client.timezone;
  if (client?.locale) row.last_locale = client.locale;
  if (client?.platform) row.last_platform = client.platform;

  try {
    const { error } = await supabaseAdmin().from("players").upsert(row, { onConflict: "id" });
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "supabase" }, { status: 500 });
  }

  if (event === "login" || event === "enter") {
    const ip = clientIp(request.headers);
    const userAgent = text(client?.userAgent, 400) || text(request.headers.get("user-agent"), 400);
    const edge = headerGeo(request.headers);
    after(() =>
      recordLogin({
        playerId: id,
        event,
        ip,
        edge,
        client: client ?? {},
        userAgent,
      }).catch(() => undefined),
    );
  }

  return Response.json({ ok: true });
}
