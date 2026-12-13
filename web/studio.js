const Studio = (() => {
  const TYPES = ["video/mp4;codecs=avc1.64001F,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  const state = { data: null, packId: null, video: null, audio: null, source: null, energy: [], length: 15, busy: false, key: null, ticket: 0, rows: [], pending: null, urls: [], made: [] };
  const small = document.createElement("canvas");
  const mid = document.createElement("canvas");
  small.width = 24;
  small.height = 43;
  mid.width = 180;
  mid.height = 320;
  const layers = new Map();
  let root = null;

  const q = (selector) => root.querySelector(selector);
  const status = (text) => {
    q(".status").textContent = text;
  };
  const post = () => arr(state.data.postari).find((item) => item.post_key === q(".post").value) || arr(state.data.postari)[0];
  const pack = () => arr(state.data.continut).find((item) => item.id === state.packId) || arr(state.data.continut)[0];
  const recorderType = () => (window.MediaRecorder ? TYPES.find((type) => MediaRecorder.isTypeSupported(type)) : null);

  function moments() {
    const current = post();
    return arr(state.data.momente).filter((item) => current && item.post_key === current.post_key).map((item) => ({ sec: Number(item.secunda), weight: Number(item.n) + Number(item.aprecieri || 0) / 10 }));
  }

  function song() {
    const current = post();
    const artist = new Set(simple(state.data.artist && state.data.artist.name));
    const parts = String((current && current.title) || "").split("|")[0].replace(/\([^)]*\)/g, " ").split(" - ");
    const name = (parts.length > 1 ? parts.slice(1).join(" - ") : parts[0]).replace(/official|video|visualizer/gi, "").trim();
    return name && !simple(name).every((word) => artist.has(word)) ? name : "";
  }

  function used() {
    try {
      return JSON.parse(localStorage.getItem("darwin.hooks")) || [];
    } catch {
      return [];
    }
  }

  function remember(text) {
    try {
      localStorage.setItem("darwin.hooks", JSON.stringify([...used().filter((item) => item !== text), text].slice(-40)));
    } catch {
      return;
    }
  }

  function suggest(drop, taken, kinds) {
    const seen = new Set(used());
    const all = Object.entries(HOOKS).filter(([kind]) => (kind !== "drop" || drop) && (kind !== "piesa" || song())).flatMap(([kind, list]) => list.map((template) => ({ kind, template })));
    const free = all.filter((item) => !taken.includes(item.template));
    const fresh = free.filter((item) => !seen.has(item.template));
    const pool = fresh.length ? fresh : free;
    const other = pool.filter((item) => !kinds.includes(item.kind));
    const list = other.length ? other : pool;
    const names = [...new Set(list.map((item) => item.kind))];
    const kind = drop && names.includes("drop") && !kinds.length ? "drop" : names[Math.floor(Math.random() * names.length)];
    const same = list.filter((item) => item.kind === kind);
    return same[Math.floor(Math.random() * same.length)];
  }

  function rise(start, length) {
    const peak = Math.max(...state.energy, 1e-6);
    let best = 0;
    let at = 0;
    for (let i = 3; i < length - 3; i++) {
      const jump = ((state.energy[start + i] || 0) - (state.energy[start + i - 1] || 0)) / peak;
      if (jump > best) {
        best = jump;
        at = i;
      }
    }
    return best >= 0.2 ? at : 0;
  }

  const fill = (template, drop) => template.replace("{s}", drop).replace("{p}", song());

  function assign(row, taken, kinds) {
    const next = suggest(row.drop, taken, kinds);
    row.template = next.template;
    row.kind = next.kind;
    row.text = fill(next.template, row.drop);
    row.own = false;
  }

  function plan() {
    if (!post()) return;
    const count = Number(q(".count").value);
    const length = state.video ? Math.max(3, Math.min(Number(q(".length").value), Math.floor(state.video.duration))) : Number(q(".length").value);
    const segments = state.video ? pick(length, count) : [];
    const before = state.rows;
    state.rows = [];
    for (let i = 0; i < count; i++) {
      const segment = segments[i];
      if (state.video && !segment) break;
      const row = { start: segment ? segment.start : null, drop: segment ? rise(segment.start, length) : 0, length };
      if (before[i] && before[i].own) Object.assign(row, { text: before[i].text, own: true });
      else assign(row, state.rows.map((item) => item.template), state.rows.map((item) => item.kind));
      state.rows.push(row);
    }
    if (state.pending && state.rows[0]) {
      Object.assign(state.rows[0], { text: state.pending, own: true });
      state.pending = null;
    }
    drawRows();
  }

  function drawRows() {
    q(".texts").innerHTML = state.rows.map((row, i) => `<div class="text-row"><label>${row.start === null ? `Text ${i + 1}` : `Clipul ${i + 1}, de la ${mmss(row.start)}`}<input class="full" data-row="${i}" maxlength="90" value="${esc(row.text)}"></label><button type="button" class="btn small" data-swap="${i}">Alt text</button></div>`).join("");
  }

  function measure(buffer) {
    const data = buffer.getChannelData(0);
    const per = buffer.sampleRate;
    const levels = [];
    for (let start = 0; start < data.length; start += per) {
      const end = Math.min(data.length, start + per);
      let sum = 0;
      let count = 0;
      for (let i = start; i < end; i += 32) {
        sum += data[i] * data[i];
        count++;
      }
      levels.push(Math.sqrt(sum / Math.max(1, count)));
    }
    return levels;
  }

  function pick(length, count) {
    const levels = state.energy;
    const total = Math.max(levels.length, Math.floor(state.video.duration) || 0);
    const peak = Math.max(...levels, 1e-6);
    const fans = moments();
    const candidates = [];
    for (let start = 0; start + length <= total; start++) {
      let sum = 0;
      for (let i = start; i < start + length; i++) sum += (levels[i] || 0) / peak;
      const rise = Math.max(0, ((levels[start + 1] || 0) - (levels[start - 1] || 0)) / peak);
      const marked = fans.filter((m) => m.sec >= start && m.sec < start + length - 3).reduce((acc, m) => acc + Math.min(1, m.weight / 10), 0);
      candidates.push({ start, score: sum / length + Math.min(0.6, marked * 0.3) + rise * 0.15 });
    }
    candidates.sort((a, b) => b.score - a.score);
    const chosen = [];
    for (const item of candidates) {
      if (chosen.every((other) => Math.abs(other.start - item.start) >= length)) chosen.push(item);
      if (chosen.length === count) break;
    }
    return chosen.length ? chosen : [{ start: 0 }];
  }

  function drawWave(segments) {
    const canvas = q(".wave");
    canvas.classList.toggle("hidden", !state.energy.length);
    if (!state.energy.length) return;
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;
    const unit = width / state.energy.length;
    const peak = Math.max(...state.energy, 1e-6);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(255,176,32,.28)";
    for (const segment of segments) ctx.fillRect(segment.start * unit, 0, state.length * unit, height);
    ctx.fillStyle = "#7d6bf2";
    state.energy.forEach((level, i) => {
      const bar = Math.max(2, (level / peak) * (height - 18));
      ctx.fillRect(i * unit, height - bar, Math.max(1, unit - 1), bar);
    });
    ctx.fillStyle = "#ffb020";
    for (const moment of moments()) {
      if (moment.sec >= state.energy.length) continue;
      ctx.beginPath();
      ctx.arc(moment.sec * unit, 8, 5, 0, 6.2832);
      ctx.fill();
    }
  }

  function wrap(ctx, text, width) {
    const lines = [];
    let line = "";
    for (const word of String(text).split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width > width && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  function size(media) {
    return media ? [media.videoWidth || media.naturalWidth, media.videoHeight || media.naturalHeight] : [0, 0];
  }

  function cover(ctx, media, width, height, zoom = 1) {
    const [w, h] = size(media);
    const k = Math.max(width / w, height / h) * zoom;
    ctx.drawImage(media, (width - w * k) / 2, (height - h * k) / 2, w * k, h * k);
  }

  function layer(key, height, draw) {
    let canvas = layers.get(key);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = height;
      draw(canvas.getContext("2d"));
      layers.set(key, canvas);
    }
    return canvas;
  }

  function footer(ctx, name) {
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,.75)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px Manrope, sans-serif";
    if (name) ctx.fillText(name, 360, 50, 640);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.font = "700 24px Manrope, sans-serif";
    ctx.fillText("Piesa intreaga pe YouTube", 360, name ? 92 : 60);
  }

  function title(ctx, hook) {
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,.75)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#ffb020";
    ctx.font = "800 26px Manrope, sans-serif";
    ctx.fillText(String((state.data.artist && state.data.artist.name) || "").toUpperCase(), 360, 60);
    ctx.fillStyle = "#ffffff";
    let font = 54;
    let rows = [];
    do {
      ctx.font = `900 ${font}px Unbounded, sans-serif`;
      rows = wrap(ctx, hook, 640);
      font -= 4;
    } while (rows.length > 3 && font > 28);
    rows.slice(0, 4).forEach((row, i) => ctx.fillText(row, 360, 135 + i * (font + 20)));
  }

  function paint(ctx, media, t, length, hook) {
    const [w, h] = size(media);
    ctx.globalAlpha = 1;
    if (w) {
      cover(small.getContext("2d"), media, 24, 43);
      mid.getContext("2d").drawImage(small, 0, 0, 180, 320);
      ctx.drawImage(mid, 0, 0, 720, 1280);
    } else {
      const fill = ctx.createLinearGradient(0, 0, 720, 1280);
      fill.addColorStop(0, "#2a1266");
      fill.addColorStop(0.55, "#7a1f5c");
      fill.addColorStop(1, "#140b22");
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, 720, 1280);
    }
    ctx.fillStyle = "rgba(6,6,11,.45)";
    ctx.fillRect(0, 0, 720, 1280);
    if (w) {
      const zoom = 1 + 0.07 * (t / length);
      const width = 800 * zoom;
      const height = (width * h) / w;
      if (height >= 1100) cover(ctx, media, 720, 1280, zoom);
      else ctx.drawImage(media, (720 - width) / 2, (1280 - height) / 2, width, height);
    }
    const intro = Math.min(1, 0.7 + t);
    ctx.globalAlpha = intro;
    ctx.drawImage(layer("title:" + hook, 460, (g) => title(g, hook)), 0, 90 + (1 - intro) * 60);
    ctx.drawImage(layer("foot:" + song(), 130, (g) => footer(g, song())), 0, 940);
    ctx.globalAlpha = 1;
    const bar = ctx.createLinearGradient(0, 0, 720, 0);
    bar.addColorStop(0, "#8b5cff");
    bar.addColorStop(0.5, "#ff3d9a");
    bar.addColorStop(1, "#ffb020");
    ctx.fillStyle = bar;
    ctx.fillRect(0, 1268, 720 * Math.min(1, t / length), 12);
  }

  async function fonts() {
    layers.clear();
    try {
      await Promise.all([document.fonts.load("900 54px Unbounded"), document.fonts.load("700 32px Manrope"), document.fonts.load("800 26px Manrope")]);
    } catch {
      return;
    }
  }

  function seek(video, time) {
    return new Promise((resolve) => {
      if (Math.abs(video.currentTime - time) < 0.02) return resolve();
      video.addEventListener("seeked", resolve, { once: true });
      video.currentTime = time;
    });
  }

  function recording(stream, type) {
    const parts = [];
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6000000 });
    recorder.ondataavailable = (event) => event.data.size && parts.push(event.data);
    const blob = new Promise((resolve) => {
      recorder.onstop = () => resolve(new Blob(parts, { type: type.split(";")[0] }));
    });
    return { recorder, blob };
  }

  function animate(length, time, draw) {
    return new Promise((resolve) => {
      const frame = () => {
        const t = time();
        if (t >= length) return resolve();
        draw(Math.max(0, t));
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  function addOutput(blob, label, meta) {
    const url = URL.createObjectURL(blob);
    state.urls.push(url);
    const count = state.urls.length;
    const kind = blob.type.includes("mp4") ? "mp4" : "webm";
    const card = document.createElement("div");
    card.className = "card";
    state.made.push({ nume: `Clip ${count}`, ...meta });
    card.innerHTML = `<video src="${url}" controls playsinline></video><div class="between"><span class="mute"></span><a class="btn small" href="${url}" download="darwin-clip-${count}.${kind}">Descarca</a></div>`;
    card.querySelector("span").textContent = label;
    q(".outputs").appendChild(card);
    q(".send").classList.remove("hidden");
  }

  function clearOutputs() {
    state.urls.forEach((url) => URL.revokeObjectURL(url));
    state.urls = [];
    state.made = [];
    q(".outputs").innerHTML = "";
    q(".send").classList.add("hidden");
  }

  function lock(on) {
    state.busy = on;
    q(".make").disabled = on || !state.video;
    q(".teaser").disabled = on;
    q(".post").disabled = on;
    q(".drop input").disabled = on;
    q(".forget").disabled = on;
    q(".length").disabled = on;
    q(".count").disabled = on;
    root.querySelectorAll(".texts input, .texts button").forEach((item) => (item.disabled = on));
    q(".stage").classList.toggle("hidden", !on);
  }

  function store(mode, run) {
    return new Promise((resolve) => {
      try {
        const request = indexedDB.open("darwin-video", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("files");
        request.onerror = () => resolve(null);
        request.onsuccess = () => {
          const db = request.result;
          const work = db.transaction("files", mode);
          const action = run(work.objectStore("files"));
          work.oncomplete = () => {
            db.close();
            resolve(action.result === undefined ? true : action.result);
          };
          work.onabort = () => {
            db.close();
            resolve(null);
          };
        };
      } catch {
        resolve(null);
      }
    });
  }

  const simple = (text) => String(text || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((word) => word.length > 2 || /\d/.test(word));

  function match(name) {
    const words = new Set(simple(name.replace(/\.[a-z0-9]+$/i, "")));
    const artist = new Set(simple(state.data.artist && state.data.artist.name));
    const noise = new Set(["official", "video", "visualizer", "music", "lyrics", "lyric", "audio", "feat"]);
    let found = null;
    let top = 0;
    for (const item of arr(state.data.postari)) {
      const parts = String(item.title).split("|")[0].replace(/\([^)]*\)/g, " ").split(" - ");
      const own = simple(parts.length > 1 ? parts.slice(1).join(" ") : parts[0]).filter((word) => !artist.has(word) && !noise.has(word));
      const score = own.length ? own.filter((word) => words.has(word)).length / own.length : 0;
      if (score > top) {
        top = score;
        found = item;
      }
    }
    return top >= 0.6 ? found : null;
  }

  function embed(start) {
    const current = post();
    if (!current || !current.post_id) return "";
    const extra = start === undefined ? "" : `&start=${Math.floor(start)}&autoplay=1`;
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(current.post_id)}?rel=0&playsinline=1${extra}`;
  }

  function show() {
    const box = q(".player");
    box.innerHTML = state.video ? `<video controls playsinline preload="metadata"></video>` : `<iframe title="Videoclipul piesei" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    box.firstChild.src = state.video ? state.video.src : embed();
    q(".drop b").textContent = state.video ? "Schimba fisierul" : "Adauga fisierul o singura data";
    q(".drop .hint").textContent = state.video ? "Este salvat pe acest dispozitiv." : "Ramane salvat aici si apare singur data viitoare. Poti alege mai multe odata.";
    q(".drop").classList.toggle("done", Boolean(state.video));
    q(".forget").classList.toggle("hidden", !state.video);
    q(".make").disabled = state.busy || !state.video;
    const seconds = moments().sort((a, b) => b.weight - a.weight).slice(0, 5).map((item) => item.sec).sort((a, b) => a - b);
    q(".marks").innerHTML = seconds.length ? `<span class="mute">Momente marcate de fani</span>${seconds.map((sec) => `<button type="button" class="chip" data-sec="${sec}">${mmss(sec)}</button>`).join("")}` : "";
  }

  function drop() {
    if (state.video) URL.revokeObjectURL(state.video.src);
    state.video = null;
    state.source = null;
    state.energy = [];
    q(".file").textContent = "";
  }

  async function choose() {
    const current = post();
    const key = current ? current.post_key : "";
    const ticket = ++state.ticket;
    state.key = key;
    drop();
    drawWave([]);
    status("");
    show();
    plan();
    const saved = key ? await store("readonly", (files) => files.get(key)) : null;
    if (ticket !== state.ticket || !saved || !saved.blob) return;
    await open(new File([saved.blob], saved.name, { type: saved.type }), false);
  }

  async function add(list) {
    if (state.busy) return;
    const files = [...list].filter((file) => file.type.startsWith("video/"));
    if (!files.length) return status("Alege un fisier video.");
    if (files.length === 1) return open(files[0], true);
    let saved = 0;
    for (const file of files) {
      const found = match(file.name);
      if (found && (await store("readwrite", (box) => box.put({ name: file.name, type: file.type, blob: file }, found.post_key)))) saved++;
    }
    await choose();
    status(`Am salvat ${saved} din ${files.length} fisiere la piesele lor.${saved < files.length ? " Pe celelalte adauga-le alegand piesa." : ""}`);
  }

  async function open(file, keep) {
    if (state.busy) return;
    const ticket = ++state.ticket;
    const video = document.createElement("video");
    video.preload = "auto";
    video.playsInline = true;
    video.src = URL.createObjectURL(file);
    try {
      await new Promise((resolve, reject) => {
        video.onloadeddata = resolve;
        video.onerror = () => reject(new Error());
      });
    } catch {
      URL.revokeObjectURL(video.src);
      return status("Browserul nu poate citi acest format. Incearca un MP4.");
    }
    if (ticket !== state.ticket) return URL.revokeObjectURL(video.src);
    drop();
    state.video = video;
    q(".file").textContent = file.name;
    show();
    q(".make").disabled = true;
    const key = state.key;
    const kept = keep ? await store("readwrite", (box) => box.put({ name: file.name, type: file.type, blob: file }, key)) : true;
    if (ticket !== state.ticket) return;
    if (!kept) q(".drop .hint").textContent = "Nu am putut salva fisierul pe acest dispozitiv.";
    status("Analizez sunetul...");
    state.audio = state.audio || new AudioContext();
    let energy;
    try {
      energy = measure(await state.audio.decodeAudioData(await file.arrayBuffer()));
    } catch {
      energy = Array.from({ length: Math.floor(video.duration) || 1 }, () => 0.5);
    }
    if (ticket !== state.ticket) return;
    state.energy = energy;
    drawWave([]);
    plan();
    q(".make").disabled = false;
    status(`${mmss(video.duration)} · gata. Punctele galbene sunt momentele marcate de fani.`);
  }

  async function makeClips() {
    if (state.busy || !state.video) return;
    const type = recorderType();
    if (!type) return status("Browserul nu poate inregistra video. Foloseste Chrome.");
    lock(true);
    try {
      await state.audio.resume();
      await fonts();
      const video = state.video;
      const rows = state.rows.map((row) => ({ ...row }));
      const { length } = rows[0];
      state.length = length;
      drawWave(rows);
      clearOutputs();
      const stage = q(".stage");
      const ctx = stage.getContext("2d");
      state.source = state.source || state.audio.createMediaElementSource(video);
      for (let i = 0; i < rows.length; i++) {
        status(`Randez clipul ${i + 1} din ${rows.length}. Tine fila deschisa.`);
        const { start, text, template } = rows[i];
        const hook = text.trim() || song() || (state.data.artist && state.data.artist.name) || "";
        await seek(video, start);
        const out = state.audio.createMediaStreamDestination();
        state.source.connect(out);
        paint(ctx, video, 0, length, hook);
        const tracks = [...stage.captureStream(30).getVideoTracks(), ...out.stream.getAudioTracks()];
        const take = recording(new MediaStream(tracks), type);
        await video.play();
        take.recorder.start(250);
        await animate(length, () => (video.ended ? length : video.currentTime - start), (t) => paint(ctx, video, t, length, hook));
        take.recorder.stop();
        video.pause();
        state.source.disconnect(out);
        addOutput(await take.blob, `de la ${mmss(start)}`, { hook, start, durata: length });
        if (template && !rows[i].own) remember(template);
      }
      status("Clipurile sunt gata. Descarca-le si posteaza-le.");
    } catch (error) {
      status("Nu am putut crea clipul: " + error.message);
    }
    lock(false);
  }

  function picture(url) {
    return new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => resolve(image.naturalWidth > 200 ? image : null);
      image.onerror = () => resolve(null);
      image.src = url;
    });
  }

  async function teaser() {
    if (state.busy) return;
    const type = recorderType();
    if (!type) return status("Browserul nu poate inregistra video. Foloseste Chrome.");
    const current = post();
    if (!current) return status("Nu exista videoclipuri.");
    lock(true);
    try {
      await fonts();
      status("Creez teaser-ul (10 secunde)...");
      const id = encodeURIComponent(current.post_id);
      const image = (await picture(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`)) || (await picture(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`));
      const stage = q(".stage");
      const ctx = stage.getContext("2d");
      const texts = state.rows.map((row) => row.text.trim()).filter(Boolean);
      if (!texts.length) texts.push(song() || (state.data.artist && state.data.artist.name) || "");
      const length = 10;
      const draw = (t) => paint(ctx, image, t, length, texts[0]);
      draw(0);
      const take = recording(stage.captureStream(30), type);
      take.recorder.start(250);
      const begin = performance.now();
      await animate(length, () => (performance.now() - begin) / 1000, draw);
      take.recorder.stop();
      addOutput(await take.blob, "teaser fara sunet", { nume: "Teaser", hook: texts[0], start: 0, durata: length });
      status("Teaser gata. Adauga sunetul direct in TikTok sau Reels.");
    } catch (error) {
      status("Nu am putut crea teaser-ul: " + error.message);
    }
    lock(false);
  }

  function build() {
    root = document.createElement("div");
    root.innerHTML = `<div class="half"><div class="stack" style="gap:8px"><select class="post full" aria-label="Piesa"></select><div class="player"></div><div class="row marks"></div></div><div class="stack" style="gap:8px"><label class="drop"><input type="file" accept="video/*" multiple hidden><b></b><div class="mute hint"></div><div class="mute file"></div></label><button type="button" class="btn small quiet forget hidden">Sterge fisierul salvat</button><div class="row"><select class="length" aria-label="Durata"><option value="10">10 secunde</option><option value="15" selected>15 secunde</option><option value="22">22 secunde</option></select><select class="count" aria-label="Cate clipuri"><option value="1">1 clip</option><option value="3" selected>3 clipuri</option><option value="5">5 clipuri</option></select></div><div class="texts stack" style="gap:8px"></div><div class="row"><button type="button" class="btn go make" disabled>Creeaza clipurile</button><button type="button" class="btn teaser">Teaser fara fisier</button></div></div></div><canvas class="wave hidden" width="1000" height="90"></canvas><div class="mute status" style="margin:10px 0"></div><canvas class="stage hidden" width="720" height="1280"></canvas><div class="outputs"></div><div class="row" style="margin-top:12px"><button type="button" class="btn go send hidden">Trimite clipurile la test</button></div>`;
    const zone = q(".drop");
    const input = zone.querySelector("input");
    input.addEventListener("change", async () => {
      await add(input.files);
      input.value = "";
    });
    zone.addEventListener("dragover", (event) => {
      event.preventDefault();
      zone.classList.add("over");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("over"));
    zone.addEventListener("drop", (event) => {
      event.preventDefault();
      zone.classList.remove("over");
      add(event.dataTransfer.files);
    });
    q(".forget").addEventListener("click", async () => {
      await store("readwrite", (box) => box.delete(state.key));
      choose();
    });
    q(".marks").addEventListener("click", (event) => {
      const chip = event.target.closest("[data-sec]");
      if (!chip) return;
      const media = q(".player").firstChild;
      if (state.video) {
        media.currentTime = Number(chip.dataset.sec);
        media.play();
      } else media.src = embed(Number(chip.dataset.sec));
    });
    q(".make").addEventListener("click", makeClips);
    q(".teaser").addEventListener("click", teaser);
    q(".send").addEventListener("click", async () => {
      const current = post();
      q(".send").classList.add("hidden");
      await sendToTest(String((current && current.title) || "Clipuri").slice(0, 60), state.made);
      go("continut:test");
    });
    q(".post").addEventListener("change", () => {
      state.rows = [];
      choose();
    });
    q(".length").addEventListener("change", plan);
    q(".count").addEventListener("change", plan);
    q(".texts").addEventListener("input", (event) => {
      const row = state.rows[event.target.dataset.row];
      if (row) Object.assign(row, { text: event.target.value, own: true });
    });
    q(".texts").addEventListener("click", (event) => {
      const button = event.target.closest("[data-swap]");
      if (!button || state.busy) return;
      const row = state.rows[button.dataset.swap];
      if (row.template) remember(row.template);
      assign(row, state.rows.map((item) => item.template), state.rows.map((item) => item.kind));
      drawRows();
    });
  }

  return {
    mount(slot, data, packId) {
      if (!root) build();
      state.data = data;
      state.packId = packId;
      const select = q(".post");
      const previous = select.value;
      select.innerHTML = arr(data.postari).map((item) => `<option value="${esc(item.post_key)}">${esc(item.title)}</option>`).join("");
      const preferred = pack() && pack().post_key;
      const values = [...select.options].map((option) => option.value);
      if (values.includes(previous)) select.value = previous;
      else if (values.includes(preferred)) select.value = preferred;
      slot.appendChild(root);
      const current = post();
      if (!state.busy && (current ? current.post_key : "") !== state.key) choose();
    },
    setHook(text) {
      state.pending = text;
      if (root && state.rows[0]) {
        Object.assign(state.rows[0], { text, own: true });
        drawRows();
      }
    },
  };
})();
