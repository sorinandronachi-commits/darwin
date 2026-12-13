import { AppError, Artist, aiMode, check, db, env, getArtist, run, setting, stare } from "./lib.ts";
import { drafts, gatherReplies, learn, questions, saveVoice, voice } from "./voce.ts";
import { addRival, analyzeMarket, analyzeMentions, findMentions, refreshRivals, removeRival } from "./piata.ts";
import { markRead, refreshAlerts, telegramLink, telegramPush, telegramStart, telegramState, telegramStop } from "./alerte.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-app-code, x-intern-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function authorize(req: Request) {
  const token = req.headers.get("x-intern-token");
  if (token && token === await setting("token")) return true;
  if (decodeURIComponent(req.headers.get("x-app-code") || "").trim() === env("APP_CODE")) return false;
  await new Promise((resolve) => setTimeout(resolve, 1200));
  throw new AppError("Cod de acces gresit", 401);
}

async function lists(key: string) {
  const [mentions, rivals, tests] = await Promise.all([
    db.from("mentiuni").select("*").eq("artist_key", key).order("vizualizari", { ascending: false }).limit(30),
    db.from("rivali").select("*").eq("artist_key", key).order("abonati", { ascending: false }),
    db.from("teste").select("*").eq("artist_key", key).order("id", { ascending: false }).limit(60),
  ]);
  return { mentions: check(mentions) as any[], rivals: check(rivals) as any[], tests: check(tests) as any[] };
}

async function alertsFor(artist: Artist) {
  const [data, extra, saved] = await Promise.all([stare(artist.artist_key), lists(artist.artist_key), voice(artist.artist_key)]);
  const alerts = await refreshAlerts(artist, data, extra.mentions, extra.rivals, extra.tests, saved.raspunsuri.length);
  return { ...extra, saved, alerts };
}

async function overview(artist: Artist) {
  const key = artist.artist_key;
  const [state, replies, about, market, telegram, mode] = await Promise.all([
    alertsFor(artist),
    db.from("replici").select("text,context,likes", { count: "exact" }).eq("artist_key", key).order("likes", { ascending: false }).limit(5),
    db.from("analize").select("continut,created_at").eq("artist_key", key).eq("tip", "despre").order("id", { ascending: false }).limit(1),
    db.from("analize").select("continut,created_at").eq("artist_key", key).eq("tip", "piata").order("id", { ascending: false }).limit(1),
    telegramState(artist),
    aiMode(),
  ]);
  return {
    ai: mode,
    voce: state.saved,
    intrebari: await questions(key, state.saved.raspunsuri),
    replici: { total: replies.count || 0, exemple: check(replies) },
    mentiuni: state.mentions,
    despre: (check(about) as any[])[0] || null,
    rivali: state.rivals,
    piata: (check(market) as any[])[0] || null,
    teste: state.tests,
    notificari: state.alerts,
    telegram,
  };
}

const clean = (value: unknown, max = 1e12) => (value === "" || value === null || value === undefined ? null : Math.max(0, Math.min(max, Number(value) || 0)));

async function addTests(artist: Artist, batch: string, variants: any[]) {
  const rows = (Array.isArray(variants) ? variants : []).slice(0, 8).map((item) => ({
    artist_key: artist.artist_key,
    lot: String(batch || "Test nou").slice(0, 120),
    nume: String(item.nume || "Clip").slice(0, 80),
    hook: String(item.hook || "").slice(0, 160),
    start_sec: Math.round(Number(item.start) || 0),
    durata: Math.round(Number(item.durata) || 15),
  }));
  if (!rows.length) throw new AppError("Nu exista clipuri de adaugat");
  check(await db.from("teste").insert(rows));
  return { mesaj: `${rows.length} clipuri in lista de test` };
}

async function saveTest(artist: Artist, body: any) {
  const changes: Record<string, unknown> = {};
  if (body.postat) Object.assign(changes, { status: "postat", postat_la: new Date().toISOString() });
  if (body.cifre) {
    const values = body.cifre;
    for (const field of ["vizualizari", "aprecieri", "comentarii", "distribuiri", "salvari"]) changes[field] = clean(values[field]);
    changes.retentie = clean(values.retentie, 100);
    if (changes.vizualizari) changes.status = "masurat";
  }
  const rows = check(await db.from("teste").update(changes).eq("artist_key", artist.artist_key).eq("id", Number(body.id)).select("id")) as unknown[];
  if (!rows.length) throw new AppError("Clipul nu exista", 404);
  return { mesaj: "Salvat" };
}

async function removeTest(artist: Artist, id: number) {
  check(await db.from("teste").delete().eq("artist_key", artist.artist_key).eq("id", id));
  return { mesaj: "Sters" };
}

async function darwin(artist: string, action: string, extra: Record<string, unknown> = {}) {
  const response = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/darwin`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-intern-token": await setting("token") },
    body: JSON.stringify({ action, artist, ...extra }),
  });
  if (!response.ok) throw new AppError((await response.json().catch(() => ({}))).error || `darwin ${response.status}`, 502);
  return response.json();
}

async function lastRun(artist: string, action: string) {
  const rows = check(await db.from("jurnal").select("created_at").eq("artist_key", artist).eq("actiune", action).eq("stare", "ok").order("id", { ascending: false }).limit(1)) as { created_at: string }[];
  return rows.length ? Date.parse(rows[0].created_at) : 0;
}

async function tick() {
  const artists = check(await db.from("artisti").select("*").eq("active", true)) as Artist[];
  const ages = await Promise.all(artists.map(async (artist) => ({ artist, at: await lastRun(artist.artist_key, "colectare") })));
  const due = ages.sort((a, b) => a.at - b.at)[0];
  const done: string[] = [];
  const attempt = async (label: string, work: () => Promise<unknown>) => {
    try {
      await work();
      done.push(label);
    } catch (error) {
      console.error(label, error);
    }
  };
  if (due) {
    const artist = due.artist;
    const key = artist.artist_key;
    const hour = 3600000;
    const paused = await aiMode() === "oprit";
    const collected = Date.now() - due.at > 6 * hour;
    if (collected) await attempt("colectare", () => darwin(key, "colectare"));
    if (collected && !paused) {
      await attempt("analiza", () => darwin(key, "analizeaza", { limit: 400 }));
      await attempt("raspunsuri", () => run(key, "Fani", "raspunsuri", (meter) => drafts(artist, meter)));
    }
    if (!paused && Date.now() - await lastRun(key, "raport") > 22 * hour) await attempt("raport", () => darwin(key, "raport"));
    if (Date.now() - await lastRun(key, "replici") > 22 * hour) await attempt("replici", () => run(key, "Fani", "replici", () => gatherReplies(artist)));
    else if (Date.now() - await lastRun(key, "despre") > 22 * hour) await attempt("despre", () => run(key, "Fani", "despre", () => findMentions(artist)));
    else if (Date.now() - await lastRun(key, "artisti") > 22 * hour) await attempt("artisti", () => run(key, "Analiza", "artisti", () => refreshRivals(artist)));
  }
  let sent = 0;
  for (const artist of artists) await attempt("notificari", async () => (sent += await telegramPush(artist, (await alertsFor(artist)).alerts)));
  return { mesaj: `${done.join(", ") || "nimic"}; trimise ${sent}` };
}

async function handle(body: any, intern: boolean) {
  const action = String(body.action || "");
  if (action === "tick") {
    if (!intern) throw new AppError("Actiune necunoscuta");
    return tick();
  }
  const artist = await getArtist(String(body.artist || "albertnbn"));
  const key = artist.artist_key;
  switch (action) {
    case "stare": return overview(artist);
    case "voce_salveaza": return saveVoice(artist, body);
    case "voce_invata": return run(key, "Fani", "voce", (meter) => learn(artist, meter));
    case "replici_aduna": return run(key, "Fani", "replici", () => gatherReplies(artist));
    case "raspunsuri": return run(key, "Fani", "raspunsuri", (meter) => drafts(artist, meter, body.comment ? String(body.comment) : undefined, Boolean(body.rescrie)));
    case "mentiuni_cauta": return run(key, "Fani", "despre", () => findMentions(artist));
    case "mentiuni_analizeaza": return run(key, "Fani", "analiza despre", (meter) => analyzeMentions(artist, meter));
    case "rival_adauga": return run(key, "Analiza", "artist urmarit", () => addRival(artist, body.nume));
    case "rival_sterge": return removeRival(artist, String(body.id));
    case "rivali_actualizeaza": return run(key, "Analiza", "artisti", () => refreshRivals(artist));
    case "piata_analizeaza": return run(key, "Analiza", "analiza artisti", (meter) => analyzeMarket(artist, meter));
    case "test_adauga": return addTests(artist, body.lot, body.variante);
    case "test_salveaza": return saveTest(artist, body);
    case "test_sterge": return removeTest(artist, Number(body.id));
    case "notificare_citita": return markRead(artist, body.id === "toate" ? "toate" : Number(body.id));
    case "telegram_start": return telegramStart(artist);
    case "telegram_leaga": return telegramLink(artist);
    case "telegram_opreste": return telegramStop(artist);
    case "telegram_trimite": return { mesaj: `Trimis pe Telegram: ${await telegramPush(artist, (await alertsFor(artist)).alerts, true)} notificari` };
    default: throw new AppError("Actiune necunoscuta");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method === "GET") return json({ ok: true, telegram: Boolean(Deno.env.get("TELEGRAM_BOT_TOKEN")) });
    const intern = await authorize(req);
    return json(await handle(await req.json(), intern));
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    console.error(error);
    return json({ error: (error as Error).message }, status);
  }
});
