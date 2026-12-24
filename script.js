"use strict";

/* Launch Lab: a small, dependency-free projectile-motion explorable. */
const $ = id => document.getElementById(id);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const PLANETS = {
  earth: { name: "Earth", g: 9.81 },
  moon: { name: "Moon", g: 1.62 },
  mars: { name: "Mars", g: 3.71 },
  jupiter: { name: "Jupiter", g: 24.79 }
};
const DEFAULTS = { planet: "earth", angle: 42, speed: 42, mass: 5, air: 15 };
const state = { ...DEFAULTS };
const canvas = $("simCanvas");
const ctx = canvas.getContext("2d");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let flight = null;
let animation = { running: false, paused: false, startAt: 0, elapsed: 0, durationScale: 1.55, raf: 0 };
let mission = { target: 0, tolerance: 8 };
let counts = { launches: 0, hits: 0, best: null };

function readControls() {
  state.planet = $("planetSel").value;
  state.angle = Number($("angleSlider").value);
  state.speed = Number($("speedSlider").value);
  state.mass = Number($("massSlider").value);
  state.air = Number($("airSlider").value);
}

function gravity() { return PLANETS[state.planet].g; }
function idealRange() {
  const radians = state.angle * Math.PI / 180;
  return (state.speed * state.speed * Math.sin(2 * radians)) / gravity();
}

/* Numerical integration with a small fixed time step. Drag is quadratic in speed. */
function calculateFlight() {
  const dt = 0.01;
  const angle = state.angle * Math.PI / 180;
  let x = 0, y = 0;
  let vx = state.speed * Math.cos(angle);
  let vy = state.speed * Math.sin(angle);
  let t = 0, maxY = 0;
  const points = [{ t, x, y, vx, vy }];
  const dragBeta = (state.air / 100) * 0.00085 * (5 / state.mass);
  let previous = { t, x, y, vx, vy };

  while (t < 60 && points.length < 12000) {
    previous = { t, x, y, vx, vy };
    const speedNow = Math.hypot(vx, vy);
    const dragAX = -dragBeta * speedNow * vx;
    const dragAY = -dragBeta * speedNow * vy;
    const ax = dragAX;
    const ay = -gravity() + dragAY;
    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;
    t += dt;
    maxY = Math.max(maxY, y);

    if (y < 0) {
      const fraction = previous.y / (previous.y - y);
      const landT = previous.t + (t - previous.t) * fraction;
      const landX = previous.x + (x - previous.x) * fraction;
      const landVX = previous.vx + (vx - previous.vx) * fraction;
      const landVY = previous.vy + (vy - previous.vy) * fraction;
      points.push({ t: landT, x: landX, y: 0, vx: landVX, vy: landVY });
      return { points, range: landX, time: landT, maxHeight: maxY, landingSpeed: Math.hypot(landVX, landVY), peakTime: points.reduce((best, p) => p.y > best.y ? p : best, points[0]).t };
    }
    points.push({ t, x, y, vx, vy });
  }
  return { points, range: x, time: t, maxHeight: maxY, landingSpeed: Math.hypot(vx, vy), peakTime: t / 2 };
}

function updateOutputs() {
  $("angleOut").textContent = `${state.angle}°`;
  $("speedOut").textContent = `${state.speed} m/s`;
  $("massOut").textContent = `${state.mass} kg`;
  $("airOut").textContent = `${state.air}%`;
  $("liveWorld").textContent = PLANETS[state.planet].name;
  $("liveGravity").textContent = `${gravity().toFixed(2)} m/s²`;
  $("idealRange").textContent = `${idealRange().toFixed(1)} m`;

  flight = calculateFlight();
  $("rangeVal").textContent = flight.range.toFixed(1);
  $("timeVal").textContent = flight.time.toFixed(2);
  $("heightVal").textContent = flight.maxHeight.toFixed(1);
  $("landingVal").textContent = flight.landingSpeed.toFixed(1);
  drawScene(flight.time);
}

function formatTarget() {
  $("targetRange").textContent = mission.target.toFixed(0);
  $("targetTitle").textContent = `Land around ${mission.target.toFixed(0)} metres`;
  $("targetText").textContent = `Touch down between ${(mission.target - mission.tolerance).toFixed(0)} m and ${(mission.target + mission.tolerance).toFixed(0)} m from the launch point.`;
}

function makeMission() {
  stopAnimation();
  const max = (state.speed * state.speed) / gravity();
  const ratio = 0.56 + Math.random() * 0.28;
  mission.target = Math.max(12, max * ratio);
  formatTarget();
  $("missionFeedback").textContent = "A landing counts when the probe touches down within the marked zone.";
  $("status").textContent = "New target set. Adjust your controls and take your shot.";
  updateOutputs();
}

function resizeCanvas() {
  const cssWidth = Math.max(320, canvas.clientWidth || 960);
  const cssHeight = cssWidth * (510 / 960);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawScene(animation.running || animation.paused ? animation.elapsed : flight?.time || 0);
}

function sceneMetrics() {
  const w = canvas.clientWidth || 960;
  const h = w * (510 / 960);
  const maxX = Math.max(100, flight ? flight.range * 1.13 : 220, mission.target + mission.tolerance + 20);
  const maxY = Math.max(35, flight ? flight.maxHeight * 1.24 : 75);
  const left = 54, right = w - 24, top = 28, ground = h - 48;
  return {
    w, h, left, right, top, ground, maxX, maxY,
    px: x => left + (x / maxX) * (right - left),
    py: y => ground - (y / maxY) * (ground - top)
  };
}

function drawScene(currentTime = 0) {
  if (!ctx || !flight) return;
  const m = sceneMetrics();
  const { w, h, left, right, top, ground, px, py, maxX, maxY } = m;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#14232c";
  ctx.fillRect(0, 0, w, h);

  // Soft atmospheric glow and grid.
  const glow = ctx.createRadialGradient(w * .42, h * .35, 5, w * .42, h * .35, w * .7);
  glow.addColorStop(0, "rgba(107,216,194,.075)");
  glow.addColorStop(1, "rgba(107,216,194,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.font = "11px system-ui, sans-serif";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = top + (ground - top) * i / 5;
    ctx.strokeStyle = "rgba(185,205,212,.09)";
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    const label = (maxY * (1 - i / 5)).toFixed(0);
    ctx.fillStyle = "#72858e";
    ctx.textAlign = "right";
    ctx.fillText(label, left - 10, y + 4);
  }
  const step = maxX > 650 ? 100 : maxX > 300 ? 50 : 25;
  for (let x = 0; x <= maxX; x += step) {
    const xx = px(x);
    ctx.strokeStyle = "rgba(185,205,212,.065)";
    ctx.beginPath(); ctx.moveTo(xx, top); ctx.lineTo(xx, ground); ctx.stroke();
    ctx.fillStyle = "#72858e";
    ctx.textAlign = "center";
    ctx.fillText(`${x}`, xx, ground + 19);
  }
  ctx.fillStyle = "#72858e";
  ctx.textAlign = "left";
  ctx.fillText("HEIGHT (m)", left, 15);
  ctx.textAlign = "right";
  ctx.fillText("DISTANCE (m)", right, h - 8);

  // Ground plane.
  ctx.fillStyle = "#243841";
  ctx.fillRect(0, ground, w, h - ground);
  ctx.strokeStyle = "#6bd8c2";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(w, ground); ctx.stroke();

  // Target zone.
  const zoneLeft = px(Math.max(0, mission.target - mission.tolerance));
  const zoneRight = px(mission.target + mission.tolerance);
  ctx.fillStyle = "rgba(185,243,107,.12)";
  ctx.fillRect(zoneLeft, ground - 17, Math.max(3, zoneRight - zoneLeft), 17);
  ctx.strokeStyle = "rgba(185,243,107,.8)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(zoneLeft, ground - 19); ctx.lineTo(zoneLeft, ground + 1); ctx.moveTo(zoneRight, ground - 19); ctx.lineTo(zoneRight, ground + 1); ctx.stroke();
  const targetX = px(mission.target);
  ctx.fillStyle = "#b9f36b";
  ctx.fillRect(targetX - 2, ground - 28, 4, 28);
  ctx.beginPath(); ctx.moveTo(targetX + 2, ground - 27); ctx.lineTo(targetX + 22, ground - 21); ctx.lineTo(targetX + 2, ground - 15); ctx.closePath(); ctx.fill();
  ctx.font = "bold 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TARGET", targetX, ground - 36);

  // Launcher.
  const launchX = px(0);
  const launchY = ground;
  ctx.fillStyle = "#82939b";
  ctx.fillRect(launchX - 18, launchY - 13, 36, 13);
  ctx.save();
  ctx.translate(launchX, launchY - 13);
  ctx.rotate(-state.angle * Math.PI / 180);
  ctx.fillStyle = "#ffb36b";
  ctx.fillRect(-4, -27, 8, 34);
  ctx.restore();
  ctx.fillStyle = "#ffb36b";
  ctx.beginPath(); ctx.arc(launchX, launchY - 13, 5, 0, Math.PI * 2); ctx.fill();

  // Predicted trajectory.
  ctx.save();
  ctx.strokeStyle = "#6bd8c2";
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  flight.points.forEach((p, i) => {
    const xx = px(p.x), yy = py(Math.max(0, p.y));
    if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
  });
  ctx.stroke();
  ctx.restore();

  // Progress path and probe position.
  const time = clamp(currentTime, 0, flight.time);
  const current = pointAtTime(time);
  if (current) {
    ctx.strokeStyle = "rgba(255,179,107,.75)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < flight.points.length; i++) {
      const p = flight.points[i];
      if (p.t > time) break;
      if (i === 0) ctx.moveTo(px(p.x), py(Math.max(0, p.y)));
      else ctx.lineTo(px(p.x), py(Math.max(0, p.y)));
    }
    ctx.stroke();
    const bx = px(current.x), by = py(Math.max(0, current.y));
    ctx.shadowColor = "rgba(255,179,107,.7)"; ctx.shadowBlur = 18;
    ctx.fillStyle = "#ffb36b";
    ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fff0d9"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.stroke();
  }

  // Small visual cue that gravity always points down.
  ctx.strokeStyle = "rgba(255,179,107,.65)";
  ctx.fillStyle = "#ffb36b";
  ctx.lineWidth = 1.5;
  const gx = right - 25, gy = top + 15;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + 24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx - 4, gy + 18); ctx.lineTo(gx, gy + 24); ctx.lineTo(gx + 4, gy + 18); ctx.stroke();
  ctx.font = "10px system-ui, sans-serif"; ctx.textAlign = "right";
  ctx.fillText("g", gx - 7, gy + 14);
}

function pointAtTime(time) {
  if (!flight?.points?.length) return null;
  const pts = flight.points;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (pts[mid].t < time) lo = mid + 1; else hi = mid;
  }
  const b = pts[lo], a = pts[Math.max(0, lo - 1)];
  if (a === b || b.t === a.t) return b;
  const f = clamp((time - a.t) / (b.t - a.t), 0, 1);
  return { t: time, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, vx: a.vx + (b.vx - a.vx) * f, vy: a.vy + (b.vy - a.vy) * f };
}

function setRunState(label) { $("runState").textContent = label; }
function stopAnimation() {
  if (animation.raf) cancelAnimationFrame(animation.raf);
  animation.running = false;
  animation.paused = false;
  animation.elapsed = 0;
  animation.raf = 0;
  $("pauseBtn").disabled = true;
  $("pauseBtn").textContent = "Pause";
  setRunState("READY");
}

function finishFlight() {
  animation.running = false;
  animation.paused = false;
  animation.raf = 0;
  $("pauseBtn").disabled = true;
  $("pauseBtn").textContent = "Pause";
  setRunState("LANDED");
  drawScene(flight.time);
  const error = Math.abs(flight.range - mission.target);
  const success = error <= mission.tolerance;
  if (success) {
    counts.hits++;
    const accuracy = error.toFixed(1);
    if (counts.best === null || error < counts.best) counts.best = error;
    $("missionFeedback").textContent = `Mission complete. You landed ${accuracy} m from the target centre.`;
    $("status").textContent = `Nice landing. You were ${accuracy} m from the centre of the pad.`;
  } else {
    const direction = flight.range < mission.target ? "short" : "long";
    $("missionFeedback").textContent = `The probe landed ${error.toFixed(1)} m from the centre. Try changing the angle or speed.`;
    $("status").textContent = `Missed by ${error.toFixed(1)} m (${direction}). Change one setting and try again.`;
  }
  updateScoreboard();
  $("canvasHint").textContent = success ? "Mission complete — target reached." : "Flight complete — adjust and try again.";
}

function animateFrame(now) {
  if (!animation.running) return;
  animation.elapsed = ((now - animation.startAt) / 1000) * animation.durationScale;
  const t = Math.min(flight.time, animation.elapsed);
  drawScene(t);
  if (t >= flight.time) finishFlight();
  else animation.raf = requestAnimationFrame(animateFrame);
}

function launch() {
  stopAnimation();
  readControls();
  flight = calculateFlight();
  counts.launches++;
  updateScoreboard();
  animation.running = true;
  animation.startAt = performance.now();
  animation.elapsed = 0;
  $("pauseBtn").disabled = false;
  $("canvasHint").textContent = "Probe in flight…";
  setRunState("IN FLIGHT");
  $("status").textContent = "Watch the probe. The landing result will appear when it touches down.";
  if (prefersReducedMotion) {
    drawScene(flight.time);
    animation.elapsed = flight.time;
    finishFlight();
    return;
  }
  animation.raf = requestAnimationFrame(animateFrame);
}

function togglePause() {
  if (animation.running) {
    animation.elapsed = Math.min(flight.time, ((performance.now() - animation.startAt) / 1000) * animation.durationScale);
    animation.running = false;
    animation.paused = true;
    if (animation.raf) cancelAnimationFrame(animation.raf);
    animation.raf = 0;
    $("pauseBtn").textContent = "Resume";
    setRunState("PAUSED");
    drawScene(animation.elapsed);
  } else if (animation.paused) {
    animation.running = true;
    animation.paused = false;
    animation.startAt = performance.now() - (animation.elapsed / animation.durationScale) * 1000;
    $("pauseBtn").textContent = "Pause";
    setRunState("IN FLIGHT");
    animation.raf = requestAnimationFrame(animateFrame);
  }
}

function updateScoreboard() {
  $("launchCount").textContent = counts.launches;
  $("hitCount").textContent = counts.hits;
  $("bestScore").textContent = counts.best === null ? "—" : `${counts.best.toFixed(1)} m`;
  try {
    localStorage.setItem("launch-lab-score", JSON.stringify(counts));
  } catch (err) { /* Storage may be disabled; the game still works. */ }
}

function restoreScoreboard() {
  try {
    const saved = JSON.parse(localStorage.getItem("launch-lab-score") || "null");
    if (saved && Number.isFinite(saved.launches) && Number.isFinite(saved.hits)) {
      counts.launches = Math.max(0, saved.launches);
      counts.hits = Math.max(0, saved.hits);
      counts.best = Number.isFinite(saved.best) ? saved.best : null;
    }
  } catch (err) { /* Ignore missing or invalid saved scores. */ }
  updateScoreboard();
}

function settingsChanged() {
  stopAnimation();
  readControls();
  updateOutputs();
  $("canvasHint").textContent = "Predicted path updated. Ready to launch.";
  $("status").textContent = "Settings updated. Make a new prediction before launching.";
}

function syncControls() {
  $("planetSel").value = state.planet;
  $("angleSlider").value = state.angle;
  $("speedSlider").value = state.speed;
  $("massSlider").value = state.mass;
  $("airSlider").value = state.air;
}

function resetSettings() {
  Object.assign(state, DEFAULTS);
  syncControls();
  stopAnimation();
  updateOutputs();
  $("status").textContent = "Settings reset. Your current mission target has not changed.";
  $("canvasHint").textContent = "Default settings restored.";
}

function runExperiment(kind) {
  stopAnimation();
  if (kind === "moon") {
    state.planet = "moon";
    $("experimentNote").textContent = "Moon gravity loaded. Keep the angle and speed the same as Earth, then compare the predicted range and flight time.";
  } else if (kind === "vacuum") {
    state.planet = "earth";
    state.air = 0;
    state.mass = 1;
    $("experimentNote").textContent = "Air resistance is off and the probe is light. Change its mass to 20 kg and notice that the ideal path does not change.";
  } else if (kind === "drag") {
    state.planet = "earth";
    state.air = 85;
    state.mass = 2;
    $("experimentNote").textContent = "Strong drag loaded. First launch with a 2 kg probe, then change the mass to 20 kg. The heavier probe should lose less speed to this simplified drag model.";
  }
  syncControls();
  readControls();
  updateOutputs();
  $("status").textContent = "Experiment conditions loaded. Launch to observe the result.";
  $("canvasHint").textContent = "Experiment ready — press Launch probe.";
  $("lab").scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
}

// Controls
["planetSel", "angleSlider", "speedSlider", "massSlider", "airSlider"].forEach(id => {
  $(id).addEventListener(id === "planetSel" ? "change" : "input", settingsChanged);
});
$("launchBtn").addEventListener("click", launch);
$("pauseBtn").addEventListener("click", togglePause);
$("resetBtn").addEventListener("click", resetSettings);
$("newMissionBtn").addEventListener("click", makeMission);
document.querySelectorAll("[data-experiment]").forEach(button => {
  button.addEventListener("click", () => runExperiment(button.dataset.experiment));
});
window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", event => {
  const tag = event.target?.tagName?.toLowerCase();
  if (event.code === "Space" && !["input", "select", "textarea", "button"].includes(tag)) {
    event.preventDefault();
    if (!animation.running) launch();
  }
});

// Start-up
restoreScoreboard();
readControls();
mission.target = Math.max(25, (state.speed * state.speed / gravity()) * 0.68);
formatTarget();
updateOutputs();
resizeCanvas();
