const PAY = { neachitat: ["Neachitat", "bad"], avans: ["Avans platit", "warn"], achitat: ["Achitat", "good"] };
const GIG = { cerere: ["Cerere", "accent"], confirmat: ["Confirmat", ""], anulat: ["Anulat", ""] };

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const gigs = () => arr(S.concerts);
const paid = (g) => (g.plata === "achitat" ? Number(g.onorariu) : g.plata === "avans" ? Math.min(Number(g.avans), Number(g.onorariu)) : 0);
const owed = (g) => (g.stare === "confirmat" ? Math.max(0, Number(g.onorariu) - paid(g)) : 0);
const overdue = () => gigs().filter((g) => g.data < today() && owed(g) > 0);
const gigDay = (date) => new Date(date + "T12:00:00").toLocaleDateString("ro-RO", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const cash = (value, coin) => `${Number(value).toLocaleString("ro-RO")} ${coin}`;

function totalBy(rows, amount) {
  const sums = {};
  rows.forEach((g) => {
    if (amount(g)) sums[g.moneda] = (sums[g.moneda] || 0) + amount(g);
  });
  return Object.entries(sums).map(([coin, value]) => cash(value, coin)).join(" + ") || "0";
}

function moneyCard() {
  const late = overdue();
  if (!late.length) return "";
  return `<section class="card"><div class="between"><h2>Bani de incasat</h2><button class="btn small" data-do="open-alert" data-target="concerte">Deschide</button></div><p><b>${totalBy(late, owed)}</b> de la ${qty(late.length, "concert trecut", "concerte trecute")}</p><p class="mute">${late.slice(0, 3).map((g) => esc(`${g.oras}, ${gigDay(g.data)}`)).join(" · ")}</p></section>`;
}

function gigRow(g) {
  const late = g.data < today() && owed(g) > 0;
  const rest = owed(g) && g.plata === "avans" ? `, rest ${cash(owed(g), g.moneda)}` : "";
  return `<div class="gig ${g.stare === "anulat" ? "off" : ""}"><time class="${late ? "late" : ""}">${gigDay(g.data)}${g.ora ? `<span>${esc(g.ora)}</span>` : ""}</time><div><b>${esc(g.oras)}${g.loc ? " · " + esc(g.loc) : ""}</b><span class="mute">${cash(g.onorariu, g.moneda)}${rest}${g.contact ? " · " + esc(g.contact) : ""}${g.note ? " · " + esc(g.note) : ""}</span><span class="row"><span class="tag ${GIG[g.stare][1]}">${GIG[g.stare][0]}</span>${g.stare === "confirmat" ? `<span class="tag ${PAY[g.plata][1]}">${PAY[g.plata][0]}</span>` : ""}${late ? `<span class="tag bad">Intarziat</span>` : ""}</span></div><div class="row">${owed(g) ? `<button type="button" class="btn small" data-do="gig-paid" data-id="${Number(g.id)}">Marcheaza achitat</button>` : ""}<button type="button" class="btn small quiet" data-do="gig-edit" data-id="${Number(g.id)}">Editeaza</button></div></div>`;
}

PAGES.concerte = {
  html() {
    if (!S.concerts) return `<section class="card">${empty("Nu am putut incarca concertele.")}<button class="btn" data-do="gig-reload">Incearca din nou</button></section>`;
    const tab = S.sub.concerte;
    const all = gigs();
    const next = all.filter((g) => g.data >= today() && g.stare !== "anulat");
    const lists = {
      viitoare: next,
      incasat: all.filter((g) => owed(g) > 0),
      trecute: all.filter((g) => g.data < today()).reverse(),
      toate: all,
    };
    const first = next.find((g) => g.stare === "confirmat");
    return `<section class="card"><div class="stats"><div class="stat"><strong>${first ? esc(first.oras) : "-"}</strong><span>${first ? "urmatorul concert: " + gigDay(first.data) : "niciun concert confirmat"}</span></div><div class="stat"><strong style="color:var(--bad)">${totalBy(all, owed)}</strong><span>de incasat</span></div><div class="stat"><strong style="color:var(--good)">${totalBy(all.filter((g) => g.stare !== "anulat"), paid)}</strong><span>incasat</span></div></div><div class="row" style="margin-top:14px"><button type="button" class="btn go" data-do="gig-edit">Adauga concert</button><button type="button" class="btn" data-do="gig-ics">Pune in calendar</button></div></section>
${chips("concerte", [["viitoare", "Viitoare"], ["incasat", "De incasat"], ["trecute", "Trecute"], ["toate", "Toate"]])}<section class="card">${lists[tab].map(gigRow).join("") || empty("Nimic aici.")}</section>`;
  },
};

function gigOptions(map, value) {
  return Object.entries(map).map(([key, [label]]) => `<option value="${key}"${key === value ? " selected" : ""}>${label}</option>`).join("");
}

async function gigSend(action, extra) {
  const out = await request("concerte", action, extra);
  S.concerts = arr(out.concerte);
  S.events = arr(out.evenimente);
  render();
}

Object.assign(ACTIONS, {
  "gig-edit"(el) {
    const g = gigs().find((row) => String(row.id) === el.dataset.id) || { id: "", data: el.dataset.date || "", ora: "", oras: "", loc: "", onorariu: "", avans: "", moneda: "EUR", stare: "cerere", plata: "neachitat", contact: "", note: "" };
    const input = (label, name, type, value, extra = "") => `<label class="field"><span>${label}</span><input class="full" name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
    openModal(`<form class="box wide" data-form="gig"><h2>${g.id ? "Concert" : "Concert nou"}</h2><input type="hidden" name="id" value="${esc(g.id)}"><div class="pair">${input("Data", "data", "date", g.data, "required")}${input("Ora", "ora", "time", g.ora)}${input("Orasul", "oras", "text", g.oras, "required maxlength=60")}${input("Locul", "loc", "text", g.loc, "maxlength=80")}${input("Onorariu", "onorariu", "number", g.onorariu, "min=0 step=any")}<label class="field"><span>Moneda</span><select class="full" name="moneda">${["EUR", "RON", "MDL"].map((c) => `<option${c === g.moneda ? " selected" : ""}>${c}</option>`).join("")}</select></label><label class="field"><span>Status</span><select class="full" name="stare">${gigOptions(GIG, g.stare)}</select></label><label class="field"><span>Plata</span><select class="full" name="plata">${gigOptions(PAY, g.plata)}</select></label>${input("Avans primit", "avans", "number", g.avans, "min=0 step=any")}${input("Contact organizator", "contact", "text", g.contact, "maxlength=100")}</div>${input("Note", "note", "text", g.note, "maxlength=400")}<div class="row"><button class="btn go">Salveaza</button><button type="button" class="btn quiet" data-do="close">Renunta</button>${g.id ? `<button type="button" class="btn quiet" data-do="gig-delete" data-id="${Number(g.id)}">Sterge</button>` : ""}</div></form>`);
  },
  "gig-delete"(el) {
    if (el.dataset.sure !== "da") {
      el.dataset.sure = "da";
      el.textContent = "Sigur stergi?";
      return;
    }
    closeModal();
    gigSend("sterge", { id: Number(el.dataset.id) }).then(() => toast("Sters")).catch((error) => toast(error.message, true));
  },
  "gig-paid"(el) {
    const g = gigs().find((row) => String(row.id) === el.dataset.id);
    if (!g) return;
    el.disabled = true;
    gigSend("salveaza", { ...g, data: g.data, plata: "achitat" }).then(() => toast("Marcat ca achitat")).catch((error) => toast(error.message, true));
  },
  "gig-reload"() {
    gigSend("lista").catch((error) => toast(error.message, true));
  },
  "gig-ics"() {
    const rows = gigs().filter((g) => g.stare === "confirmat" && g.data >= today());
    if (!rows.length) return toast("Nu ai concerte confirmate in viitor", true);
    const safeText = (value) => String(value).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, " ");
    const events = rows.map((g) => ["BEGIN:VEVENT", `UID:darwin-concert-${g.id}@darwin.lamp.md`, `DTSTAMP:${today().replace(/-/g, "")}T090000Z`, g.ora ? `DTSTART:${g.data.replace(/-/g, "")}T${g.ora.replace(":", "")}00` : `DTSTART;VALUE=DATE:${g.data.replace(/-/g, "")}`, `SUMMARY:${safeText("Concert " + g.oras + (g.loc ? " - " + g.loc : ""))}`, `DESCRIPTION:${safeText(`${cash(g.onorariu, g.moneda)}, ${PAY[g.plata][0]}`)}`, "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:Concert maine", "END:VALARM", "END:VEVENT"].join("\r\n"));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DARWIN//ro", ...events, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" }));
    link.download = "concerte.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  },
});

FORMS.gig = async (form, data) => {
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    await gigSend("salveaza", Object.fromEntries(data));
    closeModal();
    toast("Salvat");
  } catch (error) {
    button.disabled = false;
    toast(error.message, true);
  }
};
