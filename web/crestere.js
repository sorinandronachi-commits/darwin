const DAYS = ["duminica", "luni", "marti", "miercuri", "joi", "vineri", "sambata"];
const FEAT = /\s(x|×|&)\s|\bfeat\b|\bft\./i;
const HALF = 182 * 86400000;

const bare = (value) => String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const isSong = (v) => v.durata >= 90 && v.durata <= 420 && v.views > 0;
const isShort = (v) => v.durata > 0 && v.durata <= 70;
const songName = (title) => String(title).split("|")[0].replace(/\((official|oficial|video)[^)]*\)|\[(official|oficial)[^\]]*\]/gi, "").trim();

function guests(title, host) {
  const head = String(title).split("|")[0].replace(/beach,? please!?/gi, "Beach Please");
  const found = [];
  const lead = head.includes(" - ") ? head.split(" - ")[0] : head.split(/["“‘(]/)[0];
  if (FEAT.test(lead)) found.push(...lead.split(/\s+(?:x|×|&|feat\.?|ft\.?)\s+/i));
  const extra = head.match(/(?:\bfeat\b\.?|\bft\.)\s*([^()[\]]+)/i);
  if (extra) found.push(...extra[1].split(/\s*,\s*|\s+(?:x|&)\s+/i));
  const seen = new Set([bare(host), "beachplease"]);
  return found.map((name) => name.replace(/[@"“”‘’]/g, "").replace(/_official/i, "").trim()).filter((name) => {
    const key = bare(name);
    if (key.length < 2 || key.length > 20 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function market() {
  const now = Date.now();
  const channels = arr(S.radar.rivali).map((row) => {
    const videos = arr(row.video).map((v) => ({ ...v, views: Number(v.views), durata: Number(v.durata), at: Date.parse(v.publicat) }));
    const songs = videos.filter(isSong);
    const usual = median(songs.map((v) => v.views));
    songs.forEach((v) => {
      v.ratio = usual ? v.views / usual : 0;
      v.guests = guests(v.titlu, row.nume);
      v.who = row.nume;
      v.own = row.propriu;
    });
    const recent = videos.filter((v) => now - v.at <= HALF && v.views > 0);
    return { name: row.nume, own: row.propriu, videos, songs, usual, recentSongs: recent.filter(isSong).length, shorts: recent.filter(isShort).length, allShorts: videos.filter(isShort).length, last: Math.max(0, ...songs.map((v) => v.at)) };
  });
  return { channels, own: channels.find((c) => c.own), others: channels.filter((c) => !c.own), songs: channels.flatMap((c) => c.songs) };
}

function weekdays(songs) {
  const groups = DAYS.map((name, index) => ({ name, index, list: songs.filter((v) => new Date(v.at).getDay() === index && Date.now() - v.at < 6 * HALF) }));
  return groups.filter((g) => g.list.length >= 5).map((g) => ({ ...g, n: g.list.length, ratio: median(g.list.map((v) => v.ratio)) })).sort((a, b) => b.ratio - a.ratio);
}

function collaborations(m) {
  const own = m.own ? m.own.songs.filter((v) => !/visualizer|lyric/i.test(v.titlu)) : [];
  const solo = median(own.filter((v) => !v.guests.length).map((v) => v.views));
  const duo = median(own.filter((v) => v.guests.length).map((v) => v.views));
  const collect = (songs) => {
    const map = new Map();
    songs.forEach((v) => v.guests.forEach((name) => {
      const key = bare(name);
      const item = map.get(key) || { key, name, songs: [] };
      item.songs.push(v);
      map.set(key, item);
    }));
    return [...map.values()];
  };
  const mine = collect(m.own ? m.own.songs : []).map((c) => ({ ...c, views: median(c.songs.map((v) => v.views)) })).sort((a, b) => b.views - a.views);
  const self = bare(m.own && m.own.name);
  const used = new Set([...mine.map((c) => c.key), self, "beachplease"]);
  const together = [...m.others.flatMap((c) => c.songs.map((v) => [c.name, ...v.guests])), ...arr(S.radar.mentiuni).filter((v) => v.tip === "oficial").map((v) => [v.canal, ...guests(v.titlu, "")])];
  together.filter((names) => names.some((name) => bare(name) === self)).forEach((names) => names.forEach((name) => used.add(bare(name))));
  const pool = m.others.flatMap((c) => c.songs.flatMap((v) => [...v.guests, c.name].map((name) => ({ name, song: v, host: c.name }))));
  const map = new Map();
  pool.forEach(({ name, song }) => {
    const key = bare(name);
    if (used.has(key)) return;
    const item = map.get(key) || { key, name, songs: new Map() };
    item.songs.set(song.id, song);
    map.set(key, item);
  });
  const fresh = [...map.values()].map((c) => {
    const songs = [...c.songs.values()].filter((v) => Date.now() - v.at < 6 * HALF);
    return { name: c.name, n: songs.length, views: median(songs.map((v) => v.views)), best: [...songs].sort((a, b) => b.views - a.views)[0] };
  }).filter((c) => c.n >= 2).sort((a, b) => b.views - a.views).slice(0, 6);
  return { solo, duo, mine, fresh };
}

function moves(m) {
  const out = [];
  const own = m.own;
  if (!own) return out;
  const shorts = [...m.others].sort((a, b) => b.shorts - a.shorts)[0];
  if (own.shorts < 4) out.push({ title: own.shorts ? `Posteaza mai multe Shorts: doar ${own.shorts} in 6 luni` : "Posteaza Shorts: in ultimele 6 luni n-ai niciunul", detail: shorts && shorts.shorts >= 3 ? `${shorts.name} are ${shorts.shorts} in aceeasi perioada. Scoate 3 din fiecare videoclip.` : "Sunt cel mai ieftin drum spre oameni noi. Scoate 3 din fiecare videoclip.", target: "continut:clipuri", action: "Fa clipuri" });
  const c = collaborations(m);
  if (c.duo > c.solo * 1.1) out.push({ title: "Mai multe piese cu invitati", detail: `Piesele tale cu invitati fac de obicei ${num(c.duo)} vizualizari, cele solo ${num(c.solo)}.`, target: "crestere:colab", action: "Vezi cu cine" });
  const gap = own.last ? Math.floor((Date.now() - own.last) / 86400000) : 0;
  out.push({ title: gap > 35 ? `Lanseaza: au trecut ${gap} zile de la ultima piesa` : "Pregateste urmatoarea piesa de pe acum", detail: "Un single la 5-6 saptamani tine publicul si algoritmul activ.", target: "crestere:lansare", action: "Deschide planul" });
  return out.slice(0, 3);
}

const STEPS = [
  [-28, "Piesa finala si coperta la distribuitor", "Ai nevoie de timp pentru Spotify si pre-save."],
  [-21, "Porneste pre-save si anunta data", "Cine salveaza inainte asculta in prima saptamana."],
  [-18, "Lista de branduri pentru aceasta lansare", "Trimite prezentarea cat oferta lor mai poate intra in clip.", "branduri"],
  [-14, "Trimite piesa la editorii Spotify", "Spotify cere pitch-ul cu cel putin doua saptamani inainte."],
  [-12, "Primul Short: un fragment din refren", "Testeaza care vers prinde.", "continut:clipuri"],
  [-8, "Trei variante pe Trial Reels", "Pastrezi varianta care tine oamenii.", "continut:test"],
  [-3, "Trimite piesa creatorilor care posteaza despre tine", "Ei pot publica in prima zi.", "crestere:posteaza"],
  [0, "Lansare: piesa si videoclipul in aceeasi zi, cu Premiere", "YouTube spune ca asa cresc mai mult abonatii si vizualizarile."],
  [0, "Short cu sunetul oficial, legat de videoclip", "Trimite spectatorii din Shorts la piesa intreaga."],
  [2, "Short cu cel mai bun moment din videoclip", "Alege secunda pe care o marcheaza oamenii.", "continut:clipuri"],
  [6, "Provocare pentru fani cu sunetul piesei", "Videoclipurile lor duc piesa la publicul lor."],
  [10, "Short din culise sau varianta live", "Al doilea val de vizualizari."],
  [14, "Bilant: ce a mers si ce repeti", "Compari cu piesele tale de pana acum.", "analiza:verdict"],
  [38, "Urmatorul single", "Lansarile la 5-6 saptamani se ajuta intre ele."],
];

function release(m) {
  const best = weekdays(m.songs)[0];
  const target = new Date(Date.now() + 33 * 86400000);
  const wanted = best && best.ratio >= 1.05 ? best.index : 5;
  while (target.getDay() !== wanted) target.setDate(target.getDate() + 1);
  const iso = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(target.getDate()).padStart(2, "0")}`;
  let saved = {};
  try {
    saved = JSON.parse(store.get("lansare." + S.artist) || "{}");
  } catch {
    saved = {};
  }
  return { title: saved.title || "Piesa noua", date: saved.date || iso, done: saved.done || [], best };
}

function keep(plan) {
  store.set("lansare." + S.artist, JSON.stringify({ title: plan.title, date: plan.date, done: plan.done }));
}

const planDay = (date, offset) => {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + offset);
  return d;
};
const shortDay = (d) => d.toLocaleDateString("ro-RO", { weekday: "short", day: "numeric", month: "short" });

function planText(plan) {
  return [`${plan.title}: lansare ${shortDay(planDay(plan.date, 0))}`, ...STEPS.map(([offset, title]) => `${shortDay(planDay(plan.date, offset))} - ${title}`)].join("\n");
}

function calendarFile(plan) {
  const stamp = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const safeText = (text) => String(text).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, " ");
  const events = STEPS.map(([offset, title, why], i) => ["BEGIN:VEVENT", `UID:darwin-${stamp(planDay(plan.date, 0))}-${i}@darwin.lamp.md`, `DTSTAMP:${stamp(new Date())}T090000Z`, `DTSTART;VALUE=DATE:${stamp(planDay(plan.date, offset))}`, `SUMMARY:${safeText(plan.title + ": " + title)}`, `DESCRIPTION:${safeText(why)}`, "BEGIN:VALARM", "TRIGGER:PT9H", "ACTION:DISPLAY", `DESCRIPTION:${safeText(title)}`, "END:VALARM", "END:VEVENT"].join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DARWIN//ro", ...events, "END:VCALENDAR"].join("\r\n");
}

const songLink = (v) => `<a href="${watch(v.id)}" target="_blank" rel="noopener">${esc(songName(v.titlu))}</a>`;

const GROWTH = {
  lansare(m) {
    const plan = release(m);
    const left = Math.ceil((planDay(plan.date, 0) - Date.now()) / 86400000);
    const rows = STEPS.map(([offset, title, why, target], i) => {
      const done = plan.done.includes(i);
      const late = !done && planDay(plan.date, offset) < Date.now() - 86400000;
      return `<div class="gstep ${done ? "done" : ""}"><input type="checkbox" aria-label="${esc(title)}" data-change="plan-done" data-i="${i}"${done ? " checked" : ""}><time class="${late ? "late" : ""}">${shortDay(planDay(plan.date, offset))}</time><div><b>${esc(title)}</b><span class="mute">${esc(why)}</span></div>${target ? `<button type="button" class="btn small" data-do="open-alert" data-target="${target}">Deschide</button>` : ""}</div>`;
    }).join("");
    const tip = plan.best && plan.best.ratio >= 1.05 ? `Ziua care a mers cel mai bine la voi si la artistii urmariti: <b>${plan.best.name}</b> (${qty(plan.best.n, "piesa", "piese")} analizate).` : "Am pus lansarea vineri, ziua obisnuita pentru piese noi.";
    return `<section class="card"><div class="planhead"><label>Piesa<input data-change="plan-title" value="${esc(plan.title)}" maxlength="60"></label><label>Data lansarii<input type="date" data-change="plan-date" value="${esc(plan.date)}"></label><div class="row"><button type="button" class="btn go" data-do="plan-ics">Pune in calendar</button>${copyButton(planText(plan), "Copiaza planul")}</div></div><p class="mute" style="margin-top:10px">${left > 0 ? `Mai sunt ${qty(left, "zi", "zile")}. ` : ""}${tip}</p><div class="meter"><i style="width:${Math.round((plan.done.length / STEPS.length) * 100)}%"></i></div><p class="mute">${plan.done.length} din ${STEPS.length} pasi facuti</p></section><section class="card">${rows}</section>`;
  },
  altii(m) {
    if (!m.own || !m.others.length) return empty("Adauga artisti la Analiza, Artisti, ca sa compar.");
    const next = moves(m).map((x) => `<div class="todo"><i style="--c:var(--analiza)"></i><div><b>${esc(x.title)}</b><small>${esc(x.detail)}</small></div><button type="button" class="btn small" data-do="open-alert" data-target="${x.target}">${x.action}</button></div>`).join("");
    const table = [...m.channels].sort((a, b) => b.usual - a.usual).map((c) => `<tr class="${c.own ? "mine" : ""}"><td><b>${esc(c.own ? "Tu" : c.name)}</b></td><td>${num(c.usual)}</td><td>${c.recentSongs}</td><td>${c.shorts}</td><td>${c.songs.length ? Math.round((c.songs.filter((v) => v.guests.length).length / c.songs.length) * 100) : 0}%</td></tr>`).join("");
    const hits = m.others.flatMap((c) => c.songs).filter((v) => v.ratio >= 1.8 && Date.now() - v.at < 4 * HALF).sort((a, b) => b.ratio - a.ratio).slice(0, 7);
    const list = hits.map((v) => `<div class="hit"><strong>${fixed(v.ratio, 1)}x</strong><div><b>${songLink(v)}</b><span class="mute">${esc(v.who)} · ${num(v.views)} vizualizari · ${new Date(v.at).toLocaleDateString("ro-RO", { month: "short", year: "numeric" })}${v.guests.length ? " · cu " + esc(v.guests.slice(0, 2).join(", ")) : ""}</span></div></div>`).join("");
    const days = weekdays(m.songs);
    return `<section class="card"><h2>Ce sa faci ca sa cresti</h2><div class="list">${next}</div></section><section class="card"><h2>Tu fata de ei</h2><div class="scroll"><table><tr><th>Artist</th><th>Piesa obisnuita</th><th>Piese in 6 luni</th><th>Shorts in 6 luni</th><th>Cu invitati</th></tr>${table}</table></div></section><section class="card"><h2>Piesele lor care au explodat</h2><p class="mute">De cate ori peste ce face de obicei artistul respectiv.</p><div class="list">${list || empty("Nimic iesit din comun in ultimele 2 ani.")}</div></section>${days.length ? `<section class="card"><h2>Ziua lansarii conteaza</h2><div class="list">${days.map((d) => `<div class="between"><b>${d.name}</b><span class="mute">${fixed(d.ratio, 2)}x fata de o piesa obisnuita, din ${qty(d.n, "piesa", "piese")}</span></div>`).join("")}</div></section>` : ""}`;
  },
  colab(m) {
    if (!m.own || !m.others.length) return empty("Adauga artisti la Analiza, Artisti, ca sa gasesc parteneri.");
    const c = collaborations(m);
    const mine = c.mine.slice(0, 6).map((x) => `<div class="between"><b>${esc(x.name)}</b><span class="mute">${num(x.views)} vizualizari, ${qty(x.songs.length, "piesa", "piese")}</span></div>`).join("");
    const fresh = c.fresh.map((x) => `<div class="hit"><strong>${num(x.views)}</strong><div><b>${esc(x.name)}</b><span class="mute">${qty(x.n, "piesa", "piese")} la artistii urmariti. Cea mai vazuta: ${songLink(x.best)}</span></div>${copyButton(`Salut! Sunt ${S.data.artist.name}. Am o piesa noua pe care te vad foarte bine. Iti trimit demo-ul?`, "Copiaza mesajul")}</div>`).join("");
    return `<section class="card"><div class="stats"><div class="stat"><strong>${num(c.duo)}</strong><span>videoclipul tau cu invitati, de obicei</span></div><div class="stat"><strong>${num(c.solo)}</strong><span>videoclipul tau solo, de obicei</span></div></div></section><div class="half"><section class="card"><h2>Cu cine nu ai mai lucrat</h2><div class="list">${fresh || empty("Inca nu am destule date.")}</div></section><section class="card"><h2>Ce ti-a mers pana acum</h2><div class="list">${mine || empty("Nu am gasit piese cu invitati.")}</div></section></div>`;
  },
  posteaza() {
    const rows = arr(S.radar.mentiuni).filter((v) => v.tip !== "oficial");
    if (!rows.length) return empty("Inca nu am cautat ce se posteaza despre tine. Intra la Fani, Despre tine.");
    const total = rows.reduce((sum, v) => sum + Number(v.vizualizari), 0);
    const map = new Map();
    rows.filter((v) => v.tip !== "scandal").forEach((v) => {
      const item = map.get(v.canal) || { name: v.canal, n: 0, views: 0, best: v };
      item.n += 1;
      item.views += Number(v.vizualizari);
      if (Number(v.vizualizari) > Number(item.best.vizualizari)) item.best = v;
      map.set(v.canal, item);
    });
    const creators = [...map.values()].sort((a, b) => b.views - a.views).slice(0, 8).map((c) => `<div class="hit"><strong>${num(c.views)}</strong><div><b>${esc(c.name)}</b><span class="mute">${qty(c.n, "video", "videoclipuri")} despre tine. <a href="${watch(c.best.video_id)}" target="_blank" rel="noopener">${esc(c.best.titlu)}</a></span></div></div>`).join("");
    const risky = rows.filter((v) => v.tip === "scandal");
    const bad = risky.length ? `<section class="card"><h2>Atentie la imagine</h2><div class="list">${risky.map((v) => `<div><b><a href="${watch(v.video_id)}" target="_blank" rel="noopener">${esc(v.titlu)}</a></b><span class="mute" style="display:block">${esc(v.canal)} · ${num(v.vizualizari)} vizualizari</span></div>`).join("")}</div></section>` : "";
    const short = rows.filter((v) => v.tip === "scurt").length;
    return `<section class="card"><div class="stats"><div class="stat"><strong>${num(total)}</strong><span>vizualizari la ce posteaza altii</span></div><div class="stat"><strong>${rows.length}</strong><span>videoclipuri facute de altii</span></div><div class="stat"><strong>${short}</strong><span>dintre ele sunt clipuri scurte</span></div></div></section><section class="card"><h2>Cine te promoveaza deja</h2><p class="mute">Trimite-le piesa noua inainte de lansare.</p><div class="list">${creators}</div></section>${bad}`;
  },
};

PAGES.crestere = {
  html() {
    const tab = S.sub.crestere;
    return `${subtabs("crestere", [["lansare", "Plan de lansare"], ["altii", "Ce merge la altii"], ["colab", "Colaborari"], ["posteaza", "Ce posteaza fanii"]])}<div class="stack">${GROWTH[tab](market())}</div>`;
  },
};

Object.assign(ACTIONS, {
  "plan-title"(el) {
    const plan = release(market());
    plan.title = el.value.trim() || "Piesa noua";
    keep(plan);
    render();
  },
  "plan-date"(el) {
    if (!el.value) return;
    const plan = release(market());
    plan.date = el.value;
    keep(plan);
    render();
  },
  "plan-done"(el) {
    const plan = release(market());
    const i = Number(el.dataset.i);
    plan.done = plan.done.filter((x) => x !== i);
    if (el.checked) plan.done.push(i);
    keep(plan);
    render();
  },
  "plan-ics"() {
    const plan = release(market());
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([calendarFile(plan)], { type: "text/calendar" }));
    link.download = "lansare.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    toast("Deschide fisierul ca sa adaugi cei 14 pasi in calendar");
  },
});
