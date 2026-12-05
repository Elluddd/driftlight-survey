// main.js — game loop, HUD wiring, and staged scenes for screenshots.
"use strict";

const canvas = document.getElementById("map");
const ctx = canvas.getContext("2d");
let state = newSurvey(20261205);

const el = (id) => document.getElementById(id);

function syncHud(s) {
  el("fuelNum").textContent = s.fuel;
  el("hullNum").textContent = s.hull;
  el("dataNum").textContent = s.data;
  el("worldNum").textContent = `${s.worlds} / ${GOAL_WORLDS}`;
  const fuelBar = el("fuelBar"), hullBar = el("hullBar");
  fuelBar.style.width = s.fuel + "%";
  hullBar.style.width = s.hull + "%";
  fuelBar.parentElement.classList.toggle("low", s.fuel <= 25);
  hullBar.parentElement.classList.toggle("low", s.hull <= 30);
  el("goalText").textContent = s.worlds >= GOAL_WORLDS
    ? "Complete — head home ★"
    : `Chart ${GOAL_WORLDS} worlds, then home`;
}

function syncPanel(s) {
  const focus = s.target || s.at;
  el("sysName").textContent = focus.name;
  let info;
  if (s.target) {
    const cost = jumpCost(s.at, focus);
    info = !inRange(s.at, focus)
      ? "Beyond drive range — hop through nearer stars to reach it."
      : `Jump from ${s.at.name}: ${cost} fuel` +
        (focus.storm ? ". Ion storm reported — hull risk on arrival." : "") +
        (focus.depot && !focus.home ? ". A depot: trade data for fuel and repairs." : "") +
        (focus.home ? ". Home. Dock to finish the survey." : "");
  } else if (focus.home) {
    info = "Your home port. The survey begins — and must end — here.";
  } else if (focus.depot) {
    info = "A waystation depot. Data trades for fuel and hull repairs on docking.";
  } else if (focus.scanned) {
    info = focus.planets.length
      ? "Charted. Its worlds are in the log; the way onward is yours to plot."
      : "Charted. Nothing here but starlight.";
  } else {
    info = "Uncharted. Scan the system to chart its planets and log what you find.";
  }
  el("sysInfo").textContent = info;

  const list = el("planetList");
  list.innerHTML = "";
  if (focus.scanned) {
    for (const p of focus.planets) {
      const row = document.createElement("div");
      row.className = "planet";
      row.innerHTML =
        `<i class="dot" style="background:radial-gradient(circle at 35% 30%, #fff, ${p.color} 55%, #101a3d)"></i>` +
        `<b>${p.name}</b><span>${p.kind} · ${p.note}` +
        (p.find ? `<br><i class="find">✦ ${p.find.find}</i>` : "") +
        `<br>+${p.data} data</span>`;
      list.appendChild(row);
    }
    if (!focus.planets.length) {
      list.innerHTML = '<div class="planet"><span>No planets. A lonely star.</span></div>';
    }
  } else {
    list.innerHTML = '<div class="planet"><span>Planets unknown — scan on arrival.</span></div>';
  }

  el("scanBtn").disabled = s.phase !== "play" || !!s.travel || s.at.scanned;
  el("scanBtn").innerHTML = s.at.scanned ? "SYSTEM CHARTED" : "SCAN SYSTEM <kbd>S</kbd>";
  const jumpBtn = el("jumpBtn");
  jumpBtn.disabled = s.phase !== "play" || !!s.travel || !s.target;
  jumpBtn.innerHTML = s.target
    ? `JUMP TO ${s.target.name.toUpperCase()} <kbd>Enter</kbd>`
    : "PLOT A JUMP — CLICK A STAR";
}

function renderLog(s) {
  el("log").innerHTML = s.log
    .map((line) => `<div class="${line.cls}">${line.html}</div>`)
    .join("");
}

function showToast(s, text) {
  const toast = el("toast");
  toast.textContent = text;
  toast.classList.remove("show");
  void toast.offsetWidth;              // restart the CSS animation
  toast.classList.add("show");
}

function showOverlay(s, title, html) {
  const overlay = el("overlay");
  overlay.querySelector("h1").textContent = title;
  overlay.querySelector(".tag").innerHTML = html;
  overlay.querySelector("ul").style.display = "none";
  el("startBtn").textContent = "NEW SURVEY";
  overlay.classList.remove("hidden");
  if (s.phase === "won") sfxWin();
}

function startSurvey() {
  ensureAudio();
  if (state.phase !== "title") { restartSurvey(); return; }
  state.phase = "play";
  el("overlay").classList.add("hidden");
  logLine(state, "Undocked from <b>Beacon Anchorage</b>. Chart 12 worlds and come home.", "gold");
  logLine(state, "Click a star to plot a jump. Watch the fuel — the way back costs too.");
  syncHud(state); syncPanel(state);
}

function restartSurvey() {
  const seed = Math.floor(Math.random() * 1e9);
  state = newSurvey(seed);
  state.phase = "play";
  el("overlay").classList.add("hidden");
  el("overlay").querySelector("ul").style.display = "";
  logLine(state, "A fresh chart, a full tank. Undocked from <b>Beacon Anchorage</b>.", "gold");
  syncHud(state); syncPanel(state); renderLog(state);
}

// ---- staged scenes (?shot=1..4) so screenshots show the real game ----
function stageShot(n) {
  state = newSurvey(20261205);
  state.phase = "play";
  el("overlay").classList.add("hidden");
  const systems = state.galaxy.systems;
  const hop = (sys) => { state.at = sys; sys.visited = true;
    state.ship.x = sys.x; state.ship.y = sys.y; };
  const chart = (sys) => { sys.scanned = true; sys.visited = true;
    state.worlds += sys.planets.length;
    state.data += sys.planets.reduce((sum, p) => sum + p.data, 0); };

  // Walk a plausible route outward, charting as we go; the ship rests at
  // the last system, still unscanned, with 9 of 12 worlds in the log.
  const route = [systems[3], systems[7], systems[11], systems[5]];
  route.slice(0, 3).forEach(chart);
  hop(route[route.length - 1]);
  state.fuel = 58; state.hull = 82; state.jumps = 6; state.scans = 3;
  logLine(state, "Undocked from <b>Beacon Anchorage</b>. Chart 12 worlds and come home.", "gold");
  logLine(state, `Scan of <b>${route[1].name}</b>: 3 worlds charted, +19 data.`, "good");
  logLine(state, `<b>${route[2].name} II</b> hides a drifting fuel cache — +26 fuel.`, "gold");
  logLine(state, `Arrived at <b>${state.at.name}</b> — uncharted. Scan to chart its planets.`);

  if (n === 1) {           // cover: route plotted onward, log full of finds
    const onward = systems
      .filter((s) => s !== state.at && !s.scanned && inRange(state.at, s))
      .sort((a, b) => jumpCost(state.at, b) - jumpCost(state.at, a));
    state.target = onward[0];
  } else if (n === 2) {    // the scan moment, planets revealed
    chart(state.at);
    state.scanPulse = 0.3;
    logLine(state, `Scan of <b>${state.at.name}</b>: ${state.at.planets.length} worlds charted.`, "good");
    showToast(state, state.at.planets.length + " WORLDS CHARTED");
  } else if (n === 3) {    // a long, expensive leg home — route decision
    state.fuel = 34;
    const homeward = systems
      .filter((s) => s !== state.at && inRange(state.at, s))
      .sort((a, b) => Math.hypot(a.x - 128, a.y - 588) - Math.hypot(b.x - 128, b.y - 588));
    state.target = homeward[0];
    logLine(state, "Fuel is thin. The Beacon is a long way back — every hop counts.", "bad");
  } else if (n === 4) {    // home again, survey complete
    systems.slice(4, 7).forEach(chart);
    state.worlds = 14;
    state.data = 121;
    state.fuel = 23; state.hull = 74;
    hop(systems[0]);
    state.phase = "won";
    showOverlay(state, "SURVEY COMPLETE",
      `You charted <b>${state.worlds} worlds</b>, gathered <b>${state.data} data</b> ` +
      `in 11 jumps, and brought the ship home with <b>${state.fuel} fuel</b> ` +
      `and <b>${state.hull} hull</b> to spare.<br>` +
      `<b>Survey score: ${state.data * 10 + state.worlds * 50 + state.fuel + state.hull}</b>`);
  }
  syncHud(state); syncPanel(state); renderLog(state);
}

// ---- main loop: travel animation, scan ring, idle drift ----
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  if (state.travel) {
    const tr = state.travel;
    tr.t += dt / 1150;
    const t = Math.min(1, tr.t);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    state.ship.x = tr.from.x + (tr.to.x - tr.from.x) * ease;
    state.ship.y = tr.from.y + (tr.to.y - tr.from.y) * ease;
    state.ship.angle = Math.atan2(tr.to.y - tr.from.y, tr.to.x - tr.from.x);
    if (t >= 1) arrive(state);
  } else if (state.phase === "play") {
    // Gentle station-keeping bob beside the star.
    state.ship.x = state.at.x + 36;
    state.ship.y = state.at.y - 28 + Math.sin(now * 0.0016) * 3;
    state.ship.angle = -0.5 + Math.sin(now * 0.0009) * 0.14;
  }
  if (state.scanPulse > 0) {
    state.scanPulse += dt / 1400;
    if (state.scanPulse >= 1) state.scanPulse = 0;
  }
  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}

// Fit the 1280x720 stage into whatever window hosts it.
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  el("wrap").style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitStage);
fitStage();

const shotParam = new URLSearchParams(location.search).get("shot");
if (shotParam) stageShot(parseInt(shotParam, 10) || 1);
else { syncHud(state); syncPanel(state); }
bindInput(canvas, { start: startSurvey, restart: restartSurvey, getState: () => state });
requestAnimationFrame(frame);
