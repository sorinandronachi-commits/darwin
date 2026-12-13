const OPTIONAL = /raspuns|ciorn|comentari|vorbesti/i;

const later = (item) => (OPTIONAL.test(item.titlu) ? 1 : 0);

const PLAN = () => arr(S.data.sarcini).filter((task) => task.status !== "gata").sort((a, b) => later(a) - later(b) || String(a.zi || "9").localeCompare(String(b.zi || "9")));

const posted = () => arr(S.radar && S.radar.mentiuni).filter((v) => v.tip !== "oficial").length;

function launchCard() {
  const plan = release(market());
  const i = STEPS.findIndex((step, n) => !plan.done.includes(n) && planDay(plan.date, step[0]) >= Date.now() - 86400000);
  if (i < 0) return "";
  const [offset, title, why] = STEPS[i];
  return `<section class="card"><div class="between"><h2>Urmatoarea lansare</h2><button class="btn small" data-do="open-alert" data-target="crestere:lansare">Deschide planul</button></div><p><b>${shortDay(planDay(plan.date, offset))}: ${esc(title)}</b></p><p class="mute">${esc(why)}</p><div class="meter"><i style="width:${Math.round((plan.done.length / STEPS.length) * 100)}%"></i></div><p class="mute">${esc(plan.title)}, ${shortDay(planDay(plan.date, 0))}. ${plan.done.length} din ${STEPS.length} pasi facuti.</p></section>`;
}

const QUICK = [
  ["event-new", "", "calendar", "Pune in calendar", "Studio, filmare, orice"],
  ["open-alert", "continut:coperta", "creeaza", "Fa o coperta", "Descrie cum o vrei"],
  ["gig-edit", "", "bani", "Adauga un concert", "Cu bani si cine a platit"],
  ["open-alert", "crestere:lansare", "cresti", "Lanseaza o piesa", "Pasii, pe zile"],
];

PAGES.acasa = {
  html(d) {
    const artist = d.artist || {};
    const list = alerts().filter((item) => !later(item)).slice(0, 3);
    const tasks = PLAN().filter((task) => !later(task)).slice(0, 4);
    const until = isoDay(new Date(Date.now() + 7 * 86400000));
    const soon = agenda().filter((item) => item.date >= today() && item.date <= until && !item.done).slice(0, 7);
    const quick = QUICK.map(([action, target, symbol, title, hint]) => `<button type="button" class="tile tile-${symbol}" data-do="${action}"${target ? ` data-target="${target}"` : ""}><span>${icon(symbol, 28)}</span><b>${title}</b><small>${hint}</small></button>`).join("");
    const photo = safe(artist.thumbnail_url) ? `<img src="${esc(artist.thumbnail_url)}" alt="">` : `<div class="face"></div>`;
    const plan = tasks.map((task) => `<label class="check"><input type="checkbox" data-change="task-done" data-id="${Number(task.id)}"><span><b>${esc(task.titlu)}</b></span></label>`).join("");
    const chat = S.chat.map((m) => `<div class="msg ${m.role}">${m.role === "user" ? esc(m.content) : markdown(m.content)}</div>`).join("");
    const ask = aiOn() ? `<section class="card"><h2>Intreaba managerul</h2>${chat ? `<div class="chat">${chat}</div>` : ""}<form data-form="ask" class="row"><input name="q" class="full" style="flex:1;width:auto" placeholder="Scrie intrebarea" autocomplete="off" required><button class="btn go">Trimite</button></form></section>` : "";
    return `<div class="who">${photo}<div><h1>Salut, ${esc(String(artist.name || "").split(" ")[0])}!</h1><div class="mute">${longDay(today())}</div></div></div>
<h2 class="ask">Ce vrei sa faci?</h2><div class="tiles">${quick}</div>
<div class="split"><div class="stack">
<section class="card"><div class="between"><h2>Ce urmeaza</h2><button type="button" class="btn small" data-do="open-alert" data-target="calendar">Vezi calendarul</button></div><div class="entries">${soon.map((item) => entry(item, true)).join("") || empty("Nimic in urmatoarele 7 zile.")}</div></section>
${list.length ? `<section class="card"><h2>De stiut</h2><div class="list">${list.map(todo).join("")}</div></section>` : ""}
</div><div class="stack">
${moneyCard()}
${launchCard()}
${plan ? `<section class="card" id="plan"><h2>Sarcinile tale</h2><div class="list">${plan}</div></section>` : ""}
${ask}
</div></div>`;
  },
  after() {
    const chat = $(".chat");
    if (chat) chat.scrollTop = chat.scrollHeight;
  },
};

Object.assign(ACTIONS, {
  more(el) {
    S.more[el.dataset.key] = !S.more[el.dataset.key];
    render();
  },
  "task-done"(el) {
    el.disabled = true;
    quick("darwin", "sarcina_status", { id: Number(el.dataset.id), status: "gata" }, () => toast("Bifat"));
  },
  plan() {
    job("Managerul face planul", async () => (await call("manager_plan")).mesaj);
  },
  telegram() {
    closeDrawer();
    if (!S.radar.telegram.bot) return openModal(`<div class="box"><h2>Notificari pe Telegram</h2><p>Mai trebuie un pas, il faci o singura data:</p><ul class="plain"><li>In Telegram, scrie lui @BotFather comanda /newbot si alege un nume.</li><li>Copiaza token-ul primit.</li><li>Pune-l in Supabase, la Edge Functions, Secrets, cu numele TELEGRAM_BOT_TOKEN.</li></ul><button class="btn go" data-do="close">Am inteles</button></div>`);
    job("Pregatesc codul", async () => {
      const out = await radar("telegram_start");
      openModal(`<div class="box"><h2>Conecteaza Telegram</h2><p>Deschide <a href="https://t.me/${encodeURIComponent(out.bot)}?start=${encodeURIComponent(out.cod)}" target="_blank" rel="noopener">@${esc(out.bot)}</a> si trimite-i codul <b>${esc(out.cod)}</b>.</p><button class="btn go" data-do="telegram-link">Am trimis codul</button><button class="btn quiet" data-do="close">Renunta</button></div>`);
      return "";
    });
  },
  "telegram-link"() {
    quick("radar", "telegram_leaga", {}, (out) => {
      closeModal();
      toast(out.mesaj);
    });
  },
  "telegram-send"() {
    quick("radar", "telegram_trimite", {}, (out) => toast(out.mesaj));
  },
  "telegram-stop"() {
    quick("radar", "telegram_opreste", {}, (out) => toast(out.mesaj));
  },
});

FORMS.ask = async (form, data) => {
  const question = String(data.get("q")).trim();
  if (!question || S.asking) return;
  S.asking = true;
  const history = S.chat.slice(-6);
  S.chat.push({ role: "user", content: question }, { role: "assistant", content: "..." });
  render();
  try {
    const out = await call("manager_intreaba", { intrebare: question, istoric: history });
    S.chat[S.chat.length - 1].content = out.raspuns;
  } catch (error) {
    S.chat.splice(-2);
    toast(error.message, true);
  }
  S.asking = false;
  await load().catch(() => render());
};
