import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-app-code",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

const TYPES = ["altceva", "studio", "filmare", "postare", "intalnire", "repetitie", "drum", "liber"];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

const money = (value: unknown) => Math.min(10000000, Math.max(0, Number(value) || 0));

const pick = (value: unknown, allowed: string[]) => (allowed.includes(String(value)) ? String(value) : allowed[0]);

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

async function list(artist: string) {
  const [gigs, events] = await Promise.all([
    db.from("concerte").select("*").eq("artist_key", artist).order("data", { ascending: true }).limit(300),
    db.from("evenimente").select("*").eq("artist_key", artist).order("data", { ascending: true }).order("ora", { ascending: true }).limit(1000),
  ]);
  if (gigs.error) throw gigs.error;
  if (events.error) throw events.error;
  return { concerte: gigs.data, evenimente: events.data };
}

async function saveGig(artist: string, body: any) {
  const row = {
    artist_key: artist,
    data: text(body.data, 10),
    ora: text(body.ora, 5),
    oras: text(body.oras, 60),
    loc: text(body.loc, 80),
    onorariu: money(body.onorariu),
    avans: money(body.avans),
    moneda: pick(body.moneda, ["EUR", "RON", "MDL"]),
    stare: pick(body.stare, ["cerere", "confirmat", "anulat"]),
    plata: pick(body.plata, ["neachitat", "avans", "achitat"]),
    contact: text(body.contact, 100),
    note: text(body.note, 400),
  };
  if (!isDay(row.data) || !row.oras) return json({ error: "Completeaza data si orasul" }, 400);
  const id = Number(body.id) || 0;
  const { error } = id ? await db.from("concerte").update(row).eq("id", id).eq("artist_key", artist) : await db.from("concerte").insert(row);
  if (error) throw error;
  return json(await list(artist));
}

async function saveEvent(artist: string, body: any) {
  const row = {
    artist_key: artist,
    data: text(body.data, 10),
    ora: text(body.ora, 5),
    tip: pick(body.tip, TYPES),
    titlu: text(body.titlu, 100),
    note: text(body.note, 400),
    gata: body.gata === true,
  };
  if (!isDay(row.data) || !row.titlu) return json({ error: "Scrie ce ai de facut si alege ziua" }, 400);
  const id = Number(body.id) || 0;
  if (id) {
    const { error } = await db.from("evenimente").update(row).eq("id", id).eq("artist_key", artist);
    if (error) throw error;
    return json(await list(artist));
  }
  const weeks = Math.min(26, Math.max(1, Math.floor(Number(body.saptamani) || 1)));
  const start = new Date(row.data + "T12:00:00Z").getTime();
  const serie = weeks > 1 ? Date.now() : null;
  const rows = Array.from({ length: weeks }, (_, i) => ({ ...row, serie, data: new Date(start + i * 7 * 86400000).toISOString().slice(0, 10) }));
  const { error } = await db.from("evenimente").insert(rows);
  if (error) throw error;
  return json(await list(artist));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    if (decodeURIComponent(req.headers.get("x-app-code") || "").trim() !== Deno.env.get("APP_CODE")) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return json({ error: "Cod de acces gresit" }, 401);
    }
    const body = await req.json();
    const artist = text(body.artist || "albertnbn", 60);
    if (body.action === "salveaza") return await saveGig(artist, body);
    if (body.action === "eveniment") return await saveEvent(artist, body);
    if (body.action === "sterge") {
      const { error } = await db.from("concerte").delete().eq("id", Number(body.id)).eq("artist_key", artist);
      if (error) throw error;
    }
    if (body.action === "eveniment_sterge") {
      const query = db.from("evenimente").delete().eq("artist_key", artist);
      const serie = Number(body.serie) || 0;
      const { error } = serie ? await query.eq("serie", serie).gte("data", text(body.de_la, 10)) : await query.eq("id", Number(body.id));
      if (error) throw error;
    }
    return json(await list(artist));
  } catch (error) {
    console.error(error);
    return json({ error: "Nu am putut salva" }, 500);
  }
});
