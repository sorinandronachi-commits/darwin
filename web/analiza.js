function channelStats(row, now = Date.now()) {
  const videos = arr(row.video);
  const latest = [...videos].sort((a, b) => Date.parse(b.publicat) - Date.parse(a.publicat)).slice(0, 12);
  const usual = median(latest.map((v) => Number(v.views)));
  const oldest = latest.length ? Date.parse(latest[latest.length - 1].publicat) : now;
  const months = Math.max(0.5, (now - oldest) / (30 * 86400000) || 0);
  const share = (test) => (latest.length ? Math.round((latest.filter(test).length / latest.length) * 100) : 0);
  return {
    row,
    name: row.nume,
    subs: Number(row.abonati),
    usual,
    perMonth: latest.length / months,
    collab: share((v) => /\s(x|×|ft\.?|feat\.?)\s|\bfeat\b|\bft\./i.test(v.titlu)),
    short: share((v) => v.durata > 0 && v.durata <= 70),
    reach: Number(row.abonati) ? usual / Number(row.abonati) : 0,
    best: [...videos].sort((a, b) => Number(b.views) - Number(a.views))[0],
  };
}

function reasons(other, own) {
  if (!own) return [];
  const times = (a, b) => fixed(a / Math.max(b, 0.0001), 1);
  const out = [];
  if (other.usual > own.usual * 1.2) out.push(`un videoclip obisnuit face de ${times(other.usual, own.usual)} ori mai multe vizualizari`);
  if (other.perMonth > own.perMonth * 1.3) out.push(`posteaza mai des: ${fixed(other.perMonth, 1)} pe luna fata de ${fixed(own.perMonth, 1)}`);
  if (other.collab >= own.collab + 15) out.push(`mai multe colaborari: ${other.collab}% fata de ${own.collab}%`);
  if (other.short >= own.short + 15) out.push(`mai multe clipuri scurte: ${other.short}% fata de ${own.short}%`);
  if (other.reach > own.reach * 1.3) out.push(`abonatii lui deschid mai mult: ${times(other.reach, own.reach)} ori`);
  return out;
}

function verdictTab(d) {
  const a = d.analiza && d.analiza.continut;
  const head = `<div class="between"><p class="mute">${d.analiza ? `Ultima analiza: ${clock(d.analiza.created_at)}` : "Toate comentariile si ofertele, cu sfatul de la final."}</p>${aiButton("analyze-all", "Analizeaza din nou", "", "btn go")}</div>`;
  if (!a) return `<div class="stack">${head}${empty("Inca nu exista un verdict.")}</div>`;
  const score = Math.max(0, Math.min(100, Number(a.scor_general) || 0));
  const platforms = arr(a.platforme).map((p, i) => `<div>${fold("platform:" + i, `${esc(p.nume)}: ${esc(p.tinta_30_zile)}`, `<p class="mute">${p.baza === "date" ? "Din date reale" : "Estimare"}</p><div class="list">${arr(p.actiuni).map((x) => `<div><b>${esc(x.titlu)}</b><div class="mute">${esc(x.detalii)}</div><div class="row" style="margin-top:4px"><span class="tag accent">impact ${esc(x.impact)}</span><span class="tag">efort ${esc(x.efort)}</span></div></div>`).join("")}</div>`, "plainrow")}</div>`).join("");
  const tone = { accepta: "good", contacteaza: "accent", negociaza: "warn", evita: "bad" };
  const offers = arr(a.oferte).map((o) => `<tr><td><b>${esc(o.brand)}</b></td><td><span class="tag ${tone[o.recomandare] || ""}">${esc(o.recomandare)}</span></td><td>${esc(o.motiv)}</td></tr>`).join("");
  const agents = arr(a.agenti).map((g) => `<tr><td><b>${esc(g.nume)}</b></td><td>${Number(g.nota)}/10</td><td>${esc(g.observatie)}</td></tr>`).join("");
  return `<div class="stack">${head}<section class="card"><div class="verdict"><div class="ring big" style="--v:${score};--c:${tint(score)}"><b>${score}</b></div><div><p>${esc(a.verdict)}</p><span class="mute">scor din 100</span></div></div></section>
<h3>Trei lucruri de facut acum</h3><div class="pick">${arr(a.top_3_acum).map((item) => `<div>${esc(item)}</div>`).join("")}</div>
<section class="card"><h3>Cum cresti pe fiecare platforma in 30 de zile</h3><div class="list">${platforms}</div></section>
<div class="half"><section class="card"><h3>Puncte forte</h3>${items(a.puncte_forte)}</section><section class="card"><h3>Probleme</h3>${items(a.probleme)}</section></div>
<section class="card"><h3>Sfatul de final</h3><p>${esc(a.sfat_final)}</p></section>
<section class="card">${fold("offers", "Ofertele si brandurile", `<div class="scroll"><table>${offers}</table></div>`)}</section>
<section class="card">${fold("agents", "Note pentru agenti", `<div class="scroll"><table>${agents}</table></div>`)}</section></div>`;
}

function artistsTab(d, r) {
  const rows = arr(r.rivali);
  const own = rows.find((row) => row.propriu);
  const mine = own ? channelStats(own) : null;
  const all = rows.map((row) => channelStats(row)).sort((a, b) => b.usual - a.usual);
  const top = Math.max(1, ...all.map((item) => item.usual));
  const table = all.map((item) => `<tr class="${item.row.propriu ? "own" : ""}"><td><b>${esc(item.name)}</b>${item.row.propriu ? ` <span class="tag accent">tu</span>` : ""}</td><td>${num(item.subs)}</td><td><b>${num(item.usual)}</b><div class="meter"><i style="width:${Math.max(2, (item.usual / top) * 100)}%"></i></div></td><td>${fixed(item.perMonth, 1)}</td><td>${item.collab}%</td><td>${item.short}%</td></tr>`).join("");
  const why = all.filter((item) => !item.row.propriu).map((item) => {
    const list = reasons(item, mine);
    const best = item.best;
    return `<div><div class="between"><b>${esc(item.name)}</b><button class="btn small quiet" data-do="rival-remove" data-id="${esc(item.row.channel_id)}">Nu mai urmari</button></div>${list.length ? items(list) : `<div class="mute">La cifrele de baza nu te depaseste.</div>`}${best ? `<div class="mute">Cel mai vazut recent: <a href="${watch(best.id)}" target="_blank" rel="noopener">${esc(best.titlu)}</a>, ${num(best.views)}</div>` : ""}</div>`;
  }).join("");
  const market = r.piata && r.piata.continut;
  const explained = market ? `<section class="card"><h3>De ce prind</h3><p>${esc(market.rezumat)}</p><div class="list" style="margin-top:8px">${arr(market.de_ce).map((x) => `<div><b>${esc(x.artist)}.</b> ${esc(x.motiv)}</div>`).join("")}</div><h3 style="margin:14px 0 8px">Ce poti lua de la ei</h3><div class="list">${arr(market.de_copiat).map((x) => `<div><b>${esc(x.actiune)}</b><div class="mute">${esc(x.detalii)}</div></div>`).join("")}</div></section>` : "";
  return `<div class="stack"><div class="between"><form class="row" data-form="rival"><input name="nume" placeholder="Nume sau @handle de artist" required><button class="btn">Urmareste</button></form><div class="row"><button class="btn" data-do="rivals-refresh">Actualizeaza cifrele</button>${aiButton("market", "Explica-mi", "", "btn go")}</div></div>
${rows.length ? `<section class="card scroll"><table><tr><th>Artist</th><th>Abonati</th><th>Vizualizari obisnuite</th><th>Videoclipuri pe luna</th><th>Colaborari</th><th>Scurte</th></tr>${table}</table><p class="mute" style="margin-top:8px">Din ultimele 12 videoclipuri de pe YouTube ale fiecaruia.</p></section>` : empty("Adauga artisti cu care sa te compari.")}
${explained}${why ? `<section class="card"><h3>Ce fac diferit fata de tine</h3><div class="list">${why}</div></section>` : ""}</div>`;
}

const ANALIZA = { verdict: verdictTab, artisti: artistsTab };

PAGES.analiza = {
  html(d, r) {
    return `${subtabs("analiza", [["verdict", "Verdictul"], ["artisti", "Alti artisti"]])}${ANALIZA[S.sub.analiza](d, r)}`;
  },
};

Object.assign(ACTIONS, {
  "analyze-all"() {
    job("Citesc tot si scriu verdictul (1-2 minute)", async () => (await call("sef_analizeaza")).mesaj);
  },
  "rivals-refresh"() {
    job("Actualizez cifrele", async () => (await radar("rivali_actualizeaza")).mesaj);
  },
  "rival-remove"(el) {
    if (el.dataset.sure) return quick("radar", "rival_sterge", { id: el.dataset.id });
    el.dataset.sure = "1";
    el.textContent = "Sigur? Apasa iar";
  },
  market() {
    job("Compar artistii", async () => (await radar("piata_analizeaza")).mesaj);
  },
});

FORMS.rival = (form, data) => {
  const nume = String(data.get("nume")).trim();
  job("Caut artistul", async () => {
    const out = await radar("rival_adauga", { nume });
    await radar("rivali_actualizeaza").catch(() => null);
    return out.mesaj;
  });
};
