// state.js — the survey itself: ship, fuel, discoveries, log, win and loss.
"use strict";

const GOAL_WORLDS = 12;

function newSurvey(seed) {
  const galaxy = makeGalaxy(seed);
  return {
    galaxy,
    at: galaxy.systems[0],       // where the ship is docked
    target: null,                // plotted destination
    ship: { x: galaxy.systems[0].x, y: galaxy.systems[0].y, angle: -0.6 },
    travel: null,                // { from, to, t } while a jump animates
    scanPulse: 0,                // 0..1 while a scan ring expands
    fuel: 100, hull: 100, data: 0,
    worlds: 0, jumps: 0, scans: 0,
    phase: "title",              // title | play | won | lost
    log: [],
    toast: "",
  };
}

function logLine(state, html, cls) {
  state.log.unshift({ html, cls: cls || "" });
  if (state.log.length > 60) state.log.pop();
  renderLog(state);
}

function cheapestJump(state) {
  let best = Infinity;
  for (const s of state.galaxy.systems) {
    if (s !== state.at && inRange(state.at, s)) best = Math.min(best, jumpCost(state.at, s));
  }
  return best;
}

// Stranded: cannot afford any jump and no depot here to trade at.
function checkStranded(state) {
  if (state.phase !== "play" || state.travel) return;
  if (state.at.home) return finishSurvey(state);
  if (!state.at.depot && state.fuel < cheapestJump(state)) {
    state.phase = "lost";
    logLine(state, "The tanks run dry. The Driftlight keeps this survey.", "bad");
    showOverlay(state, "ADRIFT",
      `You charted <b>${state.worlds} worlds</b> and gathered <b>${state.data} data</b> ` +
      `in ${state.jumps} jumps — then the fuel gave out, far from any depot.`);
  }
}

function finishSurvey(state) {
  if (state.phase !== "play") return;
  if (state.worlds >= GOAL_WORLDS) {
    state.phase = "won";
    const score = state.data * 10 + state.worlds * 50 + state.fuel + state.hull;
    logLine(state, "Home again, charts full. The Beacon salutes you.", "gold");
    showOverlay(state, "SURVEY COMPLETE",
      `You charted <b>${state.worlds} worlds</b>, gathered <b>${state.data} data</b> ` +
      `in ${state.jumps} jumps, and brought the ship home with ` +
      `<b>${state.fuel} fuel</b> and <b>${state.hull} hull</b> to spare.<br>` +
      `<b>Survey score: ${score}</b>`);
  } else {
    logLine(state, `The Beacon again — but only ${state.worlds} of ${GOAL_WORLDS} worlds charted. ` +
      `Refuel and head back out.`, "gold");
    state.fuel = 100; state.hull = 100;
    syncHud(state);
  }
}

function plotTarget(state, sys) {
  if (state.phase !== "play" || state.travel || sys === state.at) return;
  state.target = sys;
  sfxBlip();
  syncPanel(state);
}

function jumpToTarget(state) {
  const to = state.target;
  if (state.phase !== "play" || state.travel || !to) return;
  if (!inRange(state.at, to)) {
    logLine(state, `<b>${to.name}</b> is beyond drive range. Hop through nearer stars.`, "bad");
    sfxDeny();
    return;
  }
  const cost = jumpCost(state.at, to);
  if (cost > state.fuel) {
    logLine(state, `Not enough fuel for <b>${to.name}</b> — needs ${cost}, tanks hold ${state.fuel}.`, "bad");
    sfxDeny();
    return;
  }
  state.fuel -= cost;
  state.jumps++;
  state.travel = { from: state.at, to, t: 0 };
  state.target = null;
  sfxThrust();
  syncHud(state); syncPanel(state);
}

function arrive(state) {
  const sys = state.travel.to;
  state.at = sys;
  state.travel = null;
  state.ship.x = sys.x; state.ship.y = sys.y;
  const first = !sys.visited;
  sys.visited = true;
  if (sys.home) {
    logLine(state, "Docked at <b>Beacon Anchorage</b>.", "gold");
    finishSurvey(state);
  } else if (sys.depot) {
    logLine(state, `Docked at the <b>${sys.name}</b> depot. Trading data for fuel and repairs.`, "good");
    tradeAtDepot(state);
  } else {
    logLine(state, `Arrived at <b>${sys.name}</b>${first ? " — uncharted" : ""}.` +
      (sys.scanned ? "" : " Scan to chart its planets."));
  }
  if (sys.storm) {
    const dmg = 14 + Math.floor(Math.random() * 12);
    state.hull = Math.max(0, state.hull - dmg);
    logLine(state, `Ion storm over <b>${sys.name}</b> tears the hull for ${dmg}.`, "bad");
    sfxStorm();
    if (state.hull <= 0) {
      state.phase = "lost";
      showOverlay(state, "HULL BREACH",
        `The storm over <b>${sys.name}</b> was one too many. ` +
        `You charted <b>${state.worlds} worlds</b> and gathered <b>${state.data} data</b>.`);
    }
  }
  syncHud(state); syncPanel(state);
  checkStranded(state);
}

function tradeAtDepot(state) {
  // Depots convert data into the two things that keep a survey alive.
  while (state.data >= 8 && state.fuel < 100) {
    state.data -= 8; state.fuel = Math.min(100, state.fuel + 22);
  }
  while (state.data >= 8 && state.hull < 100) {
    state.data -= 8; state.hull = Math.min(100, state.hull + 26);
  }
  logLine(state, `Depot trade done: fuel ${state.fuel}, hull ${state.hull}, data ${state.data} left.`, "good");
}

function scanSystem(state) {
  const sys = state.at;
  if (state.phase !== "play" || state.travel) return;
  if (sys.scanned) {
    logLine(state, `<b>${sys.name}</b> is already charted.`);
    sfxDeny();
    return;
  }
  sys.scanned = true;
  state.scans++;
  state.scanPulse = 0.0001;
  sfxScan();
  let gained = 0;
  const finds = [];
  for (const p of sys.planets) {
    gained += p.data;
    state.worlds++;
    if (p.find) finds.push(p);
  }
  state.data += gained;
  logLine(state, `Scan of <b>${sys.name}</b>: ${sys.planets.length} world` +
    `${sys.planets.length > 1 ? "s" : ""} charted, +${gained} data.`, "good");
  for (const p of finds) {
    const effect = p.find.apply(state);
    logLine(state, `<b>${p.name}</b> hides ${p.find.text} — ${effect}.`, "gold");
    showToast(state, p.find.find.toUpperCase() + "  ·  " + effect);
  }
  if (!finds.length && sys.planets.length) {
    showToast(state, sys.planets.length + " WORLDS CHARTED");
  }
  if (state.worlds >= GOAL_WORLDS) {
    logLine(state, `${GOAL_WORLDS} worlds charted. Now bring her home to the Beacon.`, "gold");
    showToast(state, "CHART COMPLETE — RETURN TO THE BEACON");
  }
  syncHud(state); syncPanel(state);
  checkStranded(state);
}
