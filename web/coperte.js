const COVER_URL = "https://darwin-coperte.sorinandronachi9.workers.dev/";
const COVER = { idea: "", title: "", picked: null, shots: [], at: 0, place: "jos", tone: "alb", busy: false };

function coverRefs() {
  const own = market().own;
  const songs = own ? own.songs.map((v) => ({ id: v.id, title: v.titlu })) : [];
  const list = songs.length ? songs : arr(S.data.postari).map((p) => ({ id: p.post_id, title: p.title }));
  return list.slice(0, 8);
}

function coverView() {
  const refs = coverRefs();
  if (!COVER.picked) COVER.picked = refs.slice(0, 4).map((r) => r.id);
  const tiles = refs.map((r) => `<button type="button" class="ref ${COVER.picked.includes(r.id) ? "on" : ""}" data-do="cover-ref" data-id="${esc(r.id)}" aria-pressed="${COVER.picked.includes(r.id)}" title="${esc(songName(r.title))}"><img src="${thumb(r.id)}" alt="${esc(songName(r.title))}"></button>`).join("");
  const seg = (name, options) => `<span class="seg">${options.map(([value, label]) => `<label><input type="radio" name="${name}" data-change="cover-look" value="${value}"${COVER[name] === value ? " checked" : ""}><span>${label}</span></label>`).join("")}</span>`;
  const result = COVER.shots.length
    ? `<canvas id="cover" width="1024" height="1024"></canvas><div class="row">${seg("place", [["jos", "Titlu jos"], ["sus", "Titlu sus"], ["centru", "Centru"], ["fara", "Fara text"]])}${seg("tone", [["alb", "Alb"], ["negru", "Negru"]])}</div><div class="row"><button type="button" class="btn go" data-do="cover-save">Descarca 3000 x 3000</button></div>${COVER.shots.length > 1 ? `<div class="refs">${COVER.shots.map((s, i) => `<button type="button" class="ref ${i === COVER.at ? "on" : ""}" data-do="cover-show" data-i="${i}"><img src="${s}" alt="Varianta ${i + 1}"></button>`).join("")}</div>` : ""}`
    : empty("Coperta apare aici.");
  return `<div class="half"><section class="card"><h2>Coperta noua</h2><form data-form="cover"><label class="field"><span>Titlul piesei</span><input class="full" name="title" data-change="cover-title" value="${esc(COVER.title)}" maxlength="40" required></label><label class="field"><span>Cum vrei sa fie coperta</span><textarea class="full" name="idea" data-change="cover-idea" rows="4" maxlength="600" placeholder="Ex: o masina veche noaptea, pe ploaie, lumini rosii" required>${esc(COVER.idea)}</textarea></label><div class="field"><span>Stilul se ia din aceste coperte (pana la 4)</span><div class="refs">${tiles}</div></div><button class="btn go" style="margin-top:14px"${COVER.busy ? " disabled" : ""}>${COVER.busy ? "Desenez coperta..." : COVER.shots.length ? "Alta varianta" : "Genereaza coperta"}</button></form></section><section class="card">${result}</section></div>`;
}

function loadShot(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Nu am putut deschide imaginea"));
    image.src = src;
  });
}

async function paintCover(canvas) {
  if (!canvas || !COVER.shots[COVER.at]) return;
  const size = canvas.width;
  const [image] = await Promise.all([loadShot(COVER.shots[COVER.at]), document.fonts.load(`900 40px Unbounded`), document.fonts.load(`700 20px Manrope`)]);
  const c = canvas.getContext("2d");
  c.drawImage(image, 0, 0, size, size);
  if (COVER.place === "fara") return;
  const title = COVER.title.trim().toUpperCase();
  const name = String((S.data.artist || {}).name || "").toUpperCase();
  let big = size * 0.11;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  do {
    c.font = `900 ${big}px Unbounded, sans-serif`;
    big *= 0.95;
  } while (c.measureText(title).width > size * 0.86 && big > size * 0.03);
  const y = COVER.place === "sus" ? size * 0.17 : COVER.place === "centru" ? size * 0.52 : size * 0.89;
  const light = COVER.tone === "alb";
  c.fillStyle = light ? "#fff" : "#0d0b18";
  c.shadowColor = light ? "rgba(0,0,0,.65)" : "rgba(255,255,255,.7)";
  c.shadowBlur = size * 0.025;
  c.fillText(title, size / 2, y);
  c.font = `700 ${size * 0.032}px Manrope, sans-serif`;
  c.fillText(name.split("").join(String.fromCharCode(8202)), size / 2, y + size * 0.058);
}

Object.assign(ACTIONS, {
  "cover-ref"(el) {
    const id = el.dataset.id;
    if (COVER.picked.includes(id)) COVER.picked = COVER.picked.filter((x) => x !== id);
    else if (COVER.picked.length < 4) COVER.picked.push(id);
    else return toast("Cel mult 4 coperte");
    render();
  },
  "cover-title"(el) {
    COVER.title = el.value;
    paintCover($("#cover"));
  },
  "cover-idea"(el) {
    COVER.idea = el.value;
  },
  "cover-look"(el) {
    COVER[el.name] = el.value;
    paintCover($("#cover"));
  },
  "cover-show"(el) {
    COVER.at = Number(el.dataset.i);
    render();
  },
  async "cover-save"(el) {
    el.disabled = true;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 3000;
    await paintCover(canvas);
    canvas.toBlob((blob) => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `coperta ${COVER.title.replace(/[^\p{L}\p{N} _.-]/gu, "").trim() || "piesa"}.jpg`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      el.disabled = false;
    }, "image/jpeg", 0.93);
  },
});

FORMS.cover = async (form, data) => {
  if (COVER.busy) return;
  COVER.title = String(data.get("title")).trim();
  COVER.idea = String(data.get("idea")).trim();
  COVER.busy = true;
  render();
  try {
    const response = await fetch(COVER_URL, { method: "POST", headers: { "content-type": "application/json", "x-app-code": encodeURIComponent(S.code) }, body: JSON.stringify({ idea: COVER.idea, refs: COVER.picked }) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.image) throw new Error(/neuron|limit|quota/i.test(body.error || "") ? "Am atins limita gratuita de azi. Incearca maine." : "Nu am putut genera coperta. Incearca din nou.");
    COVER.shots.unshift("data:image/jpeg;base64," + body.image);
    COVER.shots.length = Math.min(COVER.shots.length, 6);
    COVER.at = 0;
  } catch (error) {
    toast(error instanceof TypeError ? "Nu pot ajunge la generator. Verifica internetul." : error.message, true);
  }
  COVER.busy = false;
  render();
};
