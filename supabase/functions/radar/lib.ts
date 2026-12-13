import { createClient } from "npm:@supabase/supabase-js@2";

const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, { auth: { persistSession: false } });

export const MODELS = { fast: "claude-haiku-5-5", smart: "claude-sonnet-5-5" };

const PRICES: Record<string, [number, number]> = { "claude-haiku-5-5": [0.1, 0.5], "claude-sonnet-5-5": [2, 10] };

export type Meter = { cost: number };
export type Artist = { artist_key: string; name: string; channel_id: string | null; youtube_handle: string; reply_enabled: boolean };

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new AppError(`Lipseste secretul ${name} in Supabase`, 503);
  return value.trim();
}

export function check<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new AppError(result.error.message, 500);
  return result.data as NonNullable<T>;
}

export async function setting(key: string): Promise<string> {
  const row = check(await db.from("intern").select("valoare").eq("cheie", key).maybeSingle()) as { valoare: string } | null;
  return row?.valoare || "";
}

export async function aiMode() {
  return await setting("ai") || "oprit";
}

export async function getArtist(key: string): Promise<Artist> {
  const row = check(await db.from("artisti").select("*").eq("artist_key", key).maybeSingle());
  if (!row) throw new AppError("Artist necunoscut", 404);
  return row as Artist;
}

export async function stare(key: string): Promise<any> {
  return check(await db.rpc("darwin_stare", { p_artist: key }));
}

export async function youtube(path: string, params: Record<string, string>): Promise<any> {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set("key", env("YOUTUBE_API_KEY"));
  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new AppError(`YouTube: ${body?.error?.message || response.status}`, 502);
  }
  return response.json();
}

export async function structured<T>(ask: { system: string; content: string; schema: Record<string, unknown>; meter: Meter; maxTokens?: number }): Promise<T> {
  const mode = await aiMode();
  if (mode === "oprit") throw new AppError("AI-ul este oprit pana la finalizarea proiectului", 503);
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const spent = check(await db.from("jurnal").select("cost_usd").gte("created_at", since.toISOString())) as { cost_usd: number }[];
  const limit = Number(Deno.env.get("DAILY_LIMIT_USD") || 2);
  if (spent.reduce((sum, row) => sum + Number(row.cost_usd), 0) >= limit) throw new AppError(`Limita zilnica de ${limit}$ pentru AI a fost atinsa`, 429);
  const model = mode === "complet" ? MODELS.smart : MODELS.fast;
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": env("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: ask.maxTokens || 8000,
      system: ask.system,
      messages: [{ role: "user", content: ask.content }],
      output_config: { effort: "low", format: { type: "json_schema", schema: ask.schema } },
    }),
  });
  if (!response.ok) throw new AppError(`Claude ${response.status}: ${(await response.text()).slice(0, 300)}`, 502);
  const result = await response.json();
  const [input, output] = PRICES[model];
  ask.meter.cost += ((result.usage?.input_tokens || 0) * input + (result.usage?.output_tokens || 0) * output) / 1e6;
  if (result.stop_reason !== "end_turn") throw new AppError("Raspunsul AI este incomplet. Incearca din nou.", 502);
  return JSON.parse(result.content.filter((part: any) => part.type === "text").map((part: any) => part.text).join("")) as T;
}

export async function run<T extends { mesaj?: string }>(artist: string | null, agent: string, action: string, work: (meter: Meter) => Promise<T>) {
  const meter = { cost: 0 };
  const started = Date.now();
  const log = (state: string, detail: string) => db.from("jurnal").insert({ artist_key: artist, agent, actiune: action, stare: state, detalii: detail.slice(0, 500), cost_usd: meter.cost, durata_ms: Date.now() - started });
  try {
    const out = await work(meter);
    await log("ok", out.mesaj || "");
    return { ...out, cost: meter.cost };
  } catch (error) {
    await log("eroare", (error as Error).message);
    throw error;
  }
}

export const text = { type: "string" };
export const integer = { type: "integer" };
export const list = (items: unknown) => ({ type: "array", items });
export const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
