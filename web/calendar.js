const EVENT = {
  studio: ["Studio", "#6b4df6", "Ex: inregistrare vocal"],
  filmare: ["Filmare", "#d92670", "Ex: filmari pentru videoclip"],
  postare: ["Postare", "#c2650a", "Ex: short cu refrenul"],
  intalnire: ["Intalnire", "#1a66d9", "Ex: discutie cu brandul"],
  repetitie: ["Repetitie", "#0e8f9b", "Ex: repetitie pentru concert"],
  drum: ["Drum", "#8a6d1f", "Ex: plecare la Iasi"],
  liber: ["Liber", "#0b8a5c", "Ex: zi fara telefon"],
  altceva: ["Altceva", "#66637c", "Scrie ce ai de facut"],
};
const EXTRA = { concert: ["Concert", "#e0491f"], lansare: ["Lansare", "#12996a"] };
const colorOf = (type) => (EVENT[type] || EXTRA[type] || EVENT.altceva)[1];
const labelOf = (type) => (EVENT[type] || EXTRA[type] || EVENT.altceva)[0];
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const longDay = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("ro-RO", { weekday: "long", day: "numeric", month: "long" });

const CAL = { month: "", day: "" };

function agenda() {
  const own = arr(S.events).map((e) => ({ source: "eveniment", id: e.id, date: e.data, time: e.ora, type: e.tip, title: e.titlu, note: e.note, done: e.gata, series: e.serie }));
  const shows = gigs().filter((g) => g.stare !== "anulat").map((g) => ({ source: "concert", id: g.id, date: g.data, time: g.ora, type: "concert", title: `Concert ${g.oras}${g.stare === "cerere" ? " (cerere)" : ""}`, note: g.loc, done: false }));
  const plan = release(market());
  const steps = STEPS.map(([offset, title], i) => ({ source: "plan", id: i, date: isoDay(planDay(plan.date, offset)), time: "", type: "lansare", title, note: plan.title, done: plan.done.includes(i) }));
  return [...own, ...shows, ...steps].sort((a, b) => a.date.localeCompare(b.date) || String(a.time || "99").localeCompare(String(b.time || "99")));
}

function entry(item, withDay) {
  const check = item.source === "eveniment" ? `<input type="checkbox" data-change="event-done" data-id="${Number(item.id)}" aria-label="Facut: ${esc(item.title)}"${item.done ? " checked" : ""}>` : `<span></span>`;
  const open = item.source === "eveniment" ? `data-do="event-edit" data-id="${Number(item.id)}"` : item.source === "concert" ? `data-do="gig-edit" data-id="${Number(item.id)}"` : `data-do="open-alert" data-target="crestere:lansare"`;
  const meta = [withDay ? longDay(item.date) : "", item.time, labelOf(item.type), item.note].filter(Boolean).map(esc).join(" · ");
  return `<div class="entry ${item.done ? "done" : ""}" style="--c:${colorOf(item.type)}">${check}<button type="button" class="entrybody" ${open}><b>${esc(item.title)}</b><span>${meta}</span></button></div>`;
}

function monthGrid(items) {
  const [year, month] = CAL.month.split("-").map(Number);
  const first = new Date(year, month - 1, 1, 12);
  const lead = (first.getDay() + 6) % 7;
  const count = new Date(year, month, 0).getDate();
  const cells = Math.ceil((lead + count) / 7) * 7;
  const now = today();
  const heads = ["Lu", "Ma", "Mi", "Jo", "Vi", "Sa", "Du"].map((d) => `<span class="weekday">${d}</span>`).join("");
  const days = Array.from({ length: cells }, (_, i) => {
    const date = new Date(year, month - 1, 1 - lead + i, 12);
    const iso = isoDay(date);
    const list = items.filter((item) => item.date === iso);
    const chips = list.slice(0, 2).map((item) => `<i style="--c:${colorOf(item.type)}">${esc(item.title.replace("Exemplu: ", ""))}</i>`).join("");
    const dots = list.slice(0, 4).map((item) => `<em style="--c:${colorOf(item.type)}"></em>`).join("");
    return `<button type="button" class="day${date.getMonth() !== month - 1 ? " out" : ""}${iso === now ? " now" : ""}${iso === CAL.day ? " on" : ""}" data-do="cal-day" data-day="${iso}" aria-label="${esc(longDay(iso))}, ${list.length} lucruri"><b>${date.getDate()}</b><span class="daychips">${chips}${list.length > 2 ? `<small>+${list.length - 2}</small>` : ""}</span><span class="dotsrow">${dots}</span></button>`;
  }).join("");
  return `<div class="month">${heads}${days}</div>`;
}

PAGES.calendar = {
  html() {
    if (!CAL.day) CAL.day = today();
    if (!CAL.month) CAL.month = CAL.day.slice(0, 7);
    const items = agenda();
    const list = items.filter((item) => item.date === CAL.day);
    const times = list.map((item) => item.time).filter(Boolean);
    const clash = new Set(times).size < times.length ? `<p class="warnline">Atentie: ai doua lucruri la aceeasi ora.</p>` : "";
    const name = new Date(CAL.month + "-01T12:00:00").toLocaleDateString("ro-RO", { month: "long", year: "numeric" });
    return `<div class="calwrap"><section class="card"><div class="between"><div class="row"><button type="button" class="icon" data-do="cal-move" data-step="-1" aria-label="Luna trecuta">&#8249;</button><h2 class="monthname">${esc(name)}</h2><button type="button" class="icon" data-do="cal-move" data-step="1" aria-label="Luna urmatoare">&#8250;</button></div><div class="row"><button type="button" class="btn" data-do="cal-today">Azi</button><button type="button" class="btn" data-do="cal-export">Salveaza in telefon</button></div></div>${monthGrid(items)}</section>
<section class="card"><h2 class="daytitle">${esc(longDay(CAL.day))}</h2>${clash}<div class="entries">${list.map((item) => entry(item, false)).join("") || empty("Zi libera. Apasa butonul de mai jos ca sa pui ceva.")}</div><button type="button" class="btn go big" data-do="event-new" data-date="${CAL.day}">+ Adauga in ziua asta</button></section></div>`;
  },
};

async function eventSend(action, extra) {
  const out = await request("concerte", action, extra);
  S.concerts = arr(out.concerte);
  S.events = arr(out.evenimente);
  render();
}

function eventForm(event) {
  const types = Object.entries(EVENT).map(([key, [label, color]]) => `<label style="--c:${color}"><input type="radio" name="tip" value="${key}" data-change="event-type"${key === event.tip ? " checked" : ""}><span>${label}</span></label>`).join("");
  const repeat = event.id ? "" : `<label class="field"><span>Se repeta?</span><select class="full" name="saptamani"><option value="1">Nu</option><option value="4">Saptamanal, 4 ori</option><option value="8">Saptamanal, 8 ori</option><option value="12">Saptamanal, 12 ori</option></select></label>`;
  const remove = event.id ? `<button type="button" class="btn quiet" data-do="event-delete" data-id="${Number(event.id)}">Sterge</button>${event.serie ? `<button type="button" class="btn quiet" data-do="event-delete" data-id="${Number(event.id)}" data-serie="${Number(event.serie)}" data-date="${esc(event.data)}">Sterge si urmatoarele</button>` : ""}` : "";
  openModal(`<form class="box wide" data-form="event"><h2>${event.id ? "Schimba" : "Ce ai de facut?"}</h2><input type="hidden" name="id" value="${esc(event.id)}"><input type="hidden" name="gata" value="${event.gata ? "da" : ""}"><div class="types">${types}</div><label class="field"><span>Scrie pe scurt</span><input class="full big" name="titlu" maxlength="100" required value="${esc(event.titlu)}" placeholder="${EVENT[event.tip][2]}"></label><div class="pair"><label class="field"><span>Ziua</span><input class="full" type="date" name="data" required value="${esc(event.data)}"></label><label class="field"><span>Ora (daca vrei)</span><input class="full" type="time" name="ora" value="${esc(event.ora)}"></label></div>${repeat}<label class="field"><span>Note</span><input class="full" name="note" maxlength="400" value="${esc(event.note)}"></label><div class="row foot"><button class="btn go big">Salveaza</button><button type="button" class="btn quiet" data-do="close">Renunta</button>${remove}</div>${event.id ? "" : `<p class="mute">E concert cu bani? <button type="button" class="link" data-do="gig-edit" data-date="${esc(event.data)}">Adauga-l ca un concert</button>.</p>`}</form>`);
}

const findEvent = (id) => arr(S.events).find((e) => String(e.id) === String(id));

Object.assign(ACTIONS, {
  "cal-day"(el) {
    CAL.day = el.dataset.day;
    CAL.month = CAL.day.slice(0, 7);
    render();
    if (window.innerWidth <= 1040) $(".daytitle").scrollIntoView({ behavior: "smooth", block: "center" });
  },
  "cal-move"(el) {
    const [year, month] = CAL.month.split("-").map(Number);
    CAL.month = isoDay(new Date(year, month - 1 + Number(el.dataset.step), 1, 12)).slice(0, 7);
    CAL.day = CAL.month === today().slice(0, 7) ? today() : CAL.month + "-01";
    render();
  },
  "cal-today"() {
    CAL.day = today();
    CAL.month = CAL.day.slice(0, 7);
    render();
  },
  "cal-export"() {
    const rows = agenda().filter((item) => item.date >= today() && !item.done);
    if (!rows.length) return toast("Nu ai nimic in viitor", true);
    const safeText = (value) => String(value).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, " ");
    const events = rows.map((item) => ["BEGIN:VEVENT", `UID:darwin-${item.source}-${item.id}@darwin.lamp.md`, `DTSTAMP:${today().replace(/-/g, "")}T090000Z`, item.time ? `DTSTART:${item.date.replace(/-/g, "")}T${item.time.replace(":", "")}00` : `DTSTART;VALUE=DATE:${item.date.replace(/-/g, "")}`, `SUMMARY:${safeText(item.title)}`, `DESCRIPTION:${safeText(item.note || labelOf(item.type))}`, "END:VEVENT"].join("\r\n"));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DARWIN//ro", ...events, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" }));
    link.download = "calendar.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  },
  "event-new"(el) {
    eventForm({ id: "", data: el.dataset.date || today(), ora: "", tip: "studio", titlu: "", note: "", gata: false });
  },
  "event-edit"(el) {
    const event = findEvent(el.dataset.id);
    if (event) eventForm(event);
  },
  "event-type"(el) {
    const field = el.form.querySelector("[name=titlu]");
    field.placeholder = EVENT[el.value][2];
  },
  "event-done"(el) {
    const event = findEvent(el.dataset.id);
    if (!event) return;
    el.disabled = true;
    eventSend("eveniment", { ...event, gata: el.checked }).catch((error) => toast(error.message, true));
  },
  "event-delete"(el) {
    if (el.dataset.sure !== "da") {
      el.dataset.sure = "da";
      el.textContent = "Sigur stergi?";
      return;
    }
    closeModal();
    eventSend("eveniment_sterge", { id: Number(el.dataset.id), serie: Number(el.dataset.serie) || 0, de_la: el.dataset.date || "" }).then(() => toast("Sters")).catch((error) => toast(error.message, true));
  },
});

FORMS.event = async (form, data) => {
  const button = form.querySelector(".btn.go");
  button.disabled = true;
  const body = Object.fromEntries(data);
  try {
    await eventSend("eveniment", { ...body, gata: body.gata === "da" });
    CAL.day = body.data;
    CAL.month = body.data.slice(0, 7);
    render();
    closeModal();
    toast("Pus in calendar");
  } catch (error) {
    button.disabled = false;
    toast(error.message, true);
  }
};
