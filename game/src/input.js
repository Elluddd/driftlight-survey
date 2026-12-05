// input.js — mouse plotting and keyboard control for the survey ship.
"use strict";

function nearestSystem(state, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const sys of state.galaxy.systems) {
    const d = Math.hypot(sys.x - x, sys.y - y);
    if (d < bestD) { best = sys; bestD = d; }
  }
  return best;
}

// Bound once; handlers always read the live survey through hooks.getState(),
// so starting a new survey never stacks duplicate listeners.
function bindInput(canvas, hooks) {
  const pos = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (1280 / rect.width),
      y: (ev.clientY - rect.top) * (720 / rect.height),
    };
  };

  canvas.addEventListener("click", (ev) => {
    ensureAudio();
    const state = hooks.getState();
    if (state.phase !== "play") return;
    const { x, y } = pos(ev);
    const sys = nearestSystem(state, x, y, 42);
    if (!sys) return;
    if (sys === state.target) jumpToTarget(state);   // second click commits
    else plotTarget(state, sys);
  });

  canvas.addEventListener("mousemove", (ev) => {
    const state = hooks.getState();
    if (state.phase !== "play") return;
    const { x, y } = pos(ev);
    canvas.style.cursor = nearestSystem(state, x, y, 42) ? "pointer" : "crosshair";
  });

  document.addEventListener("keydown", (ev) => {
    const state = hooks.getState();
    const key = ev.key.toLowerCase();
    if (state.phase === "title" && (key === "enter" || key === " ")) {
      hooks.start(); return;
    }
    if (key === "r") { hooks.restart(); return; }
    if (state.phase !== "play") return;
    ensureAudio();
    if (key === "s") scanSystem(state);
    else if (key === "enter" || key === "j") jumpToTarget(state);
    else if (key.startsWith("arrow") || key === "tab") {
      ev.preventDefault();
      cycleTarget(state, key === "arrowleft" || key === "arrowup" ? -1 : 1);
    }
  });

  document.getElementById("scanBtn").addEventListener("click",
    () => { ensureAudio(); scanSystem(hooks.getState()); });
  document.getElementById("jumpBtn").addEventListener("click",
    () => { ensureAudio(); jumpToTarget(hooks.getState()); });
  document.getElementById("newBtn").addEventListener("click", () => hooks.restart());
  document.getElementById("startBtn").addEventListener("click", () => hooks.start());
}

// Arrow keys walk the target reticle through systems by bearing from the ship.
function cycleTarget(state, dir) {
  const from = state.at;
  const ordered = state.galaxy.systems
    .filter((s) => s !== from)
    .sort((a, b) => Math.atan2(a.y - from.y, a.x - from.x) -
                    Math.atan2(b.y - from.y, b.x - from.x));
  let idx = ordered.indexOf(state.target);
  idx = idx < 0 ? 0 : (idx + dir + ordered.length) % ordered.length;
  plotTarget(state, ordered[idx]);
}
