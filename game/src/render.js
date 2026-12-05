// render.js — draws the star map: nebulae, routes, worlds, ship, scan ring.
"use strict";

function drawScene(ctx, state, time) {
  const g = state.galaxy;
  // Deep-space backdrop.
  const bg = ctx.createRadialGradient(430, 330, 80, 490, 360, 860);
  bg.addColorStop(0, "#0d1638"); bg.addColorStop(0.55, "#070d26"); bg.addColorStop(1, "#03050f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 980, 720);

  for (const n of g.nebulae) {
    const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    grad.addColorStop(0, `hsla(${n.hue}, 85%, 62%, 0.20)`);
    grad.addColorStop(1, `hsla(${n.hue}, 85%, 62%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 7); ctx.fill();
  }
  for (const s of g.stars) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.0011 + s.tw));
    ctx.fillStyle = `rgba(220,235,255,${0.75 * tw})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  }

  drawRoutes(ctx, state);
  for (const sys of g.systems) drawSystem(ctx, state, sys, time);
  if (state.scanPulse > 0) drawScanPulse(ctx, state);
  drawShip(ctx, state, time);
}

function drawRoutes(ctx, state) {
  const from = state.at;
  // Faint reachable web from the ship's current system.
  ctx.lineWidth = 1;
  for (const sys of state.galaxy.systems) {
    if (sys === from || !inRange(from, sys)) continue;
    ctx.strokeStyle = "rgba(110,150,230,0.16)";
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(sys.x, sys.y); ctx.stroke();
  }
  // The plotted route: dashed, with its fuel cost riding the midpoint.
  const to = state.target;
  if (to && !state.travel) {
    const ok = inRange(from, to) && jumpCost(from, to) <= state.fuel;
    ctx.strokeStyle = ok ? "#ffd97a" : "#ff6a5a";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -performance.now() * 0.03;
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    ctx.setLineDash([]);
    const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
    const label = inRange(from, to) ? `−${jumpCost(from, to)} fuel` : "out of range";
    ctx.font = "800 15px 'Segoe UI', sans-serif";
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = "rgba(6,10,28,0.88)";
    roundRect(ctx, mx - w / 2, my - 15, w, 28, 8); ctx.fill();
    ctx.strokeStyle = ok ? "#ffd97a" : "#ff6a5a"; ctx.lineWidth = 1.2;
    roundRect(ctx, mx - w / 2, my - 15, w, 28, 8); ctx.stroke();
    ctx.fillStyle = ok ? "#ffe9b0" : "#ffb0a3";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, mx, my + 1);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSystem(ctx, state, sys, time) {
  const isTarget = state.target === sys;
  const isHere = state.at === sys && !state.travel;

  // Charted planets orbit their star, small and bright.
  if (sys.scanned && sys.planets.length) {
    sys.planets.forEach((p, i) => {
      const orbit = 17 + i * 9;
      const ang = time * 0.00022 * (1 + i * 0.35) + i * 2.2 + sys.id;
      const px = sys.x + Math.cos(ang) * orbit;
      const py = sys.y + Math.sin(ang) * orbit * 0.62;
      ctx.strokeStyle = "rgba(140,180,255,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(sys.x, sys.y, orbit, orbit * 0.62, 0, 0, 7); ctx.stroke();
      drawPlanetBall(ctx, px, py, Math.max(3.2, p.r * 0.42), p.color, p.ring);
    });
  }

  // Star glow + core.
  const glow = ctx.createRadialGradient(sys.x, sys.y, 0, sys.x, sys.y, sys.starR * 5.2);
  glow.addColorStop(0, sys.star + "cc"); glow.addColorStop(1, sys.star + "00");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sys.x, sys.y, sys.starR * 5.2, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(sys.x, sys.y, sys.starR * 0.62, 0, 7); ctx.fill();
  ctx.fillStyle = sys.star;
  ctx.beginPath(); ctx.arc(sys.x, sys.y, sys.starR, 0, 7);
  ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;

  // Markers: home beacon, depot ring, storm swirl, target reticle.
  if (sys.home) {
    ctx.strokeStyle = "#ffd97a"; ctx.lineWidth = 2;
    const pulse = 15 + Math.sin(time * 0.004) * 2.5;
    ctx.beginPath(); ctx.arc(sys.x, sys.y, pulse, 0, 7); ctx.stroke();
    ctx.font = "800 11px 'Segoe UI', sans-serif"; ctx.fillStyle = "#ffd97a";
    ctx.textAlign = "center";
    ctx.fillText("★ BEACON", sys.x, sys.y + 30);
  }
  if (sys.depot && !sys.home) {
    ctx.strokeStyle = "#37d99a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sys.x, sys.y, 13, 0, 7); ctx.stroke();
    ctx.font = "800 11px 'Segoe UI', sans-serif"; ctx.fillStyle = "#37d99a";
    ctx.textAlign = "center";
    ctx.fillText("⛽ DEPOT", sys.x, sys.y + 27);
  }
  if (sys.storm) {
    ctx.strokeStyle = "rgba(255,106,78,0.85)"; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const a0 = time * 0.0022 + k * 2.1;
      ctx.beginPath(); ctx.arc(sys.x, sys.y, 12 + k * 3.5, a0, a0 + 2.4); ctx.stroke();
    }
    ctx.font = "800 11px 'Segoe UI', sans-serif"; ctx.fillStyle = "#ff9a7a";
    ctx.textAlign = "center";
    ctx.fillText("⚡ STORM", sys.x, sys.y + 30);
  }
  if (isTarget) {
    ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = 2;
    const r = 19 + Math.sin(time * 0.006) * 2;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(sys.x + Math.cos(a) * r, sys.y + Math.sin(a) * r);
      ctx.lineTo(sys.x + Math.cos(a) * (r + 8), sys.y + Math.sin(a) * (r + 8));
      ctx.stroke();
    }
  }
  if (isHere) {
    ctx.strokeStyle = "rgba(159,216,255,0.8)"; ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(sys.x, sys.y, 24, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name label: bright once visited or targeted, dim while unknown.
  ctx.font = `${sys.visited || isTarget ? "700" : "400"} 12.5px 'Segoe UI', sans-serif`;
  ctx.fillStyle = isTarget ? "#ffe9b0" : sys.visited ? "#d7e5ff" : "rgba(150,170,215,0.75)";
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  ctx.fillText(sys.scanned || sys.visited ? sys.name : sys.name + " ?", sys.x, sys.y - 15);
}

function drawPlanetBall(ctx, x, y, r, color, ring) {
  if (ring) {
    ctx.strokeStyle = "rgba(255,233,176,0.75)"; ctx.lineWidth = Math.max(1.4, r * 0.28);
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.75, r * 0.55, -0.35, 0, 7); ctx.stroke();
  }
  const grad = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.15, x, y, r * 1.15);
  grad.addColorStop(0, "#ffffff"); grad.addColorStop(0.35, color); grad.addColorStop(1, "#101a3d");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}

function drawScanPulse(ctx, state) {
  const p = state.scanPulse;
  const sys = state.at;
  for (let k = 0; k < 3; k++) {
    const r = (p - k * 0.16) * 150;
    if (r <= 0) continue;
    ctx.strokeStyle = `rgba(120,210,255,${0.75 * (1 - p)})`;
    ctx.lineWidth = 2.6 - k * 0.7;
    ctx.beginPath(); ctx.arc(sys.x, sys.y, r, 0, 7); ctx.stroke();
  }
}

function drawShip(ctx, state, time) {
  const ship = state.ship;
  const thrusting = !!state.travel;
  // Soft halo so the ship reads at a glance against the starfield.
  const halo = ctx.createRadialGradient(ship.x, ship.y, 0, ship.x, ship.y, 34);
  halo.addColorStop(0, "rgba(140,200,255,0.35)");
  halo.addColorStop(1, "rgba(140,200,255,0)");
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(ship.x, ship.y, 34, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.45, 1.45);
  if (thrusting) {
    // Engine flame + drifting exhaust sparks.
    const flick = 16 + Math.sin(time * 0.09) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flick - 16, 0);
    flame.addColorStop(0, "rgba(255,240,200,0.95)");
    flame.addColorStop(0.4, "rgba(255,176,58,0.8)");
    flame.addColorStop(1, "rgba(255,106,78,0)");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-9, -4.5); ctx.lineTo(-10 - flick - 16, 0); ctx.lineTo(-9, 4.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,217,122,0.8)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(-16 - Math.random() * 30, (Math.random() - 0.5) * 10, 1.4, 0, 7);
      ctx.fill();
    }
  }
  // Hull: a swept survey dart with a glass canopy and gold trim.
  const hull = ctx.createLinearGradient(0, -11, 0, 11);
  hull.addColorStop(0, "#f4f8ff"); hull.addColorStop(0.5, "#a9c6f2"); hull.addColorStop(1, "#5d7fb8");
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(19, 0); ctx.lineTo(2, -6); ctx.lineTo(-8, -14); ctx.lineTo(-11, -5);
  ctx.lineTo(-11, 5); ctx.lineTo(-8, 14); ctx.lineTo(2, 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#ffd97a"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#12325e";
  ctx.beginPath(); ctx.ellipse(6, 0, 6.5, 3.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(190,230,255,0.9)";
  ctx.beginPath(); ctx.ellipse(8, -1.2, 3.4, 1.7, -0.3, 0, 7); ctx.fill();
  // Blinking nav light.
  if (Math.sin(time * 0.008) > 0.2) {
    ctx.fillStyle = "#ff5a6a";
    ctx.beginPath(); ctx.arc(-9, -12, 2.2, 0, 7); ctx.fill();
  }
  ctx.restore();
}
