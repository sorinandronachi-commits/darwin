const answered = (d) => arr(S.radar.voce && S.radar.voce.raspunsuri).filter((item) => item.raspuns);

function answerLink(comment, label) {
  if (comment.reply_status === "ciorna") return `<span class="tag accent">in raspunsuri</span>`;
  if (comment.reply_status === "aprobat" || comment.reply_status === "trimis") return `<span class="tag good">raspuns gata</span>`;
  return aiOn() ? `<button class="btn small quiet" data-do="draft-one" data-key="${esc(comment.comment_key)}">${label}</button>` : "";
}

function quoteRow(comment) {
  return `<div class="quote">${esc(comment.text)}<small><span>${esc(comment.author)} · ${qty(comment.likes, "apreciere", "aprecieri")}</span>${answerLink(comment, "Raspunde")}</small></div>`;
}

function quoteCard(title, list, key, blank) {
  const shown = S.more[key] ? list : list.slice(0, 3);
  return `<section class="card"><h3>${title}</h3><div class="list">${shown.map(quoteRow).join("") || empty(blank)}</div>${list.length > 3 ? `<button class="btn small quiet" data-do="more" data-key="${key}">${S.more[key] ? "Arata mai putine" : "Vezi mai multe"}</button>` : ""}</section>`;
}

function spun(d) {
  const totals = d.totaluri || {};
  const posts = arr(d.postari);
  const share = (n) => (totals.analizate ? Math.round((Number(n || 0) / totals.analizate) * 100) : 0);
  const byKey = Object.fromEntries(posts.map((post) => [post.post_key, post]));
  const themes = arr(d.teme).slice(0, 12).map((item) => `<span class="chip">${esc(item.tema)} · ${item.n}</span>`).join("") || empty("Temele apar dupa analiza.");
  const moments = arr(d.momente).filter((item) => byKey[item.post_key]).slice(0, 6).map((item) => {
    const post = byKey[item.post_key];
    return `<a class="chip" href="${watch(post.post_id, `&t=${item.secunda}s`)}" target="_blank" rel="noopener">${mmss(item.secunda)} · ${esc(String(post.title).slice(0, 30))} · ${qty(item.n, "fan", "fani")}</a>`;
  }).join("");
  const videos = posts.map((post) => {
    const mood = post.analizate ? Math.round((post.pozitiv / post.analizate) * 100) : null;
    return `<div class="media"><a class="thumb" href="${esc(safe(post.url))}" target="_blank" rel="noopener" style="background-image:url(${thumb(post.post_id)})" aria-label="Deschide videoclipul"></a><div><div class="title">${esc(post.title)}</div><div class="mute">${day(post.published_at)} · ${qty(post.views, "vizualizare", "vizualizari")} · ${qty(post.comments_count, "comentariu", "comentarii")}</div></div>${mood === null ? "" : `<span class="tag ${mood >= 60 ? "good" : mood >= 40 ? "warn" : "bad"}">${mood}% pozitiv</span>`}</div>`;
  }).join("") || empty("Nu sunt videoclipuri. Apasa Verifica acum.");
  const fans = arr(d.superfani).slice(0, 6).map((fan) => `<div class="between"><div><b>${esc(fan.author)}</b><div class="mute">${qty(fan.comentarii, "comentariu", "comentarii")} la ${qty(fan.videoclipuri, "videoclip", "videoclipuri")}</div></div>${aiOn() ? `<button class="btn small" data-do="draft-one" data-key="${esc(fan.comment_key)}">Multumeste</button>` : ""}</div>`).join("") || empty("Inca nu exista fani care revin.");
  return `<div class="stack"><section class="card"><div class="stats"><div class="stat"><strong>${num(totals.comentarii)}</strong><span>comentarii citite</span></div><div class="stat"><strong style="color:var(--good)">${share(totals.pozitiv)}%</strong><span>pozitive</span></div><div class="stat"><strong style="color:var(--bad)">${share(totals.negativ)}%</strong><span>negative</span></div></div><canvas class="crowd" id="crowd" style="margin-top:12px"></canvas><div class="key"><span><i style="background:#0b8a5c"></i>pozitiv</span><span><i style="background:#c7c5d6"></i>neutru</span><span><i style="background:#c92f45"></i>negativ</span><span>fiecare punct e un fan care a scris</span></div></section>
<div class="half">${quoteCard("Ce le place", arr(d.iubesc), "love", "Inca nimic.")}${quoteCard("Ce nu le place", arr(d.critici), "hate", "Nimic negativ.")}</div>
<section class="card"><h3>Despre ce vorbesc</h3><div class="chips">${themes}</div>${moments ? `<h3 style="margin:16px 0 8px">Secundele pe care le marcheaza</h3><div class="chips">${moments}</div>` : ""}</section>
<div class="split"><section class="card"><h3>Videoclipurile tale</h3><div class="list">${videos}</div></section><section class="card"><h3>Fanii care revin</h3><div class="list">${fans}</div></section></div></div>`;
}

function replyRow(c, mine) {
  const ok = c.reply_status === "aprobat";
  const key = esc(c.comment_key);
  const text = S.edits[c.comment_key] ?? c.reply_draft ?? "";
  const link = watch(c.post_id, `&lc=${encodeURIComponent(c.comment_id)}`);
  const main = ok
    ? `<button class="btn go small" data-do="send" data-key="${key}" data-link="${esc(link)}">Copiaza si deschide</button><button class="btn small" data-do="decide" data-key="${key}" data-value="sent">Am postat</button>`
    : `<button class="btn go small" data-do="decide" data-key="${key}" data-value="approve">Aproba</button>${aiOn() ? `<button class="btn small" data-do="draft-one" data-key="${key}">Alta varianta</button>` : ""}`;
  const own = mine.filter((item) => item.categorie === c.category).slice(0, 2).map((item) => `<button class="chip" data-do="use-mine" data-text="${esc(item.raspuns)}" title="Raspunsul tau">${esc(item.raspuns.slice(0, 40))}</button>`).join("");
  return `<div class="reply"><div class="between mute"><span>${esc(c.author)} · ${qty(c.likes, "apreciere", "aprecieri")}</span><span class="tag ${ok ? "good" : "accent"}">${ok ? "aprobat" : esc(CATEGORY[c.category] || c.category)}</span></div><div class="fan">${esc(c.text)}</div><textarea data-edit="${key}" aria-label="Raspunsul">${esc(text)}</textarea>${own ? `<div class="chips" style="margin-top:6px">${own}</div>` : ""}<div class="row">${main}<button class="btn small quiet" data-do="decide" data-key="${key}" data-value="skip">Sari peste</button></div></div>`;
}

function raspunsuri(d) {
  const queue = arr(d.coada);
  const mine = answered(d);
  const kinds = [...new Set(queue.map((c) => c.category))];
  if (S.filter !== "toate" && !kinds.includes(S.filter)) S.filter = "toate";
  const chips = [["toate", `Toate (${queue.length})`], ...kinds.map((kind) => [kind, `${CATEGORY[kind] || kind} (${queue.filter((c) => c.category === kind).length})`])].map(([key, label]) => `<button class="chip${S.filter === key ? " on" : ""}" data-do="filter" data-value="${key}">${label}</button>`).join("");
  const list = queue.filter((c) => S.filter === "toate" || c.category === S.filter);
  const shown = S.more.queue ? list : list.slice(0, 8);
  return `<div class="stack"><div class="between"><p class="mute">Nimic nu se posteaza fara tine: aprobi, textul se copiaza si se deschide comentariul pe YouTube.</p><div class="row">${aiButton("redraft", "Rescrie in stilul meu")}${aiButton("drafts", "Raspunsuri noi", "", "btn go")}</div></div><div class="chips">${chips}</div><section class="card"><div class="list">${shown.map((c) => replyRow(c, mine)).join("") || empty("Nu ai nimic de aprobat.")}</div></section>${list.length > 8 ? `<button class="btn" data-do="more" data-key="queue">${S.more.queue ? "Arata mai putine" : `Arata toate cele ${list.length}`}</button>` : ""}</div>`;
}

function voiceDraft() {
  if (S.voice) return S.voice;
  const saved = S.radar.voce || {};
  const rules = Object.fromEntries(arr(S.data.reguli).map((rule) => [rule.category, rule]));
  S.voice = {
    raspunsuri: arr(S.radar.intrebari).map((item) => ({ ...item })),
    transcrieri: saved.transcrieri || "",
    setari: { adresare: "tu", emoji: "putin", expresii: "", niciodata: "", ...(saved.setari || {}) },
    reguli: Object.fromEntries(Object.keys(CATEGORY).map((key) => [key, { mode: rules[key] ? rules[key].mode : "off", instructions: rules[key] ? rules[key].instructions || "" : "" }])),
  };
  return S.voice;
}

function seg(name, value, options, attrs) {
  return `<div class="seg">${options.map(([key, label]) => `<label><input type="radio" name="${name}" value="${key}" data-change="voice-pick" ${attrs}${value === key ? " checked" : ""}><span>${label}</span></label>`).join("")}</div>`;
}

function voce(d, r) {
  const v = voiceDraft();
  const saved = r.voce || {};
  const count = v.raspunsuri.filter((item) => item.raspuns.trim()).length;
  const replies = r.replici || { total: 0, exemple: [] };
  const profile = saved.profil;
  const questions = v.raspunsuri.map((item, i) => `<div><div class="ask-fan">${esc(item.intrebare)}</div><textarea data-voice="a:${i}" placeholder="Cum i-ai raspunde?" aria-label="Raspunsul tau" rows="2">${esc(item.raspuns)}</textarea></div>`).join("");
  const rules = Object.entries(CATEGORY).map(([key, label]) => {
    const rule = v.reguli[key];
    return `<div><div class="between"><b>${label}</b>${seg("mode-" + key, rule.mode, [["off", "Nu raspund"], ["draft", "Cu aprobarea mea"], ["auto", "Aprobat direct"]], `data-rule="${key}" `)}</div></div>`;
  }).join("");
  const found = arr(replies.exemple).map((item) => `<div class="quote">${esc(item.text)}${item.context ? `<small><span>raspuns la: ${esc(item.context.slice(0, 90))}</span></small>` : ""}</div>`).join("");
  const learned = profile ? `<section class="card"><h3>Ce am invatat despre cum vorbesti</h3><p>${esc(profile.rezumat)}</p><div class="chips" style="margin:10px 0">${[...arr(profile.ton), ...arr(profile.expresii)].map((item) => `<span class="chip">${esc(item)}</span>`).join("")}</div>${items(profile.reguli)}</section>` : "";
  return `<div class="stack"><div class="steps"><div class="${count >= 5 ? "done" : ""}"><b>Raspunde la intrebari</b><span class="mute">${count} din ${v.raspunsuri.length}</span></div><div class="${v.transcrieri.trim() ? "done" : ""}"><b>Pune ce spui in clipuri</b><span class="mute">${v.transcrieri.trim() ? "adaugat" : "o transcriere ajunge"}</span></div><div class="${replies.total ? "done" : ""}"><b>Replicile tale de pe YouTube</b><span class="mute">${replies.total ? `${replies.total} gasite` : "nu am gasit inca"}</span></div></div>
${learned}
<div class="split"><div class="stack"><section class="card"><h2>Daca un fan ti-ar scrie asta?</h2><p class="mute">Sunt comentarii reale de la tine. Raspunde exact cum vorbesti, fara sa te gandesti la gramatica.</p><div class="list">${questions || empty("Intrebarile apar dupa ce citim comentariile.")}</div></section>
<section class="card"><h3>Ce spui in clipuri</h3><p class="mute" style="margin-bottom:8px">Pe YouTube, sub un videoclip in care vorbesti: ...mai mult, apoi Afiseaza transcrierea. Copiaza textul aici.</p><textarea data-voice="transcrieri" rows="5" aria-label="Transcriere">${esc(v.transcrieri)}</textarea></section></div>
<div class="stack"><section class="card"><h3>Stilul tau</h3><div class="field"><span>Cum le spui fanilor</span>${seg("adresare", v.setari.adresare, [["tu", "tu"], ["voi", "voi"]], `data-set="adresare" `)}</div><div class="field"><span>Emoji</span>${seg("emoji", v.setari.emoji, [["putin", "putine"], ["da", "multe"], ["nu", "deloc"]], `data-set="emoji" `)}</div><label class="field"><span>Expresiile tale</span><input class="full" data-voice="expresii" value="${esc(v.setari.expresii)}" maxlength="400" placeholder="Ce zici des"></label><label class="field"><span>Nu spune niciodata</span><input class="full" data-voice="niciodata" value="${esc(v.setari.niciodata)}" maxlength="400" placeholder="Subiecte sau cuvinte"></label></section>
<section class="card"><h3>La ce raspunzi</h3><div class="list">${rules}</div></section>
<section class="card"><div class="between"><h3>Replicile tale</h3><button class="btn small" data-do="gather">Cauta din nou</button></div><div class="list">${found || empty("La ultimele videoclipuri nu am gasit raspunsuri scrise de tine.")}</div></section></div></div>
<div class="sticky">${aiButton("learn", "Invata vocea mea")}<button class="btn go" data-do="save-voice">Salveaza vocea mea</button></div></div>`;
}

const KIND = { scurt: "Clipuri scurte", reactie: "Reactii", remix: "Remixuri", live: "Live", interviu: "Interviuri si stiri", versuri: "Versuri si cover", oficial: "Colaborari oficiale", scandal: "De atentie", altele: "Altele" };

function despre(d, r) {
  const list = arr(r.mentiuni);
  const artist = d.artist || {};
  const about = r.despre && r.despre.continut;
  const groups = Object.entries(list.reduce((acc, item) => {
    const group = acc[item.tip] || { n: 0, views: 0 };
    acc[item.tip] = { n: group.n + 1, views: group.views + Number(item.vizualizari) };
    return acc;
  }, {})).sort((a, b) => b[1].views - a[1].views);
  const most = Math.max(1, ...groups.map(([, group]) => group.views));
  const trends = groups.map(([key, group]) => `<div><div class="between"><b>${KIND[key] || key}</b><span class="mute">${qty(group.n, "videoclip", "videoclipuri")} · ${qty(group.views, "vizualizare", "vizualizari")}</span></div><div class="meter"><i style="width:${Math.max(2, (group.views / most) * 100)}%"></i></div></div>`).join("");
  const shown = S.more.mentions ? list : list.slice(0, 6);
  const videos = shown.map((item) => {
    const top = arr(item.top).slice(0, 4).map((c) => `<div class="quote">${esc(c.text)}<small><span>${qty(c.likes, "apreciere", "aprecieri")}</span></small></div>`).join("");
    return `<div><div class="media"><a class="thumb" href="${watch(item.video_id)}" target="_blank" rel="noopener" style="background-image:url(${thumb(item.video_id)})" aria-label="Deschide videoclipul"></a><div><div class="title">${esc(item.titlu)}</div><div class="mute">${esc(item.canal)} · ${day(item.publicat)} · ${qty(item.vizualizari, "vizualizare", "vizualizari")}</div></div>${item.tip === "scandal" ? `<span class="tag bad">de atentie</span>` : `<span class="tag">${KIND[item.tip] || item.tip}</span>`}</div>${top ? fold("m:" + item.video_id, "Ce scriu oamenii", `<div class="list">${top}</div>`) : ""}</div>`;
  }).join("");
  const tag = String(artist.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const links = `<a class="btn small" href="https://www.tiktok.com/search?q=${encodeURIComponent(artist.name || "")}" target="_blank" rel="noopener">Cauta pe TikTok</a><a class="btn small" href="https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/" target="_blank" rel="noopener">Cauta pe Instagram</a>`;
  const summary = about ? `<section class="card"><h3>Pe scurt</h3><p>${esc(about.rezumat)}</p><div class="half" style="margin-top:12px"><div><b>Le place</b>${items(about.place)}</div><div><b>Nu le place</b>${items(about.nu_place)}</div></div>${arr(about.trenduri).map((t) => `<p style="margin-top:8px"><b>${esc(t.nume)}.</b> ${esc(t.explicatie)}</p>`).join("")}${arr(about.idei).length ? `<p style="margin-top:12px"><b>Ce poti face</b></p>${items(about.idei)}` : ""}</section>` : "";
  return `<div class="stack"><div class="between"><p class="mute">Ce posteaza altii despre tine pe YouTube in ultimele 6 luni. TikTok si Instagram nu dau acces, asa ca le deschizi din butoane.</p><div class="row">${links}<button class="btn small" data-do="find-mentions">Cauta din nou</button>${aiButton("about", "Rezuma", "", "btn small go")}</div></div>${summary}
<div class="split"><section class="card"><h3>${qty(list.length, "videoclip", "videoclipuri")} despre tine</h3><div class="list">${videos || empty("Apasa Cauta din nou.")}</div>${list.length > 6 ? `<button class="btn small quiet" data-do="more" data-key="mentions">${S.more.mentions ? "Arata mai putine" : `Vezi toate`}</button>` : ""}</section><section class="card"><h3>Ce prinde cu numele tau</h3><div class="list">${trends || empty("Apare dupa prima cautare.")}</div></section></div></div>`;
}

function raport(d) {
  const report = d.raport;
  return `<section class="card"><div class="between"><div><h2>Raportul fanilor</h2><p class="mute">${report ? `${clock(report.created_at)} · din ${num(report.comments_analyzed)} comentarii` : "Inca nu exista"}</p></div>${aiButton("report", "Raport nou", "", "btn go")}</div><div class="report">${report ? markdown(report.report) : empty("Raportul apare aici.")}</div></section>`;
}

const FANI = { spun, raspunsuri, voce, despre, raport };

function crowd(d) {
  const canvas = $("#crowd");
  if (!canvas) return;
  const totals = d.totaluri || {};
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const total = Number(totals.comentarii || 0);
  if (!total) return;
  const gap = Math.max(4, Math.min(10, Math.floor(Math.sqrt((w * h) / total))));
  const cols = Math.floor(w / gap);
  const rows = Math.floor(h / gap);
  const count = Math.min(total, cols * rows);
  const base = Math.max(1, Number(totals.analizate || 0));
  const good = Math.round(count * (Number(totals.pozitiv || 0) / base));
  const bad = Math.round(count * (Number(totals.negativ || 0) / base));
  for (let i = 0; i < count; i++) {
    const x = Math.floor(i / rows) * gap + gap / 2;
    const y = (i % rows) * gap + gap / 2;
    ctx.fillStyle = i < good ? "#0b8a5c" : i >= count - bad ? "#c92f45" : "#c7c5d6";
    ctx.beginPath();
    ctx.arc(x, y, gap * 0.36, 0, 6.2832);
    ctx.fill();
  }
}

PAGES.fani = {
  html(d, r) {
    const queue = d.totaluri ? d.totaluri.ciorne || 0 : 0;
    return `${subtabs("fani", [["spun", "Ce spun"], ["raspunsuri", `Raspunsuri${queue ? ` (${queue})` : ""}`], ["voce", "Vocea mea"], ["despre", "Despre tine"], ["raport", "Raport"]])}${FANI[S.sub.fani](d, r)}`;
  },
  after(d) {
    if (S.sub.fani === "spun") crowd(d);
  },
};

Object.assign(ACTIONS, {
  filter(el) {
    S.filter = el.dataset.value;
    render();
  },
  "use-mine"(el) {
    const field = el.closest(".reply").querySelector("textarea");
    field.value = el.dataset.text;
    S.edits[field.dataset.edit] = field.value;
  },
  decide(el) {
    el.disabled = true;
    const key = el.dataset.key;
    const field = el.closest(".reply").querySelector("textarea");
    quick("darwin", "raspuns", { comment: key, decizie: el.dataset.value, text: field.value }, () => delete S.edits[key]);
  },
  send(el) {
    const field = el.closest(".reply").querySelector("textarea");
    copy(field.value);
    window.open(el.dataset.link, "_blank", "noopener");
    toast("Text copiat. Lipeste-l ca raspuns, apoi apasa Am postat.");
    call("raspuns", { comment: el.dataset.key, decizie: "approve", text: field.value }).catch((error) => toast(error.message, true));
  },
  drafts() {
    job("Pregatesc raspunsurile", async () => (await radar("raspunsuri")).mesaj);
  },
  redraft() {
    job("Rescriu raspunsurile in stilul tau", async () => {
      S.edits = {};
      return (await radar("raspunsuri", { rescrie: true })).mesaj;
    });
  },
  "draft-one"(el) {
    job("Scriu raspunsul", async () => {
      delete S.edits[el.dataset.key];
      const out = await radar("raspunsuri", { comment: el.dataset.key });
      S.sub.fani = "raspunsuri";
      S.filter = "toate";
      return out.mesaj;
    });
  },
  "voice-pick"(el) {
    if (!S.voice) return;
    if (el.dataset.rule) S.voice.reguli[el.dataset.rule].mode = el.value;
    else S.voice.setari[el.dataset.set] = el.value;
  },
  "save-voice"(el) {
    el.disabled = true;
    job("Salvez", saveVoice);
  },
  learn() {
    job("Invat cum vorbesti", async (step) => {
      await saveVoice();
      step("Invat cum vorbesti");
      const out = await radar("voce_invata");
      S.voice = null;
      return out.mesaj;
    });
  },
  gather() {
    job("Caut replicile tale", async () => (await radar("replici_aduna")).mesaj);
  },
  "find-mentions"() {
    job("Caut ce posteaza altii despre tine", async () => (await radar("mentiuni_cauta")).mesaj);
  },
  about() {
    job("Citesc ce scriu oamenii", async () => (await radar("mentiuni_analizeaza")).mesaj);
  },
  report() {
    job("Scriu raportul", async () => (await call("raport")).mesaj);
  },
});

async function saveVoice() {
  const v = voiceDraft();
  const reguli = Object.entries(v.reguli).map(([category, rule]) => ({ category, mode: rule.mode, instructions: rule.instructions }));
  await call("reguli", { reguli });
  const out = await radar("voce_salveaza", { setari: v.setari, raspunsuri: v.raspunsuri, transcrieri: v.transcrieri });
  S.voice = null;
  return out.mesaj;
}
