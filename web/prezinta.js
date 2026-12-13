const SHOW = { slides: [], at: 0 };

function slides(d, r) {
  const artist = d.artist || {};
  const out = [];
  const add = (color, html) => out.push({ color, html });
  const photo = safe(artist.thumbnail_url) ? `<img class="face" src="${esc(artist.thumbnail_url)}" alt="" style="width:96px;height:96px;margin-bottom:18px">` : "";
  add("#17142b", `${photo}<h1>${esc(artist.name)}, ai acum o echipa</h1><p>DARWIN iti face planul de lansare, vede ce prinde la altii, scoate clipuri, cauta branduri si urmareste ce posteaza fanii.</p>`);
  const plan = release(market());
  add("#4327c9", `<h2>Manager</h2><h1>Un plan de lansare, pe zile</h1><p>Lansare ${shortDay(planDay(plan.date, 0))}. Toti pasii intra in calendarul tau.</p><div class="two">${STEPS.filter(([offset]) => [-28, -14, -8, 0].includes(offset)).slice(0, 4).map(([offset, title]) => `<div class="paper"><b>${shortDay(planDay(plan.date, offset))}</b><p>${esc(title)}</p></div>`).join("")}</div>`);
  const others = arr(r.mentiuni).filter((v) => v.tip !== "oficial");
  if (others.length) {
    const seen = others.reduce((sum, v) => sum + Number(v.vizualizari), 0);
    const best = others.filter((v) => v.tip !== "scandal").sort((a, b) => Number(b.vizualizari) - Number(a.vizualizari)).slice(0, 4);
    add("#b81d5f", `<h2>Fanii</h2><h1>Ce posteaza lumea despre tine</h1><div class="stats"><div class="stat"><strong>${num(seen)}</strong><span>vizualizari la ce fac altii</span></div><div class="stat"><strong>${others.length}</strong><span>videoclipuri despre tine</span></div></div><div class="two">${best.map((v) => `<div class="paper"><b>${esc(v.canal)}</b><p>${num(v.vizualizari)} vizualizari</p></div>`).join("")}</div>`);
  }
  const pack = arr(d.continut)[0];
  const hooks = arr(pack && pack.pachet && pack.pachet.hookuri).slice(0, 4);
  add("#a8530a", `<h2>Continut</h2><h1>Dintr-un videoclip, mai multe clipuri testate</h1><p>Le postezi ca Trial Reels, le vad intai oameni noi, iar DARWIN alege castigatorul dupa cifre.</p><div class="two">${hooks.map((hook, i) => `<div class="paper"><b>Varianta ${i + 1}</b><p>${esc(hook)}</p></div>`).join("")}</div>`);
  const brands = arr(d.branduri).filter((b) => b.status !== "respins").sort((a, b) => Number(b.scor) - Number(a.scor)).slice(0, 4);
  if (brands.length) add("#00685c", `<h2>Branduri</h2><h1>${qty(arr(d.branduri).length, "brand care ti se potriveste", "branduri care ti se potrivesc")}</h1><p>Cu email de prezentare gata si verificare pentru fiecare oferta primita.</p><div class="two">${brands.map((b) => `<div class="paper"><b>${esc(b.nume)}</b><p>${esc(b.categorie)}</p><small>potrivire ${Number(b.scor)} din 100</small></div>`).join("")}</div>`);
  const channels = arr(r.rivali).map((row) => channelStats(row)).sort((a, b) => b.usual - a.usual).slice(0, 6);
  if (channels.length > 1) {
    const top = Math.max(1, channels[0].usual);
    add("#1553ad", `<h2>Alti artisti</h2><h1>Vezi unde esti fata de ei</h1><p>Vizualizari pentru un videoclip obisnuit de pe YouTube.</p><div class="bars">${channels.map((c) => `<div><span>${esc(c.name)}${c.row.propriu ? " (tu)" : ""}</span><span><i style="width:${Math.max(2, (c.usual / top) * 100)}%;${c.row.propriu ? "background:#ffd66b" : ""}"></i></span><span>${num(c.usual)}</span></div>`).join("")}</div>`);
  }
  const todoList = arr(r.notificari).filter((item) => !later(item)).slice(0, 3);
  add("#4327c9", `<h2>Managerul</h2><h1>Iti spune ce ai de facut azi</h1><p>In platforma si in calendarul tau.</p><div class="talk">${todoList.map((item) => `<div class="me">${esc(grammar(item.titlu))}<br><span style="font-weight:500">${esc(grammar(item.detaliu))}</span></div>`).join("")}</div>`);
  add("#17142b", `<div class="huge">darwin.lamp.md</div><p style="margin-top:18px">Tu faci muzica. Echipa se ocupa de rest.</p>`);
  return out;
}

function paintSlide() {
  const item = SHOW.slides[SHOW.at];
  $("#show").innerHTML = `<div class="slide" style="--bgc:${item.color}" data-do="slide-next"><div>${item.html}</div></div><div class="controls" style="background:${item.color}"><button data-do="slide-prev" aria-label="Inapoi">Inapoi</button><span class="dots">${SHOW.slides.map((_, i) => `<i class="${i === SHOW.at ? "on" : ""}"></i>`).join("")}</span><button data-do="slide-next" aria-label="Inainte">Inainte</button><button class="exit" data-do="slide-exit">Inchide</button></div>`;
}

function moveSlide(step) {
  SHOW.at = Math.max(0, Math.min(SHOW.slides.length - 1, SHOW.at + step));
  paintSlide();
}

function exitShow() {
  $("#show").className = "show hidden";
  $("#show").innerHTML = "";
  if (document.fullscreenElement) document.exitFullscreen().catch(() => null);
}

Object.assign(ACTIONS, {
  present() {
    if (!S.data || !S.radar) return;
    closeDrawer();
    SHOW.slides = slides(S.data, S.radar);
    SHOW.at = 0;
    const box = $("#show");
    box.className = "show";
    paintSlide();
    if (box.requestFullscreen) box.requestFullscreen().catch(() => null);
  },
  "slide-next": () => moveSlide(1),
  "slide-prev": () => moveSlide(-1),
  "slide-exit": exitShow,
});

document.addEventListener("keydown", (event) => {
  if ($("#show").classList.contains("hidden")) return;
  if (["ArrowRight", "PageDown", " ", "Enter"].includes(event.key)) {
    event.preventDefault();
    moveSlide(1);
  } else if (["ArrowLeft", "PageUp"].includes(event.key)) moveSlide(-1);
  else if (event.key === "Escape") exitShow();
});
