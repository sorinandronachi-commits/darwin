import { createClient } from "npm:@supabase/supabase-js@2";

const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, { auth: { persistSession: false } });

export const MODELS = { fast: "claude-haiku-5-5", smart: "claude-sonnet-5-5" };

const PRICES: Record<string, [number, number]> = { "claude-haiku-5-5": [0.1, 0.5], "claude-sonnet-5-5": [2, 10] };

export type Meter = { cost: number };
export type Artist = { artist_key: string; name: string; youtube_handle: string; channel_id: string | null; subscribers: number | null; description: string | null; reply_enabled: boolean };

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

export function chunk<T>(list: T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let i = 0; i < list.length; i += size) parts.push(list.slice(i, i + size));
  return parts;
}

export async function pool<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i]);
    }
  }));
  return results;
}

export async function getArtist(key: string): Promise<Artist> {
  const row = check(await db.from("artisti").select("*").eq("artist_key", key).maybeSingle());
  if (!row) throw new AppError("Artist necunoscut", 404);
  return row as Artist;
}

export async function stare(key: string): Promise<any> {
  return check(await db.rpc("darwin_stare", { p_artist: key }));
}

export async function spentToday(): Promise<number> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const rows = check(await db.from("jurnal").select("cost_usd").gte("created_at", since.toISOString()));
  return (rows as { cost_usd: number }[]).reduce((total, row) => total + Number(row.cost_usd), 0);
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

async function request(body: unknown): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": env("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return response.json();
    const detail = await response.text();
    if ((response.status === 429 || response.status >= 500) && attempt < 3) {
      const wait = Number(response.headers.get("retry-after")) || 2 ** (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, Math.min(wait, 20) * 1000));
      continue;
    }
    throw new AppError(`Claude ${response.status}: ${detail.slice(0, 300)}`, 502);
  }
}

type Ask = {
  model: string;
  system: string;
  meter: Meter;
  content?: string;
  messages?: any[];
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
  schema?: Record<string, unknown>;
  tools?: unknown[];
};

export async function aiMode(): Promise<string> {
  const row = check(await db.from("intern").select("valoare").eq("cheie", "ai").maybeSingle()) as { valoare: string } | null;
  return row?.valoare || "oprit";
}

export async function claude(ask: Ask): Promise<{ text: string; blocks: any[]; messages: any[] }> {
  const mode = await aiMode();
  if (mode === "oprit") throw new AppError("AI-ul este oprit pana la finalizarea proiectului", 503);
  const model = mode === "complet" || ask.tools ? ask.model : MODELS.fast;
  const messages: any[] = ask.messages ? [...ask.messages] : [{ role: "user", content: ask.content }];
  const blocks: any[] = [];
  for (let turn = 0; turn < 5; turn++) {
    const body: any = { model, max_tokens: ask.maxTokens || 8000, system: ask.system, messages, output_config: { effort: ask.effort || "low" } };
    if (ask.schema) body.output_config.format = { type: "json_schema", schema: ask.schema };
    if (ask.tools) body.tools = ask.tools;
    const result = await request(body);
    const usage = result.usage || {};
    const [input, output] = PRICES[model];
    const read = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0);
    ask.meter.cost += (read * input + (usage.output_tokens || 0) * output) / 1e6 + (usage.server_tool_use?.web_search_requests || 0) * 0.01;
    blocks.push(...result.content);
    messages.push({ role: "assistant", content: result.content });
    if (result.stop_reason === "pause_turn") continue;
    if (result.stop_reason === "refusal") throw new AppError("Claude a refuzat cererea", 502);
    if (result.stop_reason === "max_tokens") throw new AppError("Raspunsul a fost prea lung", 502);
    const text = result.content.filter((part: any) => part.type === "text").map((part: any) => part.text).join("");
    return { text, blocks, messages };
  }
  throw new AppError("Claude nu a terminat la timp", 502);
}

export async function structured<T>(ask: Ask & { schema: Record<string, unknown> }): Promise<T> {
  const { text } = await claude(ask);
  return JSON.parse(text) as T;
}

export const text = { type: "string" };
export const integer = { type: "integer" };
export const list = (items: unknown) => ({ type: "array", items });
export const oneOf = (...values: string[]) => ({ type: "string", enum: values });
export const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
