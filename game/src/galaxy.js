// galaxy.js — seeded star-map generation: systems, planets, names, hazards.
"use strict";

// Small deterministic RNG so a seed always charts the same galaxy.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SYLLABLES = ["ka", "ze", "tho", "mi", "ra", "vel", "on", "is", "ara", "nu",
  "sel", "or", "tha", "li", "um", "ek", "io", "va", "dris", "hal", "yn", "os",
  "bri", "tal", "une", "ax", "ora", "fen", "gol", "mir", "sa", "tu", "wen"];
const SUFFIXES = [" Prime", " Reach", " Hollow", " Verge", " Deep", " Shoal",
  " Drift", " Gate", " Fall", " Rest", "", "", ""];

const PLANET_KINDS = [
  { kind: "Ocean world",    color: "#3fa7ff", data: 6,  note: "seas without shores" },
  { kind: "Jungle world",   color: "#43d17c", data: 6,  note: "canopy to the horizon" },
  { kind: "Desert world",   color: "#ffb03a", data: 4,  note: "dunes in slow procession" },
  { kind: "Ice world",      color: "#bfe6ff", data: 4,  note: "a frozen, singing crust" },
  { kind: "Volcanic world", color: "#ff6a4e", data: 7,  note: "rivers of new stone" },
  { kind: "Crystal world",  color: "#c792ff", data: 9,  note: "forests of glass spires" },
  { kind: "Ringed giant",   color: "#ffd97a", data: 8,  note: "rings like a held breath" },
  { kind: "Barren rock",    color: "#9aa7bd", data: 2,  note: "quiet, and older than light" },
  { kind: "Ruined world",   color: "#ff8ac2", data: 12, note: "cities, long unlit" },
  { kind: "Garden world",   color: "#7ee787", data: 10, note: "air that smells of rain" },
];

const FINDS = [
  { find: "fuel cache",   text: "a drifting fuel cache",   apply: (s) => { s.fuel = Math.min(100, s.fuel + 26); return "+26 fuel"; } },
  { find: "repair drone", text: "a dormant repair drone",  apply: (s) => { s.hull = Math.min(100, s.hull + 30); return "+30 hull"; } },
  { find: "artifact",     text: "an artifact of the Driftlight", apply: (s) => { s.data += 18; return "+18 data"; } },
  { find: "data vault",   text: "a sealed data vault",     apply: (s) => { s.data += 12; return "+12 data"; } },
];

function systemName(rng, used) {
  for (let tries = 0; tries < 60; tries++) {
    const parts = 2 + Math.floor(rng() * 2);
    let name = "";
    for (let i = 0; i < parts; i++) name += SYLLABLES[Math.floor(rng() * SYLLABLES.length)];
    name = name[0].toUpperCase() + name.slice(1) + SUFFIXES[Math.floor(rng() * SUFFIXES.length)];
    if (!used.has(name)) { used.add(name); return name; }
  }
  return "Unnamed " + used.size;
}

// The map area left of the side panel.
const MAP = { x0: 46, y0: 86, x1: 934, y1: 672 };

function makeGalaxy(seed) {
  const rng = mulberry32(seed);
  const used = new Set(["Beacon Anchorage"]);
  const systems = [];

  // Home: the Beacon, lower-left, where every survey starts and must end.
  systems.push({
    id: 0, name: "Beacon Anchorage", x: 128, y: 588, home: true,
    depot: true, storm: false, scanned: true, visited: true,
    star: "#ffd97a", starR: 7, planets: [],
  });

  // Scatter the rest with a minimum separation so routes stay readable.
  let guard = 0;
  while (systems.length < 27 && guard++ < 4000) {
    const x = MAP.x0 + rng() * (MAP.x1 - MAP.x0);
    const y = MAP.y0 + rng() * (MAP.y1 - MAP.y0);
    if (systems.every((s) => Math.hypot(s.x - x, s.y - y) > 104)) {
      systems.push({
        id: systems.length, name: systemName(rng, used), x, y,
        home: false, depot: false, storm: false, scanned: false, visited: false,
        star: ["#cfe4ff", "#ffe9b0", "#ffc4a3", "#bfe6ff", "#ffffff"][Math.floor(rng() * 5)],
        starR: 3.4 + rng() * 3.4, planets: [],
      });
    }
  }

  // Two depots far from home, three ion storms on tempting shortcuts.
  const byDist = [...systems.slice(1)].sort(
    (a, b) => Math.hypot(b.x - 128, b.y - 588) - Math.hypot(a.x - 128, a.y - 588));
  byDist[0].depot = true;
  byDist[Math.floor(byDist.length / 3)].depot = true;
  const shuffled = [...systems.slice(1)].sort(() => rng() - 0.5);
  for (const s of shuffled) {
    if (systems.filter((t) => t.storm).length >= 3) break;
    if (!s.depot) s.storm = true;
  }

  // Planets: richer finds hide further from the Beacon.
  for (const sys of systems.slice(1)) {
    const dist = Math.hypot(sys.x - 128, sys.y - 588);
    const count = 1 + Math.floor(rng() * 3) + (rng() < 0.3 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const rich = dist > 430 && rng() < 0.42;
      const pool = rich ? PLANET_KINDS.slice(4) : PLANET_KINDS;
      const base = pool[Math.floor(rng() * pool.length)];
      const planet = {
        name: sys.name.split(" ")[0] + " " + ["I", "II", "III", "IV"][i],
        kind: base.kind, color: base.color, data: base.data, note: base.note,
        r: 7 + rng() * 8, ring: base.kind === "Ringed giant" || rng() < 0.12,
        find: null,
      };
      if (rng() < 0.34) planet.find = FINDS[Math.floor(rng() * FINDS.length)];
      sys.planets.push(planet);
    }
  }

  // Nebula blobs and a starfield, purely for the look of deep space.
  const nebulae = Array.from({ length: 7 }, () => ({
    x: rng() * 980, y: rng() * 720, r: 130 + rng() * 230,
    hue: [222, 262, 196, 318, 24][Math.floor(rng() * 5)],
  }));
  const stars = Array.from({ length: 340 }, () => ({
    x: rng() * 980, y: rng() * 720, r: 0.5 + rng() * 1.5,
    tw: rng() * Math.PI * 2,
  }));

  return { systems, nebulae, stars, seed };
}

// Fuel for a jump grows with distance; the drive caps a single jump's range.
const JUMP_RANGE = 330;
function jumpCost(a, b) {
  return Math.max(4, Math.round(Math.hypot(a.x - b.x, a.y - b.y) / 9));
}
function inRange(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= JUMP_RANGE;
}
