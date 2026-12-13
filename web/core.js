const BASE = "https://nnenmzbovxhdybvqelil.supabase.co/functions/v1/";
const CATEGORY = { intrebare_lansare: "Lansari", intrebare_concert: "Concerte", compliment: "Complimente", critica: "Critici", colaborare: "Colaborari", altele: "Altele", spam_ura: "Spam si ura" };
const COLOR = { concerte: "var(--warn)", crestere: "var(--good)", fani: "var(--fani)", continut: "var(--continut)", branduri: "var(--branduri)", analiza: "var(--analiza)", manager: "var(--manager)", sef: "var(--analiza)", acasa: "var(--manager)" };
const NAME = { concerte: "Concerte", crestere: "Crestere", fani: "Fani", continut: "Continut", branduri: "Branduri", analiza: "Analiza", manager: "Manager", sef: "Analiza" };

const S = { code: "", artist: "albertnbn", page: "acasa", sub: { concerte: "viitoare", crestere: "lansare", fani: "spun", continut: "clipuri", analiza: "verdict" }, data: null, radar: null, busy: false, asking: false, chat: [], edits: {}, copies: [], pack: null, prefs: null, voice: null, filter: "toate", open: new Set(), editing: null, drawer: "", more: {} };

const store = {
  get(key) {
    try {
      return localStorage.getItem("darwin." + key) || "";
    } catch {
      return "";
    }
  },
  set(key, value) {
    try {
      localStorage.setItem("darwin." + key, value);
    } catch {
      return;
    }
  },
};

const PAGES = {};
const ACTIONS = {};
const FORMS = {};

const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const arr = (value) => (Array.isArray(value) ? value : []);
const safe = (url) => (/^https?:\/\//i.test(String(url || "")) ? String(url) : "");
const fixed = (value, digits) => new Intl.NumberFormat("ro-RO", { useGrouping: true, maximumFractionDigits: digits }).format(value);
const num = (value) => {
  const n = Number(value || 0);
  if (Math.abs(n) >= 1e6) return `${fixed(n / 1e6, 1)} mil.`;
  if (Math.abs(n) >= 1e4) return `${fixed(n / 1e3, n >= 1e5 ? 0 : 1)} mii`;
  return fixed(n, 0);
};
const needsDe = (n) => n >= 1e4 || (n >= 20 && (n % 100 === 0 || n % 100 >= 20));
const qty = (value, one, many) => {
  const n = Number(value || 0);
  return n === 1 ? `1 ${one}` : `${num(n)} ${needsDe(n) ? "de " : ""}${many}`;
};
const grammar = (text) => String(text ?? "")
  .replace(/\b1 clipuri asteapta\b/g, "1 clip asteapta")
  .replace(/\bla 1 clipuri\b/g, "la 1 clip")
  .replace(/(\d)\.(\d) mil\./g, "$1,$2 mil.")
  .replace(/(mii|mil\.) (raspunsuri|intrebari|aprecieri|vizualizari|abonati)/g, "$1 de $2")
  .replace(/(^|[^\d.,])(\d+) (raspunsuri|intrebari|aprecieri|vizualizari|sarcini)/g, (all, before, n, word) => `${before}${n} ${needsDe(Number(n)) ? "de " : ""}${word}`);
const day = (value) => (value ? new Date(value).toLocaleDateString("ro-RO", { day: "numeric", month: "short" }) : "");
const clock = (value) => (value ? new Date(value).toLocaleString("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const mmss = (value) => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
const tint = (value) => (value >= 70 ? "var(--good)" : value >= 45 ? "var(--warn)" : "var(--bad)");
const empty = (text) => `<div class="empty">${text}</div>`;
const watch = (id, extra = "") => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}${extra}`;
const thumb = (id) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};
const aiOn = () => S.radar && S.radar.ai !== "oprit";

function aiButton(action, label, extra = "", kind = "btn") {
  return aiOn() ? `<button type="button" class="${kind}" data-do="${action}" ${extra}>${label}</button>` : `<button type="button" class="${kind} off" data-do="ai-info" title="AI oprit pana finalizam proiectul">${label}</button>`;
}

function toast(message, bad) {
  const box = $("#toast");
  box.textContent = message;
  box.className = "toast" + (bad ? " bad" : "");
  clearTimeout(S.toast);
  S.toast = setTimeout(() => box.classList.add("hidden"), bad ? 9000 : 4000);
}

function copy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let done = false;
  try {
    done = document.execCommand("copy");
  } catch {
    done = false;
  }
  area.remove();
  if (!done && navigator.clipboard) navigator.clipboard.writeText(text).catch(() => toast("Nu am putut copia", true));
}

function copyButton(text, label = "Copiaza") {
  S.copies.push(text);
  return `<button type="button" class="btn small" data-do="copy" data-i="${S.copies.length - 1}">${label}</button>`;
}

async function request(service, action, extra = {}) {
  let response;
  try {
    response = await fetch(BASE + service, {
      method: "POST",
      headers: { "content-type": "application/json", "x-app-code": encodeURIComponent(S.code) },
      body: JSON.stringify({ action, artist: S.artist, ...extra }),
    });
  } catch {
    throw new Error("Nu pot ajunge la server. Verifica internetul.");
  }
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) {
    S.code = "";
    store.set("code", "");
    login("Cod gresit. Incearca din nou.");
    throw new Error("Cod de acces gresit");
  }
  if (response.status === 504 || response.status === 546) throw new Error("Agentul a depasit limita de timp. Incearca din nou.");
  if (!response.ok || body.error) throw new Error(body.error || `Eroare de server ${response.status}`);
  return body;
}

const call = (action, extra) => request("darwin", action, extra);
const radar = (action, extra) => request("radar", action, extra);

function closeModal() {
  $("#modal").className = "modal hidden";
  $("#modal").innerHTML = "";
}

function openModal(html) {
  const modal = $("#modal");
  modal.className = "modal";
  modal.innerHTML = html;
  const field = modal.querySelector("input, textarea");
  if (field) field.focus();
}

function login(message = "") {
  openModal(`<form class="box" id="login"><div><div class="login-logo">DARWIN</div><p class="mute">Echipa AI care lucreaza pentru artist</p></div><input type="password" name="code" autocomplete="current-password" placeholder="Cod de acces" value="${esc(S.code)}" required><button class="btn go">Intra</button><p class="mute" id="loginmsg">${esc(message)}</p></form>`);
}

async function load() {
  const read = () => Promise.all([call("stare"), radar("stare")]);
  let out;
  try {
    out = await read();
  } catch (error) {
    if (!String(error.message).includes("Artist necunoscut") || S.artist === "albertnbn") throw error;
    S.artist = "albertnbn";
    out = await read();
  }
  [S.data, S.radar] = out;
  const extra = await request("concerte", "lista").catch(() => null);
  S.concerts = extra ? arr(extra.concerte) : null;
  S.events = extra ? arr(extra.evenimente) : [];
  render();
}

async function quick(service, action, extra, done) {
  try {
    const out = await request(service, action, extra);
    if (done) done(out);
    await load();
  } catch (error) {
    toast(error.message, true);
  }
}

async function job(label, work) {
  if (S.busy) return toast("Un agent lucreaza deja. Asteapta sa termine.", true);
  S.busy = true;
  const box = $("#working");
  const since = Date.now();
  let text = label;
  const paint = () => {
    box.innerHTML = `<span class="spinner"></span><span>${esc(text)} · ${Math.round((Date.now() - since) / 1000)}s</span>`;
  };
  const timer = setInterval(paint, 500);
  box.classList.remove("hidden");
  paint();
  try {
    const message = await work((next) => {
      text = next;
      paint();
    });
    if (message) toast(message);
  } catch (error) {
    toast(error.message, true);
  } finally {
    clearInterval(timer);
    box.classList.add("hidden");
    S.busy = false;
    await load().catch((error) => toast(error.message, true));
  }
}

function go(target) {
  const [page, sub] = String(target || "acasa").split(":");
  S.page = PAGES[page] ? page : "acasa";
  if (sub && S.sub[S.page]) S.sub[S.page] = sub;
  closeDrawer();
  render();
  window.scrollTo({ top: 0 });
  if (target === "acasa:plan" && $("#plan")) $("#plan").scrollIntoView({ block: "start" });
}

function subtabs() {
  return "";
}

function chips(page, items) {
  return `<div class="chipbar">${items.map(([key, label]) => `<button type="button" class="${S.sub[page] === key ? "on" : ""}" data-sub="${key}">${label}</button>`).join("")}</div>`;
}

function fold(key, summary, body, kind = "") {
  return `<details class="${kind}" data-open="${esc(key)}"${S.open.has(key) ? " open" : ""}><summary>${summary}</summary><div>${body}</div></details>`;
}

function markdown(source) {
  const rich = (text) => esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  return String(source || "").split("\n").map((line) => {
    const text = line.trim();
    if (!text || /^-{3,}$/.test(text)) return "";
    if (/^#{1,6}\s/.test(text)) return `<h4>${rich(text.replace(/^#+\s*/, ""))}</h4>`;
    if (/^([-*]|\d+\.)\s/.test(text)) return `<li>${rich(text.replace(/^([-*]|\d+\.)\s*/, ""))}</li>`;
    return `<p>${rich(text)}</p>`;
  }).join("");
}

const items = (list) => `<ul class="plain">${arr(list).map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;

function closeDrawer() {
  S.drawer = "";
  $("#drawer").classList.add("hidden");
}

function alerts() {
  return arr(S.radar && S.radar.notificari);
}

function todo(item) {
  return `<div class="todo" style="--c:${COLOR[item.tip] || "var(--manager)"}"><i></i><div><small>${NAME[item.tip] || "Manager"}</small><b>${esc(grammar(item.titlu))}</b><small>${esc(grammar(item.detaliu))}</small></div><button class="btn small" data-do="open-alert" data-target="${esc(item.tinta)}">Deschide</button><button class="btn small quiet" data-do="read-alert" data-id="${Number(item.id)}" aria-label="Marcheaza ca citit">&#10005;</button></div>`;
}

function drawer() {
  const box = $("#drawer");
  if (!S.drawer) return box.classList.add("hidden");
  if (S.drawer === "bell") box.innerHTML = alerts().length ? `<div class="list" style="padding:4px 8px">${alerts().map(todo).join("")}</div><button class="plainbtn" data-do="read-all">Marcheaza toate ca citite</button>` : `<div class="empty" style="padding:12px">Nu ai nimic nou.</div>`;
  else box.innerHTML = `<button class="plainbtn" data-do="present">Prezinta platforma</button><button class="plainbtn" data-do="add-artist">Adauga alt artist</button><button class="plainbtn" data-do="telegram">Notificari pe Telegram</button><button class="plainbtn" data-do="refresh">Verifica YouTube acum</button><button class="plainbtn" data-do="logout">Iesire</button>`;
  box.classList.remove("hidden");
}

function render() {
  const d = S.data;
  if (!d || !S.radar) return;
  S.copies = [];
  document.body.dataset.page = S.page;
  paintNav();
  $("#artist").innerHTML = arr(d.artisti).map((a) => `<option value="${esc(a.artist_key)}"${a.artist_key === S.artist ? " selected" : ""}>${esc(a.name)}</option>`).join("");
  const chip = $("#aichip");
  chip.textContent = aiOn() ? "AI pornit" : "AI oprit";
  chip.className = "aichip" + (aiOn() ? " live" : "");
  const count = $("#bellcount");
  count.textContent = alerts().length;
  count.classList.toggle("hidden", !alerts().length);
  drawer();
  const page = PAGES[S.page];
  $("#view").innerHTML = sectionHead(sectionOf()) + page.html(d, S.radar);
  if (page.after) page.after(d, S.radar);
}

function switchArtist(key) {
  S.artist = key;
  store.set("artist", key);
  S.prefs = null;
  S.voice = null;
  S.chat = [];
  S.edits = {};
  S.pack = null;
  S.editing = null;
  load().catch((error) => toast(error.message, true));
}

async function verify(step) {
  step("Adun comentariile noi de pe YouTube");
  const got = await call("colectare");
  step("Caut ce posteaza altii despre tine");
  await radar("mentiuni_cauta").catch((error) => toast(error.message, true));
  step("Verific ceilalti artisti si replicile tale");
  await Promise.allSettled([radar("rivali_actualizeaza"), radar("replici_aduna")]);
  if (!aiOn()) return got.mesaj;
  for (let round = 0; round < 6; round++) {
    step("Analizez reactiile");
    const out = await call("analizeaza", { limit: 400 });
    if (!out.left || !out.done) break;
  }
  step("Pregatesc raspunsurile");
  await radar("raspunsuri");
  return got.mesaj;
}

Object.assign(ACTIONS, {
  close: closeModal,
  bell() {
    S.drawer = S.drawer === "bell" ? "" : "bell";
    drawer();
  },
  menu() {
    S.drawer = S.drawer === "menu" ? "" : "menu";
    drawer();
  },
  "ai-info"() {
    openModal(`<div class="box"><h2>${aiOn() ? "AI-ul este pornit" : "AI-ul este oprit"}</h2><p>${aiOn() ? "Claude analizeaza comentariile si pregateste texte. Fiecare actiune costa cativa centi." : "Claude nu ruleaza pana finalizam proiectul, ca sa nu consume bani. Datele de pe YouTube se aduna in continuare, iar analizele deja facute raman vizibile."}</p><button class="btn go" data-do="close">Am inteles</button></div>`);
  },
  "open-alert"(el) {
    go(el.dataset.target);
  },
  "read-alert"(el) {
    el.disabled = true;
    quick("radar", "notificare_citita", { id: Number(el.dataset.id) });
  },
  "read-all"() {
    closeDrawer();
    quick("radar", "notificare_citita", { id: "toate" });
  },
  "add-artist"() {
    closeDrawer();
    openModal(`<form class="box" id="newartist"><h2>Artist nou</h2><p class="mute">Scrie handle-ul canalului de YouTube. Agentii pornesc singuri.</p><input name="handle" placeholder="@numele" required><div class="row"><button class="btn go">Adauga</button><button type="button" class="btn quiet" data-do="close">Renunta</button></div></form>`);
  },
  logout() {
    closeDrawer();
    S.code = "";
    store.set("code", "");
    login();
  },
  copy(el) {
    copy(S.copies[Number(el.dataset.i)]);
    toast("Copiat");
  },
  refresh() {
    closeDrawer();
    job("Verific", verify);
  },
});

Object.assign(FORMS, {
  async login(form, data) {
    S.code = String(data.get("code")).trim();
    form.querySelector("button").disabled = true;
    try {
      await load();
      store.set("code", S.code);
      closeModal();
    } catch (error) {
      const note = $("#loginmsg");
      if (note) note.textContent = error.message;
      const button = $("#login button");
      if (button) button.disabled = false;
    }
  },
  newartist(form, data) {
    const handle = String(data.get("handle")).trim();
    closeModal();
    job("Gasesc canalul", async (step) => {
      const added = await call("artist_adauga", { handle });
      switchArtist(added.artist_key);
      await verify(step);
      return added.mesaj;
    });
  },
});

document.addEventListener("click", (event) => {
  const nav = event.target.closest(".nav [data-sec]");
  if (nav) return openSection(nav.dataset.sec);
  const sub = event.target.closest("[data-sub]");
  if (sub) {
    S.sub[S.page] = sub.dataset.sub;
    return render();
  }
  const el = event.target.closest("[data-do]");
  if (S.drawer && !event.target.closest(".tools")) closeDrawer();
  if (el && !el.disabled && ACTIONS[el.dataset.do]) ACTIONS[el.dataset.do](el);
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  const name = form.dataset.form || form.id;
  if (FORMS[name]) FORMS[name](form, new FormData(form));
});

document.addEventListener("change", (event) => {
  const el = event.target;
  if (el.id === "artist") switchArtist(el.value);
  else if (el.dataset.change && ACTIONS[el.dataset.change]) ACTIONS[el.dataset.change](el);
});

document.addEventListener("input", (event) => {
  const el = event.target;
  const { edit, pref, voice } = el.dataset;
  if (edit) S.edits[edit] = el.value;
  if (pref && S.prefs) S.prefs[pref] = el.value;
  if (voice && S.voice) {
    if (voice.startsWith("a:")) S.voice.raspunsuri[Number(voice.slice(2))].raspuns = el.value;
    else if (voice === "transcrieri") S.voice.transcrieri = el.value;
    else S.voice.setari[voice] = el.value;
  }
});

document.addEventListener("toggle", (event) => {
  const key = event.target.dataset && event.target.dataset.open;
  if (!key) return;
  if (event.target.open) S.open.add(key);
  else S.open.delete(key);
}, true);

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  closeDrawer();
  if (S.code && S.data) closeModal();
});

function start() {
  S.code = store.get("code");
  S.artist = store.get("artist") || "albertnbn";
  if (!S.code) return login();
  load().catch((error) => {
    if (S.code) login(error.message);
  });
}
