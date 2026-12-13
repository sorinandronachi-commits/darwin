import { AppError, Artist, Meter, aiMode, check, db, env, getArtist, spentToday, stare } from "./lib.ts";
import { addArtist, analyze, collect, draftOne, drafts, reply, report, saveRules } from "./fani.ts";
import { addOffer, analyzeOffer, savePreferences, searchBrands, setStatus } from "./branduri.ts";
import { generate, toPlan } from "./continut.ts";
import { analyzeAll, ask, plan, setTask } from "./manager.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-app-code, x-intern-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

const PAID = ["analizeaza", "ciorne", "ciorna", "raport", "branduri_cauta", "oferta_analizeaza", "continut_genereaza", "manager_plan", "manager_intreaba", "sef_analizeaza", "tick"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function authorize(req: Request) {
  const token = req.headers.get("x-intern-token");
  if (token) {
    const row = check(await db.from("intern").select("valoare").eq("cheie", "token").maybeSingle()) as { valoare: string };
    if (token === row.valoare) return;
  }
  const code = env("APP_CODE");
  if (decodeURIComponent(req.headers.get("x-app-code") || "").trim() === code) return;
  await new Promise((resolve) => setTimeout(resolve, 1200));
  throw new AppError("Cod de acces gresit", 401);
}

async function run<T extends { mesaj?: string }>(artist: string | null, agent: string, action: string, work: (meter: Meter) => Promise<T>) {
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

async function tick() {
  if (!Deno.env.get("ANTHROPIC_API_KEY") || !Deno.env.get("YOUTUBE_API_KEY")) return { mesaj: "Lipsesc cheile" };
  const artists = check(await db.from("artisti").select("*").eq("active", true)) as Artist[];
  const last = async (artist: string, action: string) => {
    const rows = check(await db.from("jurnal").select("created_at").eq("artist_key", artist).eq("actiune", action).eq("stare", "ok").order("id", { ascending: false }).limit(1)) as { created_at: string }[];
    return rows.length ? new Date(rows[0].created_at).getTime() : 0;
  };
  const ages = await Promise.all(artists.map(async (artist) => ({ artist, at: await last(artist.artist_key, "colectare") })));
  const due = ages.sort((a, b) => a.at - b.at)[0];
  if (!due) return { mesaj: "Nu exista artisti" };
  const key = due.artist.artist_key;
  const hour = 3600 * 1000;
  const done: string[] = [];
  const paused = await aiMode() === "oprit";
  if (Date.now() - due.at > 6 * hour) {
    await run(key, "Fani", "colectare", () => collect(due.artist));
    if (paused) return { mesaj: "colectare fara AI" };
    await run(key, "Fani", "analiza", (meter) => analyze(due.artist, 400, meter));
    await run(key, "Fani", "raspunsuri", (meter) => drafts(due.artist, meter));
    done.push("colectare");
  }
  if (!paused && Date.now() - await last(key, "raport") > 22 * hour) {
    await run(key, "Fani", "raport", (meter) => report(due.artist, meter));
    done.push("raport");
  }
  return { mesaj: done.join(", ") || "Nimic de facut" };
}

async function handle(body: any) {
  const action = String(body.action || "");
  if (PAID.includes(action)) {
    const limit = Number(Deno.env.get("DAILY_LIMIT_USD") || 2);
    if (await spentToday() >= limit) throw new AppError(`Limita zilnica de ${limit}$ pentru AI a fost atinsa`, 429);
  }
  if (action === "tick") return tick();
  if (action === "artist_adauga") return run(null, "Manager", "artist nou", () => addArtist(body.handle));
  const artist = await getArtist(String(body.artist || "albertnbn"));
  const key = artist.artist_key;
  switch (action) {
    case "stare": return stare(key);
    case "colectare": return run(key, "Fani", "colectare", () => collect(artist));
    case "analizeaza": return run(key, "Fani", "analiza", (meter) => analyze(artist, Number(body.limit), meter));
    case "ciorne": return run(key, "Fani", "raspunsuri", (meter) => drafts(artist, meter));
    case "ciorna": return run(key, "Fani", "raspuns personal", (meter) => draftOne(artist, String(body.comment), meter));
    case "raport": return run(key, "Fani", "raport", (meter) => report(artist, meter));
    case "raspuns": return reply(artist, String(body.comment), String(body.decizie), String(body.text || ""));
    case "reguli": return saveRules(artist, body.reguli);
    case "preferinte": return savePreferences(artist, body.preferinte);
    case "branduri_cauta": return run(key, "Branduri", "cautare", (meter) => searchBrands(artist, meter, body.zona));
    case "brand_status": return setStatus(artist, Number(body.id), String(body.status));
    case "oferta_adauga": return run(key, "Branduri", "oferta noua", () => addOffer(artist, body.oferta));
    case "oferta_analizeaza": return run(key, "Branduri", "analiza oferta", (meter) => analyzeOffer(artist, Number(body.id), meter));
    case "continut_genereaza": return run(key, "Continut", "pachet promo", (meter) => generate(artist, String(body.post_key), String(body.brief || ""), meter));
    case "calendar_in_plan": return run(key, "Continut", "calendar in plan", () => toPlan(artist, Number(body.id)));
    case "manager_plan": return run(key, "Manager", "plan", (meter) => plan(artist, meter));
    case "manager_intreaba": return run(key, "Manager", "intrebare", (meter) => ask(artist, body.intrebare, body.istoric, meter));
    case "sarcina_status": return setTask(artist, Number(body.id), String(body.status));
    case "sef_analizeaza": return run(key, "Seful", "analiza completa", (meter) => analyzeAll(artist, meter));
    default: throw new AppError("Actiune necunoscuta");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (req.method === "GET") {
      return json({ ok: true, secrete: { anthropic: Boolean(Deno.env.get("ANTHROPIC_API_KEY")), youtube: Boolean(Deno.env.get("YOUTUBE_API_KEY")), cod: Boolean(Deno.env.get("APP_CODE")) } });
    }
    await authorize(req);
    return json(await handle(await req.json()));
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    console.error(error);
    return json({ error: (error as Error).message }, status);
  }
});
