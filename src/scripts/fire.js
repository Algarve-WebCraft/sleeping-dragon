"use strict";

import { isLite } from "./effects.js";

const particles = [];
const waves = [];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const smallScreen = window.matchMedia("(width <= 56.25rem)");
const flameColours = ["255 246 214", "255 212 110", "255 150 60", "232 80 31", "150 28 18"];
const sprites = [];
let canvas;
let context;
let ratio = 1;
let running = false;
let last = 0;
let listening = false;
let mode = { fixed: false, paper: false };
const paperSprites = [2, 3, 3, 4];

function makeSprite(colour, soft) {
  const size = 64;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const paint = sprite.getContext("2d");
  const gradient = paint.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgb(${colour} / 1)`);
  gradient.addColorStop(soft, `rgb(${colour} / 0.55)`);
  gradient.addColorStop(1, `rgb(${colour} / 0)`);
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, size, size);
  return sprite;
}

function makeSkull() {
  const size = 64;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = size;
  const paint = sprite.getContext("2d");
  const aura = paint.createRadialGradient(32, 32, 0, 32, 32, 32);
  aura.addColorStop(0, "rgb(140 190 90 / 0.5)");
  aura.addColorStop(1, "rgb(140 190 90 / 0)");
  paint.fillStyle = aura;
  paint.fillRect(0, 0, size, size);
  paint.fillStyle = "#e6dcc0";
  paint.strokeStyle = "#1a0a08";
  paint.lineWidth = 2;
  paint.beginPath();
  paint.arc(32, 27, 15, Math.PI * 0.85, Math.PI * 2.15);
  paint.lineTo(41, 46);
  paint.lineTo(23, 46);
  paint.closePath();
  paint.fill();
  paint.stroke();
  paint.fillStyle = "#1a0a08";
  [25, 39].forEach((x) => {
    paint.beginPath();
    paint.ellipse(x, 29, 4.5, 5, 0, 0, Math.PI * 2);
    paint.fill();
  });
  paint.beginPath();
  paint.moveTo(32, 33);
  paint.lineTo(29.5, 38);
  paint.lineTo(34.5, 38);
  paint.closePath();
  paint.fill();
  [28, 32, 36].forEach((x) => paint.fillRect(x - 0.75, 41, 1.5, 5));
  return sprite;
}

function setup() {
  if (canvas?.isConnected) return true;
  if (!sprites.length) {
    flameColours.forEach((colour) => sprites.push(makeSprite(colour, 0.35)));
    sprites.smoke = makeSprite("30 8 10", 0.5);
    sprites.dust = makeSprite("120 84 58", 0.5);
    sprites.gold = makeSprite("214 140 30", 0.25);
    sprites.glow = makeSprite("255 160 60", 0.15);
    sprites.arcane = makeSprite("40 120 170", 0.25);
    sprites.blight = makeSprite("110 160 60", 0.2);
    sprites.skull = makeSkull();
    sprites.ash = makeSprite("150 128 120", 0.5);
  }
  canvas = document.createElement("canvas");
  canvas.className = "fire-overlay";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: "1500",
  });
  document.body.append(canvas);
  context = canvas.getContext("2d");
  resize();
  if (!listening) {
    listening = true;
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("astro:before-swap", () => {
      particles.length = 0;
      waves.length = 0;
    });
  }
  return true;
}

function resize() {
  if (!canvas) return;
  ratio = 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
}

function start() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
}

function add(x, y, options) {
  if (smallScreen.matches && Math.random() < 0.45) return;
  particles.push({
    x: mode.fixed ? x : x + window.scrollX,
    y: mode.fixed ? y : y + window.scrollY,
    age: 0,
    ...mode,
    ...options,
  });
}

function tick(now) {
  const delta = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;
  const offsetX = window.scrollX;
  const offsetY = window.scrollY;

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const left = (item) => item.x - (item.fixed ? 0 : offsetX);
  const top = (item) => item.y - (item.fixed ? 0 : offsetY);

  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.age += delta;
    if (particle.age >= particle.life) {
      particles.splice(i, 1);
      continue;
    }
    particle.vy += particle.gravity * delta;
    particle.vx *= 1 - particle.drag * delta;
    particle.vy *= 1 - particle.drag * delta;
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
  }

  context.globalCompositeOperation = "source-over";
  particles.forEach((particle) => {
    if (particle.kind !== "smoke") return;
    const t = particle.age / particle.life;
    const size = particle.size * (1 + t * 2.4);
    context.globalAlpha = Math.sin(Math.PI * t) * (particle.alpha ?? 0.45);
    context.drawImage(
      sprites[particle.sprite ?? "smoke"],
      left(particle) - size / 2,
      top(particle) - size / 2,
      size,
      size,
    );
  });

  particles.forEach((particle) => {
    if (!particle.paper) return;
    const t = particle.age / particle.life;
    const size = particle.kind === "ember" ? particle.size * 2 : particle.size * (1 - t * 0.5);
    context.globalAlpha = (1 - t) * (particle.kind === "ember" ? 1 : 0.7);
    const sprite = sprites[paperSprites[Math.min(paperSprites.length - 1, Math.floor(t * paperSprites.length))]];
    context.drawImage(sprite, left(particle) - size / 2, top(particle) - size / 2, size, size);
  });

  particles.forEach((particle) => {
    if (particle.kind !== "mote") return;
    const t = particle.age / particle.life;
    const size = particle.size * (particle.twinkle ? 0.6 + Math.random() * 0.6 : 1);
    context.globalAlpha = Math.sin(Math.PI * t) * particle.alpha;
    context.drawImage(sprites[particle.sprite], left(particle) - size / 2, top(particle) - size / 2, size, size);
  });

  waves.forEach((wave) => {
    wave.age += delta;
    const t = wave.age / wave.life;
    if (t >= 1) return;
    context.globalCompositeOperation = wave.colour ? "source-over" : "lighter";
    context.globalAlpha = (1 - t) * 0.8;
    context.lineWidth = wave.colour ? 2.5 * (1 - t) + 0.5 : 10 * (1 - t) + 1;
    context.strokeStyle = wave.colour ? `rgb(${wave.colour})` : `rgb(255 ${Math.round(200 - t * 120)} 80)`;
    context.beginPath();
    context.arc(left(wave), top(wave), wave.radius * (1 - Math.pow(1 - t, 3)), 0, Math.PI * 2);
    context.stroke();
  });
  for (let i = waves.length - 1; i >= 0; i--) if (waves[i].age >= waves[i].life) waves.splice(i, 1);

  context.globalCompositeOperation = "lighter";

  particles.forEach((particle) => {
    if (particle.kind === "smoke" || particle.kind === "mote" || particle.paper) return;
    const t = particle.age / particle.life;
    if (particle.kind === "ember") {
      const size = particle.size * (0.6 + Math.random() * 0.6);
      context.globalAlpha = (1 - t) * 0.95;
      context.drawImage(sprites[t < 0.4 ? 1 : 2], left(particle) - size, top(particle) - size, size * 2, size * 2);
      return;
    }
    const size = particle.size * (1 - t * 0.65);
    context.globalAlpha = Math.min(1, (1 - t) * 1.6) * particle.alpha;
    context.drawImage(
      sprites[Math.min(sprites.length - 1, Math.floor(t * sprites.length))],
      left(particle) - size / 2,
      top(particle) - size / 2,
      size,
      size,
    );
  });
  context.globalAlpha = 1;

  if (particles.length || waves.length) {
    requestAnimationFrame(tick);
  } else {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    running = false;
  }
}

function flame(x, y, angle, speed, size, life) {
  add(x, y, {
    kind: "flame",
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    gravity: -260,
    drag: 2.2,
    size,
    life,
    alpha: 0.85,
  });
}

function ember(x, y, angle, speed) {
  add(x, y, {
    kind: "ember",
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    gravity: -40 + Math.random() * 120,
    drag: 1.2,
    size: 2 + Math.random() * 3,
    life: 0.8 + Math.random() * 1.4,
  });
}

function smoke(x, y, size) {
  add(x, y, {
    kind: "smoke",
    vx: (Math.random() - 0.5) * 30,
    vy: -30 - Math.random() * 40,
    gravity: -10,
    drag: 0.8,
    size,
    life: 1.6 + Math.random() * 1.2,
  });
}

export function warm() {
  if (!canBurn() || !setup()) return;
  context.globalAlpha = 0.01;
  Object.values(sprites).forEach((sprite) => context.drawImage(sprite, 0, 0, 4, 4));
  context.globalAlpha = 1;
  context.clearRect(0, 0, 4, 4);
}

export function canBurn() {
  return !reducedMotion.matches && !isLite();
}

export function flameLine(left, right, y, { height = 1, count = 70, paper = false } = {}) {
  if (!canBurn() || !setup()) return;
  mode = { fixed: false, paper };
  for (let i = 0; i < count; i++) {
    const x = left + Math.random() * (right - left);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
    flame(
      x,
      y,
      angle,
      (80 + Math.random() * 180) * height,
      (28 + Math.random() * 40) * height,
      0.5 + Math.random() * 0.5,
    );
    if (i % 3 === 0) ember(x, y, angle, 120 + Math.random() * 320);
    if (i % 6 === 0 && !paper) smoke(x, y - 20, 50 * height);
  }
  start();
}

export function sparks(x, y, count = 4, { fixed = false } = {}) {
  if (!canBurn() || !setup()) return;
  mode = { fixed, paper: false };
  for (let i = 0; i < count; i++) {
    ember(x, y, Math.random() * Math.PI * 2, 60 + Math.random() * 180);
  }
  flame(x, y, -Math.PI / 2, 30, 26, 0.35);
  start();
}

export function explode(x, y, power = 1, { fixed = false, smoky = true } = {}) {
  if (!canBurn() || !setup()) return;
  mode = { fixed, paper: false };
  waves.push({
    x: fixed ? x : x + window.scrollX,
    y: fixed ? y : y + window.scrollY,
    fixed,
    radius: 150 * power,
    age: 0,
    life: 0.6,
  });
  for (let i = 0; i < 70 * power; i++) {
    const angle = Math.random() * Math.PI * 2;
    flame(
      x,
      y,
      angle,
      (120 + Math.random() * 380) * power,
      (30 + Math.random() * 50) * power,
      0.45 + Math.random() * 0.5,
    );
  }
  for (let i = 0; i < 40 * power; i++) ember(x, y, Math.random() * Math.PI * 2, 200 + Math.random() * 500 * power);
  for (let i = 0; i < (smoky ? 10 * power : 0); i++)
    smoke(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 40, 90 * power);
  start();
}

const spread = (amount) => (Math.random() - 0.5) * amount;

function mote(x, y, options) {
  add(x, y, { kind: "mote", vx: 0, vy: 0, gravity: 0, drag: 0, alpha: 0.9, ...options });
}

function ring(x, y, radius, colour, life) {
  waves.push({ x, y, fixed: true, radius, colour, age: 0, life });
}

export function puff(x, y, scale = 1) {
  if (!canBurn() || !setup()) return;
  mode = { fixed: false, paper: false };
  for (let i = 0; i < 34; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (90 + Math.random() * 200) * scale;
    add(x + spread(560 * scale), y + spread(280 * scale), {
      kind: "smoke",
      sprite: "ash",
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.6 - 20,
      gravity: -12,
      drag: 2.2,
      size: (80 + Math.random() * 80) * scale,
      life: 1.3 + Math.random() * 0.8,
      alpha: 0.5,
    });
  }
  for (let i = 0; i < 10; i++) {
    ember(
      x + spread(480 * scale),
      y + spread(220 * scale),
      -Math.PI / 2 + spread(2),
      (80 + Math.random() * 160) * scale,
    );
  }
  start();
}

export function curse(x, y) {
  if (!canBurn() || !setup()) return;
  mode = { fixed: false, paper: false };
  waves.push({
    x: x + window.scrollX,
    y: y + window.scrollY,
    fixed: false,
    radius: 190,
    colour: "140 190 90",
    age: 0,
    life: 1,
  });
  mote(x, y, { sprite: "blight", size: 340, life: 1.8, alpha: 0.6 });
  for (let i = 0; i < 12; i++) {
    add(x + spread(120), y + spread(60), {
      kind: "smoke",
      sprite: "blight",
      vx: spread(60),
      vy: -20 - Math.random() * 30,
      gravity: -8,
      drag: 0.8,
      size: 70 + Math.random() * 40,
      life: 1.6 + Math.random(),
      alpha: 0.32,
    });
  }
  for (let i = 0; i < 9; i++) {
    mote(x + spread(220), y + spread(80), {
      sprite: "skull",
      vx: spread(40),
      vy: -60 - Math.random() * 60,
      drag: 0.4,
      size: 38 + Math.random() * 22,
      life: 1.8 + Math.random() * 0.8,
    });
  }
  start();
}

const moments = {
  lantern(x, y, s) {
    mote(x, y, { sprite: "glow", size: 150 * s, life: 1.4, alpha: 0.5 });
    for (let i = 0; i < 5; i++) {
      mote(x + spread(40 * s), y, {
        sprite: "gold",
        vx: spread(20),
        vy: -40 - Math.random() * 30,
        drag: 0.5,
        size: (6 + Math.random() * 5) * s,
        life: 1.2 + Math.random() * 0.6,
        twinkle: true,
      });
    }
  },
  coins(x, y, s) {
    for (let i = 0; i < 7; i++) {
      const angle = -Math.PI / 2 + spread(1.8);
      const speed = (160 + Math.random() * 100) * s;
      mote(x, y, {
        sprite: "gold",
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 520 * s,
        drag: 0.6,
        size: (9 + Math.random() * 4) * s,
        life: 0.7 + Math.random() * 0.2,
        twinkle: true,
      });
    }
  },
  dust(x, y, s) {
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      add(x + spread(20 * s), y + 6 * s, {
        kind: "smoke",
        sprite: "dust",
        vx: side * (40 + Math.random() * 50) * s,
        vy: (-10 - Math.random() * 20) * s,
        gravity: -5,
        drag: 1.5,
        size: (24 + Math.random() * 20) * s,
        life: 1 + Math.random() * 0.5,
        alpha: 0.35,
      });
    }
  },
  campfire(x, y, s) {
    mode = { fixed: true, paper: true };
    for (let i = 0; i < 12; i++) {
      flame(
        x + spread(24 * s),
        y,
        -Math.PI / 2 + spread(0.6),
        (60 + Math.random() * 60) * s,
        (16 + Math.random() * 10) * s,
        0.5 + Math.random() * 0.4,
      );
    }
    for (let i = 0; i < 4; i++) ember(x, y, -Math.PI / 2 + spread(1), (60 + Math.random() * 80) * s);
  },
  arcane(x, y, s) {
    ring(x, y, 70 * s, "40 120 170", 0.9);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      mote(x + Math.cos(angle) * 40 * s, y + Math.sin(angle) * 40 * s, {
        sprite: "arcane",
        vx: -Math.sin(angle) * 30 * s,
        vy: Math.cos(angle) * 30 * s - 20,
        size: (6 + Math.random() * 4) * s,
        life: 0.8 + Math.random() * 0.4,
        twinkle: true,
      });
    }
  },
  fireball(x, y, s) {
    explode(x, y, 0.45 * s, { fixed: true, smoky: false });
  },
  levelup(x, y, s) {
    ring(x, y, 50 * s, "214 140 30", 0.8);
    for (let i = 0; i < 14; i++) {
      mote(x + spread(80 * s), y + Math.random() * 20 * s, {
        sprite: "gold",
        vy: (-60 - Math.random() * 60) * s,
        drag: 0.3,
        size: (5 + Math.random() * 5) * s,
        life: 1.2 + Math.random() * 0.6,
        twinkle: true,
      });
    }
  },
};

export function moment(kind, x, y, scale = 1) {
  if (!moments[kind] || !canBurn() || !setup()) return;
  mode = { fixed: true, paper: false };
  moments[kind](x, y, scale);
  start();
}
