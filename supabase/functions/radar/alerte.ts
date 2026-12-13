import { AppError, Artist, check, db, setting } from "./lib.ts";

export type Alert = { cheie: string; tip: string; titlu: string; detaliu: string; tinta: string; prioritate: number };

const DAY = 86400000;

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

const big = (value: number) => (value >= 1e6 ? `${(value / 1e6).toFixed(1)} mil.` : value >= 1e4 ? `${Math.round(value / 1000)} mii` : String(value));

const short = (value: string, size = 60) => (String(value).length > size ? String(value).slice(0, size - 1).trim() + "..." : String(value));

export function buildAlerts(input: { data: any; now: number; questions: number; voiced: number; mentions: any[]; rivals: any[]; tests: any[] }): Alert[] {
  const { data, now } = input;
  const today = new Date(now).toISOString().slice(0, 10);
  const week = `s${Math.floor((now / DAY + 3) / 7)}`;
  const out: Alert[] = [];
  const add = (cheie: string, tip: string, titlu: string, detaliu: string, tinta: string, prioritate: number) => out.push({ cheie, tip, titlu, detaliu, tinta, prioritate });
  const drafts = Number(data.totaluri?.ciorne || 0);
  if (drafts) add(`ciorne:${today}`, "fani", drafts === 1 ? "1 raspuns asteapta aprobarea ta" : `${drafts} raspunsuri asteapta aprobarea ta`, "Le citesti, le schimbi daca vrei si le postezi.", "fani:raspunsuri", 1);
  if (input.questions >= 3) add(`intrebari:${week}`, "fani", `${input.questions} intrebari de la fani fara raspuns`, "Intreaba de concerte si de piese noi. Un raspuns sau o postare le acopera pe toate.", "fani:raspunsuri", 2);
  if (!input.voiced) add("voce:inceput", "fani", "Arata-ne cum vorbesti", "Raspunde la cateva intrebari, ca raspunsurile sa sune ca tine.", "fani:voce", 1);
  const posts = [...(data.postari || [])].filter((post: any) => post.published_at).sort((a: any, b: any) => Date.parse(b.published_at) - Date.parse(a.published_at));
  if (posts.length) {
    const latest = posts[0];
    const age = (now - Date.parse(latest.published_at)) / DAY;
    const usual = median(posts.slice(1).map((post: any) => Number(post.views)));
    if (usual && age <= 30 && Number(latest.views) > usual * 1.3) add(`urca:${latest.post_id}`, "analiza", `"${short(latest.title, 44)}" merge peste media ta`, `${big(Number(latest.views))} vizualizari, de ${(Number(latest.views) / usual).toFixed(1)} ori mediana. Acum e momentul sa faci clipuri din el.`, "continut:clipuri", 1);
    if (usual && age >= 7 && age <= 30 && Number(latest.views) < usual * 0.5) add(`slab:${latest.post_id}`, "analiza", `"${short(latest.title, 44)}" merge sub media ta`, `${big(Number(latest.views))} vizualizari fata de ${big(usual)} de obicei. Incearca alte clipuri si alt text de inceput.`, "continut:clipuri", 2);
    if (age > 14) add(`pauza:${week}`, "analiza", `Nu ai postat de ${Math.floor(age)} zile pe YouTube`, "Un clip scurt dintr-o piesa veche tine publicul aproape.", "continut:clipuri", 2);
  }
  const critic = (data.critici || [])[0];
  if (critic && Number(critic.likes) >= 20) add(`critica:${critic.comment_key}`, "fani", `O critica a strans ${critic.likes} aprecieri`, `"${short(critic.text, 90)}"`, "fani:spun", 2);
  for (const brand of (data.branduri || []).filter((item: any) => item.oferta && !item.analiza_oferta && item.status !== "respins").slice(0, 3)) add(`oferta:${brand.id}`, "branduri", `Oferta de la ${brand.nume} asteapta verificarea`, "Vezi daca merita inainte sa raspunzi.", "branduri", 1);
  const due = (data.sarcini || []).filter((task: any) => task.status !== "gata" && task.zi && task.zi <= today);
  if (due.length) add(`sarcini:${today}`, "manager", due.length === 1 ? "Ai o sarcina pentru azi" : `Ai ${due.length} sarcini pentru azi`, short(due.map((task: any) => task.titlu).join("; "), 110), "acasa:plan", 2);
  const fresh = input.mentions.filter((item) => item.tip !== "oficial" && now - Date.parse(item.publicat) < 14 * DAY && Number(item.vizualizari) >= 5000).sort((a, b) => Number(b.vizualizari) - Number(a.vizualizari))[0];
  if (fresh) add(`despre:${fresh.video_id}`, "fani", `Un video despre tine are ${big(Number(fresh.vizualizari))} vizualizari`, `${fresh.canal}: "${short(fresh.titlu, 70)}"`, "fani:despre", 2);
  const hits = input.rivals.filter((row) => !row.propriu).flatMap((row) => {
    const usual = median(row.video.map((video: any) => Number(video.views)));
    return row.video.filter((video: any) => now - Date.parse(video.publicat) < 7 * DAY && Number(video.views) > usual * 1.5 && usual > 0).map((video: any) => ({ ...video, nume: row.nume }));
  }).sort((a, b) => b.views - a.views);
  if (hits[0]) add(`rival:${hits[0].id}`, "analiza", `${hits[0].nume} prinde acum`, `"${short(hits[0].titlu, 60)}" are ${big(hits[0].views)} vizualizari in mai putin de o saptamana.`, "analiza:artisti", 2);
  const waiting = input.tests.filter((item) => item.status === "postat" && item.postat_la && now - Date.parse(item.postat_la) > DAY);
  if (waiting.length) add(`rezultate:${today}`, "continut", `Scrie rezultatele la ${waiting.length} clipuri din test`, "Au trecut 24 de ore. Cu cifrele lor alegem castigatorul.", "continut:test", 1);
  const queued = input.tests.filter((item) => item.status === "de_postat").length;
  if (queued) add(`deposta:${week}`, "continut", `${queued} clipuri asteapta in lista de test`, "Posteaza-le ca Trial Reels, apoi marcheaza-le aici.", "continut:test", 3);
  return out.sort((a, b) => a.prioritate - b.prioritate);
}

export async function refreshAlerts(artist: Artist, data: any, mentions: any[], rivals: any[], tests: any[], voiced: number) {
  const { count } = await db.from("comentarii").select("comment_key", { count: "exact", head: true }).eq("artist_key", artist.artist_key).eq("reply_status", "nou").like("category", "intrebare%");
  const current = buildAlerts({ data, now: Date.now(), questions: count || 0, voiced, mentions, rivals, tests });
  if (current.length) check(await db.from("notificari").upsert(current.map((item) => ({ ...item, artist_key: artist.artist_key })), { onConflict: "artist_key,cheie" }));
  await db.from("notificari").delete().eq("artist_key", artist.artist_key).lt("created_at", new Date(Date.now() - 45 * DAY).toISOString());
  if (!current.length) return [];
  const rows = check(await db.from("notificari").select("id,cheie,citit,trimis,created_at").eq("artist_key", artist.artist_key).in("cheie", current.map((item) => item.cheie))) as any[];
  const byKey = new Map(rows.map((row) => [row.cheie, row]));
  return current.map((item) => ({ ...item, ...byKey.get(item.cheie) })).filter((item: any) => !item.citit);
}

export async function markRead(artist: Artist, id: number | "toate") {
  let query = db.from("notificari").update({ citit: true }).eq("artist_key", artist.artist_key);
  if (id !== "toate") query = query.eq("id", id);
  check(await query);
  return { mesaj: "Gata" };
}

async function telegram(method: string, body: Record<string, unknown> = {}) {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) throw new AppError("Lipseste secretul TELEGRAM_BOT_TOKEN in Supabase. Fa un bot cu @BotFather si pune token-ul acolo.", 503);
  const response = await fetch(`https://api.telegram.org/bot${token.trim()}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!result.ok) throw new AppError(`Telegram: ${result.description || response.status}`, 502);
  return result.result;
}

const save = async (key: string, value: string) => check(await db.from("intern").upsert({ cheie: key, valoare: value }, { onConflict: "cheie" }));

export async function telegramState(artist: Artist) {
  return { bot: Boolean(Deno.env.get("TELEGRAM_BOT_TOKEN")), conectat: Boolean(await setting(`telegram:${artist.artist_key}`)) };
}

export async function telegramStart(artist: Artist) {
  const me = await telegram("getMe");
  const code = crypto.randomUUID().slice(0, 8);
  await save(`telegram_cod:${artist.artist_key}`, code);
  return { bot: me.username, cod: code, mesaj: "Trimite codul botului" };
}

export async function telegramLink(artist: Artist) {
  const code = await setting(`telegram_cod:${artist.artist_key}`);
  if (!code) throw new AppError("Apasa intai Conecteaza Telegram");
  const updates = await telegram("getUpdates", { limit: 100, offset: -100 });
  const match = updates.map((item: any) => item.message).find((message: any) => message?.text?.includes(code));
  if (!match) throw new AppError("Nu vad inca mesajul cu codul. Trimite-l botului si apasa din nou.");
  await save(`telegram:${artist.artist_key}`, String(match.chat.id));
  check(await db.from("intern").delete().eq("cheie", `telegram_cod:${artist.artist_key}`));
  await telegram("sendMessage", { chat_id: match.chat.id, text: `DARWIN e conectat. Aici primesti notificarile pentru ${artist.name}.` });
  return { mesaj: "Telegram conectat" };
}

export async function telegramStop(artist: Artist) {
  check(await db.from("intern").delete().eq("cheie", `telegram:${artist.artist_key}`));
  return { mesaj: "Nu mai trimit pe Telegram" };
}

export async function telegramPush(artist: Artist, alerts: any[], force = false) {
  const chat = await setting(`telegram:${artist.artist_key}`);
  if (!chat || !Deno.env.get("TELEGRAM_BOT_TOKEN")) {
    if (force) throw new AppError("Telegram nu este conectat");
    return 0;
  }
  const pending = alerts.filter((item) => item.prioritate <= 2 && (force || !item.trimis)).slice(0, 6);
  if (!pending.length) return 0;
  const body = [`DARWIN · ${artist.name}`, "", ...pending.map((item) => `• ${item.titlu}\n${item.detaliu}`), "", "https://darwin.lamp.md"].join("\n");
  await telegram("sendMessage", { chat_id: chat, text: body.slice(0, 4000), disable_web_page_preview: true });
  check(await db.from("notificari").update({ trimis: true }).in("id", pending.map((item) => item.id)));
  return pending.length;
}
