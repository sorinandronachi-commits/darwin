const ORIGIN = "https://darwin.lamp.md";

const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "content-type, x-app-code",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

const reply = (body, status = 200) => Response.json(body, { status, headers: cors });

async function allowed(code) {
  const check = await fetch("https://nnenmzbovxhdybvqelil.supabase.co/functions/v1/concerte", {
    method: "POST",
    headers: { "content-type": "application/json", "x-app-code": code },
    body: JSON.stringify({ action: "lista" }),
  });
  return check.ok;
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return reply({ ok: true });
    if (!(await allowed(request.headers.get("x-app-code") || ""))) return reply({ error: "Cod de acces gresit" }, 403);
    try {
      const { idea, refs } = await request.json();
      const words = String(idea || "").slice(0, 600);
      const scene = await env.AI.run("@cf/meta/m2m100-1.2b", { text: words, source_lang: "romanian", target_lang: "english" })
        .then((out) => out.translated_text || words)
        .catch(() => words);
      const form = new FormData();
      form.append("prompt", "Square album cover art for a music single. " + scene + ". Match the color palette, lighting and mood of the reference images. Do not copy any person or face from the reference images. No text, no letters, no logos, no watermark.");
      form.append("width", "1024");
      form.append("height", "1024");
      let count = 0;
      for (const id of (refs || []).slice(0, 4)) {
        if (!/^[\w-]{11}$/.test(id)) continue;
        const image = await fetch("https://i.ytimg.com/vi/" + id + "/mqdefault.jpg");
        if (image.ok) form.append("input_image_" + count++, await image.blob(), "ref.jpg");
      }
      const packed = new Response(form);
      const out = await env.AI.run("@cf/black-forest-labs/flux-2-klein-4b", {
        multipart: { body: packed.body, contentType: packed.headers.get("content-type") },
      });
      return reply({ image: out.image, refs: count, scene });
    } catch (error) {
      return reply({ error: String(error.message || error).slice(0, 300) }, 502);
    }
  },
};
