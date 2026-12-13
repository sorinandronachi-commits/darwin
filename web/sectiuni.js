const ICON = {
  azi: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  creeaza: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16v5M16.5 18.5h5"/>',
  bani: '<rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  cresti: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  fani: '<path d="M12 20s-8-4.8-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.2-8 11-8 11z"/>',
};

const icon = (name, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;

const SECTIONS = [
  { key: "azi", label: "Azi", hint: "", tabs: [["acasa"]] },
  { key: "calendar", label: "Calendar", hint: "Scrie aici tot ce ai de facut: studio, filmari, postari, drumuri, zile libere.", tabs: [["calendar"]] },
  { key: "creeaza", label: "Creeaza", hint: "Fa coperta, clipurile si campania pentru piesa ta.", tabs: [["continut", "coperta", "Coperta"], ["continut", "clipuri", "Clipuri"], ["continut", "test", "Testeaza"], ["continut", "campanie", "Campanie"]] },
  { key: "bani", label: "Bani", hint: "Concertele tale, cine a platit si brandurile cu care poti lucra.", tabs: [["concerte", "", "Concerte"], ["branduri", "", "Branduri"]] },
  { key: "cresti", label: "Cresti", hint: "Planul de lansare, ce fac alti artisti si cu cine sa colaborezi.", tabs: [["crestere", "lansare", "Lansare"], ["crestere", "altii", "Ce merge"], ["crestere", "colab", "Colaborari"], ["analiza", "artisti", "Artisti"], ["analiza", "verdict", "Nota mea"]] },
  { key: "fani", label: "Fani", hint: "Ce posteaza lumea despre tine si ce spune.", tabs: [["crestere", "posteaza", "Ce posteaza"], ["fani", "despre", "Despre tine"], ["fani", "spun", "Ce spun"], ["fani", "raport", "Raport"], ["fani", "raspunsuri", "Raspunsuri (optional)"], ["fani", "voce", "Vocea ta (optional)"]] },
];

const matches = ([page, sub]) => page === S.page && (!sub || S.sub[page] === sub);

const sectionOf = () => SECTIONS.find((s) => s.tabs.some(matches)) || SECTIONS[0];

const targetOf = ([page, sub]) => (sub ? `${page}:${sub}` : page);

function sectionHead(section) {
  if (section.key === "azi") return "";
  const tabs = section.tabs.length > 1 ? `<div class="subtabs">${section.tabs.map((tab) => `<button type="button" class="${matches(tab) ? "on" : ""}" data-do="open-alert" data-target="${targetOf(tab)}">${tab[2]}</button>`).join("")}</div>` : "";
  return `<header class="head"><h1>${section.label}</h1><p>${section.hint}</p></header>${tabs}`;
}

function openSection(key) {
  const section = SECTIONS.find((s) => s.key === key) || SECTIONS[0];
  go(targetOf(section.tabs[0]));
}

function paintNav() {
  const current = sectionOf().key;
  document.body.dataset.sec = current;
  $(".nav").innerHTML = SECTIONS.map((s) => `<button type="button" data-sec="${s.key}" class="${s.key === current ? "on" : ""}">${icon(s.key)}<span>${s.label}</span></button>`).join("");
}
