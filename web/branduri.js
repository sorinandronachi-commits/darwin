const STATUS = { idee: "Idee", de_contactat: "De contactat", contactat: "Contactat", negociere: "In negociere", semnat: "Semnat", respins: "Respins" };
const INTERESTS = ["moda", "sneakers", "tech", "telecom", "gaming", "bauturi racoritoare", "food delivery", "beauty", "banking", "auto", "sport", "educatie"];
const BLOCKED = ["alcool", "jocuri de noroc", "tutun"];
const ZONES = [["local", "Romania si Moldova"], ["international", "International"], ["ambele", "Ambele"]];

function prefsFrom(d) {
  const row = d.preferinte || {};
  const excluded = arr(row.excluse).filter((item) => !BLOCKED.includes(item));
  return { zona: row.zona || "ambele", categorii: arr(row.categorii), excluse: excluded.join(", "), dorinta: row.dorinta || "" };
}

function verdictBlock(a) {
  const tone = { accepta: "good", negociaza: "warn", refuza: "bad" }[a.verdict] || "accent";
  return `<div class="row" style="margin:8px 0"><div class="ring" style="--v:${Number(a.scor) || 0};--c:${tint(Number(a.scor) || 0)}"><b>${Number(a.scor) || 0}</b></div><span class="tag ${tone}">${esc(a.verdict)}</span></div><p>${esc(a.rezumat)}</p><div class="half" style="margin:8px 0"><div><b>Pro</b>${items(a.pro)}</div><div><b>Riscuri</b>${items(a.riscuri)}</div></div><p><b>Contraoferta:</b> ${esc(a.contraoferta)}</p><div class="mail" style="margin-top:8px">${esc(a.raspuns_email)}</div>${copyButton(a.raspuns_email, "Copiaza raspunsul")}`;
}

function brandRow(b) {
  const sources = arr(b.surse).map(safe).filter(Boolean).map((url, i) => `<a href="${esc(url)}" target="_blank" rel="noopener">sursa ${i + 1}</a>`).join(", ");
  const site = safe(b.website) ? `<a href="${esc(b.website)}" target="_blank" rel="noopener">site</a>` : "";
  const mail = b.email_text ? `<p style="margin-top:10px"><b>Email de prezentare</b></p><div class="mail"><b>${esc(b.email_subiect)}</b><br><br>${esc(b.email_text)}</div><div class="row">${copyButton(b.email_subiect + "\n\n" + b.email_text)}<a class="btn small" href="mailto:?subject=${encodeURIComponent(b.email_subiect)}&body=${encodeURIComponent(b.email_text)}">Deschide in Mail</a></div>` : "";
  const options = Object.entries(STATUS).map(([value, label]) => `<option value="${value}"${b.status === value ? " selected" : ""}>${label}</option>`).join("");
  const analysis = b.analiza_oferta ? verdictBlock(b.analiza_oferta) : "";
  const offer = b.oferta ? `<p style="margin-top:10px"><b>Oferta primita:</b> ${esc(b.oferta)}</p>` : "";
  const body = `<p>${esc(b.motiv)}</p>${b.activare ? `<p><b>Idee:</b> ${esc(b.activare)}</p>` : ""}${b.valoare_estimata ? `<p class="mute">Valoare orientativa: ${esc(b.valoare_estimata)}</p>` : ""}${b.riscuri ? `<p class="mute">Riscuri: ${esc(b.riscuri)}</p>` : ""}<p class="mute">${[site, sources].filter(Boolean).join(", ")}</p>${mail}${offer}${analysis}<div style="margin-top:10px">${aiButton("analyze-offer", b.oferta ? "Verifica oferta" : "Merita colaborarea?", `data-id="${Number(b.id)}"`, "btn small")}</div>`;
  return `<div${b.status === "respins" ? ` style="opacity:.55"` : ""}><div class="row" style="flex-wrap:nowrap"><div class="ring" style="--v:${Number(b.scor) || 0};--c:${tint(Number(b.scor) || 0)}"><b>${Number(b.scor) || "-"}</b></div><div style="flex:1;min-width:0"><b>${esc(b.nume)}</b>${b.oferta ? ` <span class="tag warn">oferta</span>` : ""}<div class="mute">${esc([b.tara, b.categorie].filter(Boolean).join(" · "))}</div></div><select data-change="brand-status" data-id="${Number(b.id)}" aria-label="Status">${options}</select></div>${fold("brand:" + b.id, "Detalii", body)}</div>`;
}

PAGES.branduri = {
  html(d) {
    if (!S.prefs) S.prefs = prefsFrom(d);
    const prefs = S.prefs;
    const list = arr(d.branduri);
    const shown = S.more.brands ? list : list.slice(0, 8);
    const zones = ZONES.map(([value, label]) => `<button type="button" class="chip${prefs.zona === value ? " on" : ""}" data-do="zone" data-value="${value}">${label}</button>`).join("");
    const interests = INTERESTS.map((name) => `<button type="button" class="chip${prefs.categorii.includes(name) ? " on" : ""}" data-do="interest" data-value="${name}">${name}</button>`).join("");
    const search = `<form class="card" data-form="prefs"><h3>Ce branduri vrei</h3><div class="chips" style="margin-bottom:10px">${zones}</div>${fold("prefs", "Domenii si dorinte", `<div class="chips" style="margin-bottom:10px">${interests}</div><textarea name="dorinta" data-pref="dorinta" placeholder="Ex: brand de haine pentru urmatorul videoclip">${esc(prefs.dorinta)}</textarea><input name="excluse" data-pref="excluse" class="full" style="margin-top:8px" placeholder="Ce excluzi, separat prin virgula" value="${esc(prefs.excluse)}">`)}<p class="mute" style="margin:10px 0">Alcool, tutun si jocuri de noroc sunt excluse mereu, publicul include minori.</p>${aiOn() ? `<button class="btn go">Cauta branduri pe web</button>` : aiButton("", "Cauta branduri pe web", "", "btn go")}</form>`;
    const offer = `<div class="card"><h3>Ai primit o oferta?</h3><p class="mute" style="margin-bottom:10px">Afli daca merita, cat sa ceri si ce sa raspunzi.</p><button class="btn" data-do="new-offer">Verifica o oferta</button></div>`;
    return `<div class="split"><section class="card"><div class="between"><h2>${qty(list.length, "brand care ti se potriveste", "branduri care ti se potrivesc")}</h2><span class="mute">cifra = cat se potriveste, din 100</span></div><div class="list">${shown.map(brandRow).join("") || empty("Alege ce vrei si cauta branduri.")}</div>${list.length > 8 ? `<button class="btn small quiet" data-do="more" data-key="brands">${S.more.brands ? "Arata mai putine" : "Vezi toate"}</button>` : ""}</section><div class="stack">${offer}${search}</div></div>`;
  },
};

Object.assign(ACTIONS, {
  zone(el) {
    S.prefs.zona = el.dataset.value;
    el.parentElement.querySelectorAll(".chip").forEach((chip) => chip.classList.toggle("on", chip === el));
  },
  interest(el) {
    const value = el.dataset.value;
    S.prefs.categorii = S.prefs.categorii.includes(value) ? S.prefs.categorii.filter((item) => item !== value) : [...S.prefs.categorii, value];
    el.classList.toggle("on");
  },
  "brand-status"(el) {
    quick("darwin", "brand_status", { id: Number(el.dataset.id), status: el.value });
  },
  "analyze-offer"(el) {
    job("Analizez", async () => (await call("oferta_analizeaza", { id: Number(el.dataset.id) })).mesaj);
  },
  "new-offer"() {
    openModal(`<form class="box" data-form="offer"><h2>Oferta primita</h2><input name="brand" placeholder="Numele brandului" required><input name="valoare" placeholder="Valoare (ex: 1500 EUR + produse)"><textarea name="detalii" placeholder="Ce cer: cate postari, in ce termen, exclusivitate, drepturi"></textarea><button class="btn go">${aiOn() ? "Analizeaza oferta" : "Salveaza oferta"}</button><button type="button" class="btn quiet" data-do="close">Renunta</button></form>`);
  },
});

Object.assign(FORMS, {
  prefs(form, data) {
    const extra = String(data.get("excluse") ?? S.prefs.excluse).split(",").map((item) => item.trim()).filter(Boolean);
    const preferinte = { zona: S.prefs.zona, categorii: S.prefs.categorii, excluse: [...BLOCKED, ...extra], dorinta: String(data.get("dorinta") ?? S.prefs.dorinta) };
    const zones = preferinte.zona === "ambele" ? ["local", "international"] : [preferinte.zona];
    job("Caut branduri pe web (1-2 minute)", async () => {
      await call("preferinte", { preferinte });
      const results = await Promise.allSettled(zones.map((zona) => call("branduri_cauta", { zona })));
      const failed = results.filter((item) => item.status === "rejected");
      if (failed.length === results.length) throw failed[0].reason;
      return `${results.reduce((sum, item) => sum + (item.status === "fulfilled" ? item.value.added : 0), 0)} branduri noi gasite`;
    });
  },
  offer(form, data) {
    const oferta = { brand: data.get("brand"), valoare: data.get("valoare"), detalii: data.get("detalii") };
    closeModal();
    job("Salvez oferta", async (step) => {
      const saved = await call("oferta_adauga", { oferta });
      if (!aiOn()) return "Oferta e salvata. O analizam cand pornim AI-ul.";
      step("Analizez oferta");
      return (await call("oferta_analizeaza", { id: saved.id })).mesaj;
    });
  },
});
