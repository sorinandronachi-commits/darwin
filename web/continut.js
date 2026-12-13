const STATE = { de_postat: ["de postat", "warn"], postat: ["postat, astept cifrele", "accent"], masurat: ["masurat", "good"] };

function scores(rows) {
  const done = rows.filter((row) => row.status === "masurat" && Number(row.vizualizari) > 0);
  const rate = (row, fields) => fields.reduce((sum, field) => sum + Number(row[field] || 0), 0) / Number(row.vizualizari);
  const parts = [
    { weight: 0.4, value: (row) => Number(row.retentie || 0) },
    { weight: 0.25, value: (row) => rate(row, ["distribuiri", "salvari"]) },
    { weight: 0.15, value: (row) => rate(row, ["aprecieri"]) },
    { weight: 0.2, value: (row) => Number(row.vizualizari) },
  ].map((part) => ({ ...part, max: Math.max(0, ...done.map(part.value)) })).filter((part) => part.max > 0);
  const total = parts.reduce((sum, part) => sum + part.weight, 0);
  const out = new Map();
  for (const row of done) out.set(row.id, Math.round((parts.reduce((sum, part) => sum + part.weight * (part.value(row) / part.max), 0) / total) * 100));
  return out;
}

function winner(rows) {
  const ready = rows.filter((row) => row.status === "masurat" && Number(row.vizualizari) >= 200);
  if (ready.length < 2) return null;
  const map = scores(rows);
  return ready.sort((a, b) => map.get(b.id) - map.get(a.id))[0];
}

const FIELDS = [["vizualizari", "Vizualizari"], ["aprecieri", "Aprecieri"], ["comentarii", "Comentarii"], ["distribuiri", "Distribuiri"], ["salvari", "Salvari"], ["retentie", "Vazut in medie %"]];

function testRow(row, map, best) {
  const [label, tone] = STATE[row.status] || [row.status, ""];
  const score = map.get(row.id);
  const editing = S.editing === row.id;
  const at = row.start_sec ? `de la ${mmss(row.start_sec)}, ` : "";
  const facts = row.status === "masurat" ? `<div class="mute">${num(row.vizualizari)} vizualizari · ${num(row.aprecieri)} aprecieri · ${num(row.distribuiri)} distribuiri · ${num(row.salvari)} salvari${row.retentie === null ? "" : ` · vazut ${Number(row.retentie)}%`}</div>` : "";
  const form = editing ? `<form data-form="numbers" data-id="${Number(row.id)}"><div class="numbers">${FIELDS.map(([key, title]) => `<label>${title}<input type="number" min="0" step="any" name="${key}" value="${row[key] ?? ""}"${key === "vizualizari" ? " required" : ""}></label>`).join("")}</div><div class="row" style="margin-top:8px"><button class="btn go small">Salveaza cifrele</button><button type="button" class="btn small quiet" data-do="numbers-close">Renunta</button></div></form>` : "";
  const buttons = editing ? "" : `<div class="row" style="margin-top:8px">${row.status === "de_postat" ? `<button class="btn small go" data-do="posted" data-id="${Number(row.id)}">L-am postat</button>` : ""}${row.status === "de_postat" ? "" : `<button class="btn small" data-do="numbers" data-id="${Number(row.id)}">${row.status === "masurat" ? "Schimba cifrele" : "Scrie cifrele"}</button>`}${row.hook ? copyButton(row.hook, "Copiaza textul") : ""}<button class="btn small quiet" data-do="test-delete" data-id="${Number(row.id)}">Sterge</button></div>`;
  return `<div class="${best && best.id === row.id ? "win" : ""}"><div class="between"><b>${esc(row.nume)}</b><span class="row">${best && best.id === row.id ? `<span class="tag good">castigator</span>` : ""}<span class="tag ${tone}">${label}</span></span></div><div class="mute">${esc(at + row.durata + "s")}${row.hook ? " · " + esc(row.hook) : ""}</div>${score === undefined ? "" : `<div class="row" style="margin-top:6px;flex-wrap:nowrap"><div class="meter" style="flex:1"><i style="width:${score}%"></i></div><b>${score}</b></div>`}${facts}${form}${buttons}</div>`;
}

function testTab(d, r) {
  const batches = new Map();
  for (const row of arr(r.teste)) batches.set(row.lot, [...(batches.get(row.lot) || []), row]);
  const blocks = [...batches].map(([name, rows]) => {
    const map = scores(rows);
    const best = winner(rows);
    const measured = rows.filter((row) => row.status === "masurat").length;
    const verdict = best ? `Castiga "${esc(best.nume)}". Posteaza-l pentru toti, din Instagram, la clipul respectiv.` : measured ? "Mai am nevoie de cifre: cel putin 2 clipuri cu peste 200 de vizualizari." : "Dupa 24 de ore scrie cifrele fiecarui clip.";
    return `<section class="card"><h3>${esc(name)}</h3><p class="mute">${verdict}</p><div class="list">${[...rows].sort((a, b) => (map.get(b.id) ?? -1) - (map.get(a.id) ?? -1) || a.id - b.id).map((row) => testRow(row, map, best)).join("")}</div></section>`;
  }).join("");
  return `<div class="stack"><div class="steps"><div><b>Posteaza ca Trial Reel</b><span class="mute">In Instagram, la postare, activeaza Trial. Il vad intai oameni care nu te urmaresc.</span></div><div><b>Asteapta 24 de ore</b><span class="mute">Apoi copiaza cifrele din statisticile clipului.</span></div><div><b>Posteaza castigatorul</b><span class="mute">Scorul cantareste cat s-a vazut, distribuirile, salvarile si aprecierile.</span></div></div>
<p class="mute">Trial Reels cere cont public cu suficienti urmaritori, iar Instagram decide cine il are. Postarea automata vine dupa ce artistul isi conecteaza contul.</p>
${blocks || `<section class="card">${empty("Nu ai clipuri in test. Creeaza clipuri in studio si apasa Trimite la test, sau pune hook-urile din campanie.")}<div class="row"><button class="btn go" data-sub="clipuri">Deschide studioul</button><button class="btn" data-sub="campanie">Vezi campania</button></div></section>`}</div>`;
}

function clipsTab() {
  return `<section class="card"><h2>Un videoclip, mai multe clipuri verticale</h2><p class="mute" style="margin-bottom:12px">Alege piesa si videoclipul apare aici. DARWIN taie secundele cele mai puternice si cele marcate de fani, apoi pune pe fiecare un text de hook diferit. Textul il vezi si il poti schimba.</p><div id="studio"></div></section>`;
}

function packOf(d) {
  const packs = arr(d.continut);
  return packs.find((item) => item.id === S.pack) || packs[0];
}

function campaignTab(d) {
  const posts = arr(d.postari);
  const packs = arr(d.continut);
  const row = packOf(d);
  const options = posts.map((post) => `<option value="${esc(post.post_key)}">${esc(post.title)}</option>`).join("");
  const create = `<form class="card" data-form="pack"><h3>Campanie noua</h3><select name="post" class="full" style="margin-bottom:8px" aria-label="Piesa">${options}</select><textarea name="brief" placeholder="Ce vrei sa obtii? Ex: mai multe ascultari inainte de concert"></textarea><div style="margin-top:10px">${aiOn() ? `<button class="btn go">Creeaza campania</button>` : aiButton("", "Creeaza campania", "", "btn go")}</div></form>`;
  if (!row) return `<div class="stack">${empty("Inca nu exista o campanie.")}${create}</div>`;
  const p = row.pachet || {};
  const id = String(row.post_key || "").replace("youtube:", "");
  const history = packs.length > 1 ? `<div class="chips">${packs.map((item) => `<button class="chip${item === row ? " on" : ""}" data-do="pick-pack" data-id="${item.id}">${esc(String(item.titlu).slice(0, 40))} · ${day(item.created_at)}</button>`).join("")}</div>` : "";
  const hooks = arr(p.hookuri).map((hook) => `<button class="chip" data-do="use-hook" data-hook="${esc(hook)}">${esc(hook)}</button>`).join("");
  const clips = arr(p.clipuri).map((c, i) => {
    const tags = arr(c.hashtaguri).map((tag) => (String(tag).startsWith("#") ? tag : "#" + tag)).join(" ");
    const at = c.moment_sec >= 0 ? `<a href="${watch(id, `&t=${Number(c.moment_sec)}s`)}" target="_blank" rel="noopener">de la ${mmss(c.moment_sec)}</a>, ` : "";
    return `<div><div class="between"><b>${esc(c.titlu)}</b><span class="tag">${esc(c.platforma)}</span></div><div>${esc(c.hook)}</div><div class="mute">${at}${Number(c.durata_sec)}s</div>${fold(`clip:${row.id}:${i}`, "Scenariu si text", `<ul class="plain">${arr(c.scenariu).map((item) => `<li>${esc(item)}</li>`).join("")}</ul>${arr(c.text_pe_ecran).length ? `<p class="mute">Pe ecran: ${arr(c.text_pe_ecran).map(esc).join(" / ")}</p>` : ""}<div class="mail">${esc(c.caption)}<br>${esc(tags)}</div><p class="mute" style="margin-bottom:8px">${esc(c.de_ce)}</p>${copyButton(c.caption + "\n" + tags, "Copiaza textul")}`)}</div>`;
  }).join("");
  const ugc = p.provocare_ugc || {};
  const calendar = arr(p.calendar).map((item) => `<tr><td>Ziua ${Number(item.zi)}</td><td>${esc(item.platforma)}</td><td>${esc(item.actiune)}</td></tr>`).join("");
  return `<div class="stack">${history}<section class="card"><h2>${esc(row.titlu)}</h2><p>${esc(p.rezumat)}</p><div class="between" style="margin:14px 0 8px"><h3>Texte de inceput</h3><button class="btn small go" data-do="test-hooks">Pune-le in test</button></div><div class="chips">${hooks}</div></section>
<div class="split"><section class="card"><h3>Clipuri de filmat</h3><div class="list">${clips}</div></section><div class="stack"><section class="card"><h3>Provocare pentru fani: ${esc(ugc.nume)}</h3><p>${esc(ugc.descriere)}</p><ul class="plain" style="margin:8px 0">${arr(ugc.pasi).map((item) => `<li>${esc(item)}</li>`).join("")}</ul><p class="mute">Premiu: ${esc(ugc.premiu)}</p></section><section class="card"><h3>Mesaj pentru comunitate</h3><div class="mail">${esc(p.mesaj_comunitate)}</div>${copyButton(p.mesaj_comunitate)}</section></div></div>
<section class="card scroll"><div class="between"><h3>Calendar de postari</h3><button class="btn small" data-do="to-plan" data-id="${row.id}">Pune in planul meu</button></div><table>${calendar}</table></section>${create}</div>`;
}

const CONTINUT = { clipuri: clipsTab, test: testTab, campanie: campaignTab };

PAGES.continut = {
  html(d, r) {
    const open = arr(r.teste).filter((row) => row.status !== "masurat").length;
    return `${subtabs("continut", [["clipuri", "Clipuri"], ["test", `Test${open ? ` (${open})` : ""}`], ["campanie", "Campanie"], ["coperta", "Coperta"]])}${S.sub.continut === "coperta" ? coverView() : CONTINUT[S.sub.continut](d, r)}`;
  },
  after(d) {
    if (S.sub.continut === "clipuri") Studio.mount($("#studio"), d, S.pack);
    if (S.sub.continut === "coperta") paintCover($("#cover"));
  },
};

async function sendToTest(label, variants) {
  const stamp = new Date().toLocaleString("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  await quick("radar", "test_adauga", { lot: `${label} · ${stamp}`.slice(0, 120), variante: variants }, (out) => toast(out.mesaj));
}

Object.assign(ACTIONS, {
  "pick-pack"(el) {
    S.pack = Number(el.dataset.id);
    render();
  },
  "use-hook"(el) {
    Studio.setHook(el.dataset.hook);
    S.sub.continut = "clipuri";
    render();
  },
  "test-hooks"(el) {
    el.disabled = true;
    const row = packOf(S.data);
    const hooks = arr(row && row.pachet && row.pachet.hookuri).slice(0, 4);
    sendToTest(String(row.titlu).slice(0, 60), hooks.map((hook, i) => ({ nume: `Varianta ${i + 1}`, hook, durata: 15 }))).then(() => go("continut:test"));
  },
  "to-plan"(el) {
    quick("darwin", "calendar_in_plan", { id: Number(el.dataset.id) }, (out) => toast(out.mesaj));
  },
  posted(el) {
    el.disabled = true;
    quick("radar", "test_salveaza", { id: Number(el.dataset.id), postat: true });
  },
  numbers(el) {
    S.editing = Number(el.dataset.id);
    render();
  },
  "numbers-close"() {
    S.editing = null;
    render();
  },
  "test-delete"(el) {
    if (el.dataset.sure) return quick("radar", "test_sterge", { id: Number(el.dataset.id) });
    el.dataset.sure = "1";
    el.textContent = "Sigur? Apasa iar";
  },
});

Object.assign(FORMS, {
  numbers(form, data) {
    const id = Number(form.dataset.id);
    const cifre = Object.fromEntries(FIELDS.map(([key]) => [key, data.get(key)]));
    quick("radar", "test_salveaza", { id, cifre }, () => {
      S.editing = null;
      toast("Cifrele sunt salvate");
    });
  },
  pack(form, data) {
    const post = data.get("post");
    const brief = data.get("brief");
    job("Creez campania (pana la 2 minute)", async () => {
      const out = await call("continut_genereaza", { post_key: post, brief });
      S.pack = out.id;
      return out.mesaj;
    });
  },
});
